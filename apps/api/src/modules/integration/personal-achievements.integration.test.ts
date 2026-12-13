import { randomUUID } from 'node:crypto';
import { expect,test } from 'vitest';
import { buildApp } from '../../app.js';

test('evaluates real quest history and confirms a private manual achievement only once', {timeout:20_000}, async () => {
  const app = await buildApp();
  await app.ready();
  try {
    async function register() {
      const signup = await app.inject({method:'POST',url:'/auth/register',
        payload:{email:'achievement-' + randomUUID() + '@forge.test',password:'TestPass123!'}});
      expect(signup.statusCode).toBe(201);
      return {authorization:'Bearer ' + signup.json().token};
    }
    const headers = await register();
    const visitor = await register();
    const read = (url:string) => app.inject({url,headers});
    const post = (url:string,payload?:object) => app.inject({method:'POST',url,headers,payload});
    const records = '/private/achievements';
    const automatic = {id:randomUUID(),title:'One real quest',description:'QA',category:'developer',rarity:'rare',source:'quests',goal:1};
    const manual = {...automatic,id:randomUUID(),title:'Manual QA',source:'manual'};
    expect((await post('/character',{name:'Achievement QA'})).statusCode).toBe(201);
    const arena = (await post('/arenas',{name:'Achievement QA',slug:'achievement-qa'})).json();
    const quest = (await post('/quests',{arenaId:arena.id,title:'Recorded work',type:'SIDE',difficulty:'NORMAL',xpReward:50})).json();
    expect((await post(records,automatic)).statusCode).toBe(201);
    expect((await post(records,automatic)).statusCode).toBe(201);
    expect((await read(records)).json()).toMatchObject([{id:automatic.id,progress:0,earnedAt:null}]);
    expect((await post('/quests/' + quest.id + '/complete')).statusCode).toBe(200);
    const earned = (await read(records)).json()[0];
    expect(earned).toMatchObject({progress:1,earnedAt:expect.any(String)});
    expect((await post(records,{...automatic,id:randomUUID(),title:'Historical QA'})).statusCode).toBe(201);
    expect((await read(records)).json().every(({earnedAt}:{earnedAt:string|null}) => !!earnedAt)).toBe(true);
    expect((await post(records,manual)).statusCode).toBe(201);
    const confirmation = records + '/' + manual.id + '/confirm';
    const attempts = await Promise.all([post(confirmation),post(confirmation)]);
    expect(attempts.map(result => result.statusCode)).toEqual([200,200]);
    expect(attempts[0].json()).toEqual(attempts[1].json());
    expect((await app.inject({method:'POST',url:confirmation,headers:visitor})).statusCode).toBe(404);
    expect((await app.inject({url:records,headers:visitor})).json()).toEqual([]);
    expect((await post(records + '/' + manual.id + '/archive')).statusCode).toBe(200);
    const privateList = await read(records);
    expect(privateList.headers['cache-control']).toBe('no-store');
    expect(privateList.json().find(({id}:{id:string}) => id === manual.id))
      .toMatchObject({earnedAt:attempts[0].json().earnedAt,archivedAt:expect.any(String)});
    expect((await read('/progress/character')).json().totalXp).toBe(50);
  } finally { await app.close(); }
});
