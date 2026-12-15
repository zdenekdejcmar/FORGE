import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { talentRanks } from '@forge/domain';
import { buildApp } from '../../app.js';

test('preserves Career evidence and requires owner-scoped proofs for talent XP', async () => {
  const app = await buildApp();
  try {
    async function signUp() {
      const response = await app.inject({method:'POST',url:'/auth/register',
        payload:{email:randomUUID() + '@forge.test',password:'TestPass123!'}});
      expect(response.statusCode).toBe(201);
      return {authorization:'Bearer ' + response.json().token};
    }

    const owner = await signUp();
    const visitor = await signUp();
    const post = (url: string, payload: object) => app.inject({method:'POST',url,headers:owner,payload});
    const characters = await Promise.all([post('/character',{name:'Talent QA'}),post('/character',{name:'Talent QA'})]);
    expect(characters.map(({statusCode}) => statusCode).sort()).toEqual([201,409]);
    expect((await app.inject({url:'/attributes',headers:owner})).json()).toHaveLength(12);

    const entryId = randomUUID();
    expect((await post('/realms/developer/entries', {id:entryId,entry:{
      kind:'output',title:'Synthetic API output',entryDate:'2025-01-01',values:{skill:'api',evidence:'Fixture response verified'},
    }})).statusCode).toBe(201);
    const root = '/private/talents';
    const id = randomUUID();
    const put = (url: string, payload: object, headers = owner) => app.inject({method:'PUT',url,headers,payload});
    const custom = {name:'Synthetic review skill',branch:'social'};
    expect((await put(root + '/definitions/' + id,custom)).statusCode).toBe(201);
    expect((await put(root + '/definitions/' + id,custom)).statusCode).toBe(200);
    expect((await put(root + '/definitions/' + id,{...custom,name:'Renamed'})).statusCode).toBe(409);

    const arena = await post('/arenas', {slug:'talent-qa',name:'Talent QA'});
    expect(arena.statusCode).toBe(201);
    const quest = await post('/quests',{arenaId:arena.json().id,title:'Practice review',type:'TRAINING',difficulty:'NORMAL',xpReward:35});
    expect(quest.statusCode).toBe(201);
    const questId = quest.json().id;
    const input = {talentId:id,questId,summary:'Reviewed the fixture output'};
    const proofId = randomUUID();
    const path = root + '/evidence/' + proofId;
    expect((await put(path,input,visitor)).statusCode).toBe(404);
    expect((await put(path,input)).statusCode).toBe(409);
    expect((await post('/quests/' + questId + '/complete',{})).statusCode).toBe(200);
    const writes = await Promise.all([put(path,input),put(path,input)]);
    expect(writes.map(({statusCode}) => statusCode).sort()).toEqual([200,201]);
    expect((await put(root + '/evidence/' + proofId.toUpperCase(),
      {...input,talentId:id.toUpperCase(),questId:questId.toUpperCase()})).statusCode).toBe(200);
    expect((await put(root + '/evidence/' + randomUUID(),input)).statusCode).toBe(409);

    const response = await app.inject({url:root,headers:owner});
    expect(response.headers['cache-control']).toBe('no-store');
    const {definitions,evidence} = response.json();
    expect(evidence).toEqual(expect.arrayContaining([
      expect.objectContaining({id:entryId,source:'career',confirmed:true}),
      expect.objectContaining({talentId:id,questId,source:'quest',confirmed:true}),
    ]));
    const {counts,ranks} = talentRanks(definitions,evidence);
    expect(counts.get('api')).toBe(1);
    expect(ranks.get('api')).toBe(0);
    expect(ranks.get(id)).toBe(1);
    expect((await app.inject({url:root,headers:visitor})).json().evidence).toEqual([]);
    expect((await app.inject({url:'/chronicle/export',headers:owner})).body).not.toContain(input.summary);
    expect((await post('/private/export',{includePrivate:true})).json().talentEvidence).toHaveLength(1);
    expect((await app.inject({url:'/progress/xp-transactions',headers:owner})).json()).toEqual([
      expect.objectContaining({sourceType:'QUEST_COMPLETION', amount:35}),
    ]);
  } finally {
    await app.close();
  }
}, 20000);
