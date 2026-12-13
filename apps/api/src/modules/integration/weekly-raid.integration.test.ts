import { randomUUID } from 'node:crypto';
import { expect,test } from 'vitest';
import { buildApp } from '../../app.js';

test('preserves legacy raid and moves verified multi-stage progress without inventing XP', async () => {
  const app = await buildApp();
  await app.ready();
  try {
    async function signUp() {
      const response = await app.inject({method:'POST',url:'/auth/register',
        payload:{email:'raid-' + randomUUID() + '@forge.test',password:'TestPass123!'}});
      expect(response.statusCode).toBe(201);
      return {authorization:'Bearer ' + response.json().token};
    }
    const owner = await signUp();
    const visitor = await signUp();
    const get = (url:string) => app.inject({url,headers:owner});
    const post = (url:string,payload?:object) => app.inject({method:'POST',url,headers:owner,payload});
    expect((await post('/character',{name:'Raid QA'})).statusCode).toBe(201);
    const arena = (await post('/arenas',{name:'Raid fixture',slug:'raid-fixture'})).json();
    const quest = (await post('/quests',{arenaId:arena.id,title:'Verified action',type:'SIDE',difficulty:'NORMAL',xpReward:50})).json();
    const hunt = (await get('/private/hunt')).json();
    const legacy = { title:'Legacy raid', condition:'Older workflow', completed:true };
    expect((await app.inject({method:'PUT',url:'/private/hunt/raid',headers:owner,
      payload:{day:hunt.day,revision:0,value:legacy}})).statusCode).toBe(200);
    const prefix = '/private/weekly-raids';
    const setup = {id:randomUUID(),title:'QA Raid',week:'2026-12-14',phases:[
      {title:'Main',role:'main',conditions:['One','Two'],questId:null},
      {title:'Support',role:'support',conditions:['Linked'],questId:quest.id},
    ]};
    expect((await app.inject({method:'POST',url:prefix,headers:visitor,payload:setup})).statusCode).toBe(400);
    const created = await post(prefix,setup);
    expect(created.statusCode).toBe(200);
    expect(created.json()).toMatchObject({revision:1,completed:{},state:'active'});
    expect((await post(prefix,setup)).json().id).toBe(setup.id);
    expect((await app.inject({url:prefix,headers:visitor})).json()).toEqual([]);
    const url = prefix + '/' + setup.id;
    const change = (payload:object) => app.inject({method:'PATCH',url,headers:owner,payload});
    expect((await app.inject({method:'PATCH',url,headers:visitor,payload:{kind:'archive',revision:1}})).statusCode).toBe(404);
    expect((await change({kind:'step',phase:1,step:0,revision:1})).statusCode).toBe(409);
    const first = await change({kind:'step',phase:0,step:0,revision:1});
    expect(first.statusCode).toBe(200);
    const stepAt = first.json().completed['0:0'];
    const moved = await change({kind:'reschedule',week:'2026-12-21',revision:2});
    expect(moved.json()).toMatchObject({week:'2026-12-21',completed:{'0:0':stepAt},revision:3});
    expect((await change({kind:'step',phase:0,step:1,revision:2})).statusCode).toBe(409);
    expect((await change({kind:'step',phase:0,step:1,revision:3})).statusCode).toBe(200);
    expect((await change({kind:'step',phase:1,step:0,revision:4})).statusCode).toBe(409);
    expect((await change({kind:'complete',revision:4})).statusCode).toBe(409);
    expect((await post('/quests/' + quest.id + '/complete')).statusCode).toBe(200);
    expect((await change({kind:'step',phase:1,step:0,revision:4})).statusCode).toBe(200);
    const results = await Promise.all([change({kind:'complete',revision:5}),change({kind:'complete',revision:5})]);
    expect(results.map(response => response.statusCode)).toEqual([200,200]);
    expect(results.map(response => response.json().state)).toEqual(['completed','completed']);
    const archived = await change({kind:'archive',revision:6});
    expect(archived.json().archivedAt).toMatch(/^\d{4}-/);
    expect((await get(prefix)).json()[0]).toMatchObject({revision:7,week:'2026-12-21',completed:{'0:0':stepAt},state:'completed'});
    expect((await get('/private/hunt')).json().raid.value).toEqual(legacy);
    expect((await get('/progress/character')).json().totalXp).toBe(50);
  } finally { await app.close(); }
}, 20_000);
