import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { buildApp } from '../../app.js';

test('campaign chapters require evidence and actual quest completion, with owner scope and retry safety', async () => {
  const app = await buildApp();
  try {
    async function signUp() {
      const response = await app.inject({ method: 'POST', url: '/auth/register',
        payload: { email: randomUUID() + '@forge.test', password: 'TestPass123!' } });
      expect(response.statusCode).toBe(201);
      return { authorization: 'Bearer ' + response.json().token };
    }

    const owner = await signUp();
    const visitor = await signUp();
    const post = (url: string, payload: object) => app.inject({ method: 'POST', url, headers: owner, payload });
    expect((await post('/character', {name:'Campaign QA'})).statusCode).toBe(201);
    const arena = await post('/arenas', {name:'QA Forge', slug:'warrior'});
    expect(arena.statusCode).toBe(201);
    const arenaId = arena.json().id;
    const quest = await post('/quests', {arenaId, title:'QA finished prototype', type:'SIDE', difficulty:'NORMAL', xpReward:42});
    expect(quest.statusCode).toBe(201);
    const questId = quest.json().id;
    const path = '/private/campaigns/' + randomUUID();
    const plan = {
      name:'QA campaign', goal:'A verified prototype', story:'Original synthetic material',
      startsOn:'2025-01-01', targetOn:'2025-02-01', reward:'A day off', arenaIds:[arenaId],
      chapters:[{name:'Prototype',milestone:'Working prototype',questIds:[questId]}, {name:'Recap',milestone:'Record outcome',questIds:[]}],
    };
    const put = (url: string, payload: object, headers = owner) => app.inject({method:'PUT', url, headers, payload});
    expect((await put(path, plan, visitor)).statusCode).toBe(400);
    const starts = await Promise.all([put(path,plan), put(path,plan)]);
    expect(starts.map((entry) => entry.statusCode).sort()).toEqual([200,201]);
    expect(starts[0].json()).toMatchObject({completedAt:null, confirmed:{}});
    expect((await put(path,{...plan,goal:'Changed'})).statusCode).toBe(409);
    const list = await app.inject({url:'/private/campaigns',headers:owner});
    expect(list.headers['cache-control']).toBe('no-store');
    expect(list.json()).toHaveLength(1);
    expect((await app.inject({url:'/private/campaigns',headers:visitor})).json()).toEqual([]);
    const map = () => app.inject({url:'/arenas/map',headers:owner});
    const overview = () => app.inject({url:'/me/campaign-overview',headers:owner});
    expect((await overview()).json()).toEqual({active:1, latestCompletion:null});
    expect((await map()).json()).toEqual([expect.objectContaining({arenaId,activeCampaigns:1})]);
    expect((await put(path + '/chapters/0',{evidence:'Visitor'},visitor)).statusCode).toBe(404);
    expect((await put(path + '/chapters/1',{evidence:'Too early'})).statusCode).toBe(409);
    expect((await put(path + '/chapters/0',{evidence:'Awaiting quest'})).statusCode).toBe(409);
    expect((await post('/quests/' + questId + '/complete',{})).statusCode).toBe(200);
    const first = await put(path + '/chapters/0',{evidence:'Prototype reviewed'});
    expect(first.statusCode).toBe(200);
    expect(first.json().completedAt).toBeNull();
    const close = () => put(path + '/chapters/1',{evidence:'Outcome documented'});
    const [closed, replay] = await Promise.all([close(),close()]);
    expect(closed.statusCode).toBe(200);
    expect(replay.statusCode).toBe(200);
    expect(closed.json()).toEqual(replay.json());
    expect(closed.json().completedAt).toEqual(expect.any(String));
    expect((await overview()).json()).toEqual({active:0, latestCompletion:closed.json().completedAt});
    expect((await map()).json()).toEqual([expect.objectContaining({arenaId,activeCampaigns:0})]);
    const milestones = '/private/achievements/milestones';
    expect((await app.inject({url:milestones,headers:owner})).json()).toEqual([
      { kind:'campaign', earnedAt:closed.json().completedAt, day:null },
    ]);
    expect((await app.inject({url:milestones,headers:visitor})).json()).toEqual([]);
    expect((await app.inject({url:'/progress/xp-transactions',headers:owner})).json()).toEqual([
      expect.objectContaining({sourceType:'QUEST_COMPLETION', amount:42}),
    ]);
  } finally {
    await app.close();
  }
}, 20000);
