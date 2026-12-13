import { randomUUID } from 'node:crypto';
import { expect,test } from 'vitest';
import { buildApp } from '../../app.js';

test('preserves ordered stages and grants exactly one ledger reward and artifact across retries', {timeout:20_000}, async () => {
  const app = await buildApp();
  await app.ready();
  try {
    async function signUp() {
      const response = await app.inject({method:'POST',url:'/auth/register',
        payload:{email:'boss-' + randomUUID() + '@forge.test',password:'TestPass123!'}});
      expect(response.statusCode).toBe(201);
      return {authorization:'Bearer ' + response.json().token};
    }
    const headers = await signUp();
    const stranger = await signUp();
    const get = (url:string) => app.inject({url,headers});
    const put = (url:string,payload:object) => app.inject({method:'PUT',url,headers,payload});
    const post = (url:string,payload?:object) => app.inject({method:'POST',url,headers,payload});
    expect((await post('/character',{name:'Encounter QA'})).statusCode).toBe(201);
    const day = (await get('/private/hunt')).json().day;
    const target = {title:'Test sequence',condition:'Verify genuine steps',difficulty:'HARD',
      arenaId:null,questId:null,creatureId:'golem',source:'forge-original'};
    const body = {day, revision:0, value:{main:target}};
    const morning = await put('/private/hunt/morning',body);
    expect(morning.statusCode).toBe(200);
    const savedAt = morning.json().savedAt;
    expect(savedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect((await put('/private/hunt/morning',body)).json().savedAt).toBe(savedAt);
    expect((await get('/private/hunt?day=' + day)).json().morning.savedAt).toBe(savedAt);
    const summary = await get('/private/hunt/morning-summary');
    expect(summary.headers['cache-control']).toBe('no-store');
    expect(summary.json().targets).toEqual([{slot:'main',title:target.title,creatureId:'golem'}]);
    expect((await get('/inventory')).json().unlocked).not.toContain('boss-victory-sigil');

    const stages = [{title:'First',conditions:['One','Two']},{title:'Second',conditions:['Three']}];
    const create = {day,slot:'main',revision:1,stages};
    const created = await post('/private/encounters',create);
    expect(created.statusCode).toBe(200);
    const id = created.json().id;
    const route = '/private/encounters/' + id;
    expect((await post('/private/encounters',create)).json().id).toBe(id);
    expect((await app.inject({method:'POST',url:route + '/victory',headers:stranger})).statusCode).toBe(404);
    expect((await put(route + '/step',{stage:1,step:0})).statusCode).toBe(409);
    expect((await post(route + '/victory')).statusCode).toBe(409);
    expect((await put(route + '/step',{stage:0,step:0})).statusCode).toBe(200);
    expect((await put(route + '/step',{stage:0,step:0})).json().completedSteps).toEqual(['0:0']);
    expect((await put(route + '/step',{stage:0,step:1})).statusCode).toBe(200);
    expect((await get('/private/encounters?day=' + day)).json()[0].completedSteps).toEqual(['0:0','0:1']);
    expect((await put(route + '/step',{stage:1,step:0})).statusCode).toBe(200);
    const attempts = await Promise.all([post(route + '/victory'),post(route + '/victory')]);
    expect(attempts.map(result => result.statusCode)).toEqual([200,200]);
    expect(attempts.map(result => result.json().newVictory).sort()).toEqual([false,true]);
    expect(attempts.map(result => result.json().firstVictory).sort()).toEqual([false,true]);
    expect((await get('/progress/character')).json().totalXp).toBe(15);
    expect((await get('/inventory')).json().unlocked).toContain('boss-victory-sigil');
    expect((await put('/inventory/emblem',{itemId:'boss-victory-sigil'})).statusCode).toBe(204);
    expect((await get('/inventory')).json().equipped.emblem).toBe('boss-victory-sigil');
    expect((await get('/private/encounters/victories')).json()).toHaveLength(1);

    const arena = (await post('/arenas',{name:'Linked QA',slug:'linked-qa'})).json();
    const quest = (await post('/quests',{arenaId:arena.id,title:'Linked real action',type:'SIDE',difficulty:'NORMAL',xpReward:50})).json();
    expect((await put('/private/hunt/morning',{day,revision:1,value:{main:target,side1:{...target,arenaId:arena.id,questId:quest.id}}})).statusCode).toBe(200);
    const linked = (await post('/private/encounters',{day,slot:'side1',revision:2,stages:[{title:'Work',conditions:['Action']}]})).json();
    const linkedRoute = '/private/encounters/' + linked.id;
    await put(linkedRoute + '/step',{stage:0,step:0});
    expect((await post(linkedRoute + '/victory')).statusCode).toBe(409);
    expect((await post('/quests/' + quest.id + '/complete')).statusCode).toBe(200);
    expect((await post(linkedRoute + '/victory')).json().encounter.awardedXp).toBe(0);
    expect((await get('/progress/character')).json().totalXp).toBe(65);
  } finally { await app.close(); }
});
