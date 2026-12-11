import { randomUUID } from 'node:crypto';
import { expect,test } from 'vitest';
import { buildApp } from '../../app.js';
import { restorePersonalWorld } from '../../../../../packages/db/src/personal-world.js';

test('preserves personal edits and independent private plans and outcomes across restart', async () => {
  const app = await buildApp();
  await app.ready();
  const issue = async () => {
    const response = await app.inject({method:'POST',url:'/auth/register',
      payload:{email:'hunt-' + randomUUID() + '@forge.test',password:'TestPass123!'}});
    expect(response.statusCode).toBe(201);
    return response.json();
  };
  let headers = {};
  let day: string | undefined;
  try {
    const owner = await issue();
    const visitor = await issue();
    headers = {authorization:'Bearer ' + owner.token};
    const visitorHeaders = {authorization:'Bearer ' + visitor.token};
    const write = (method:'POST'|'PUT'|'PATCH'|'DELETE',url:string,payload?:object) => app.inject({method,url,headers,payload});
    const read = (url:string) => app.inject({url,headers});
    expect((await write('POST','/character',{name:'Living World QA'})).statusCode).toBe(201);
    const existing = (await write('POST','/arenas',{name:'Hall of Strength',slug:'my-strength',description:'Original description'})).json();
    expect(await restorePersonalWorld(app.db,owner.user.id,true)).toMatchObject({arenasAdded:5});
    const world = (await read('/private/world')).json();
    expect(world.enabled).toBe(true);
    expect(world.templates.filter(({realm}:{realm:string}) => realm === 'warrior').every(({arenaId}:{arenaId:string}) => arenaId === existing.id)).toBe(true);
    const item = world.templates.find(({title}:{title:string}) => title === 'Bench press');
    expect((await write('PATCH','/private/world/' + item.key,{title:'Own bench plan',archived:true})).statusCode).toBe(200);
    expect((await write('PATCH','/arenas/' + existing.id,{name:'Personal gym',slug:'personal-gym'})).statusCode).toBe(200);
    expect((await write('POST','/private/world/restore')).json()).toEqual({arenasAdded:0,templatesAdded:0});
    expect((await read('/private/world')).json().templates).toEqual(expect.arrayContaining([expect.objectContaining({title:'Own bench plan',archived:true})]));
    const removable = world.templates.find(({title}:{title:string}) => title === 'Squat');
    expect((await write('DELETE','/private/world/' + removable.key)).statusCode).toBe(204);
    expect((await write('POST','/private/world/restore')).json()).toEqual({arenasAdded:0,templatesAdded:1});
    expect((await read('/quests')).json()).toEqual([]);
    expect((await read('/progress/character')).json().totalXp).toBe(0);
    expect((await app.inject({url:'/private/world',headers:visitorHeaders})).json()).toEqual({enabled:false,templates:[]});
    expect((await app.inject({method:'POST',url:'/private/world/restore',headers:visitorHeaders})).statusCode).toBe(404);
    const initial = await read('/private/hunt');
    expect(initial.headers['cache-control']).toBe('no-store');
    day = initial.json().day;
    const target = {title:'Technical priority', condition:'Ship a small draft', difficulty:'NORMAL',
      arenaId:existing.id,questId:null,creatureId:'golem',source:'forge-original'};
    const morning = {day,revision:0,value:{main:target,side1:{...target,title:'Tidy desk',creatureId:'ooze'},side2:{...target,title:'Walk'}}};
    expect((await write('PUT','/private/hunt/morning',morning)).json().revision).toBe(1);
    expect((await write('PUT','/private/hunt/morning',morning)).json().revision).toBe(1);
    expect((await write('PUT','/private/hunt/morning',{...morning,value:{}})).statusCode).toBe(409);
    const quest = (await write('POST','/quests',{arenaId:existing.id,title:'Evening quest',type:'DAILY',difficulty:'NORMAL',xpReward:50})).json();
    const evening = {day,revision:0,value:{wins:{main:{result:'Regenerated',arenaId:null,questId:quest.id,plannedSlot:null,
      creatureId:'frost',source:'forge-original'}},gratitude:'Grateful QA',reflection:'Private hunt reflection',lesson:'',mood:'Klid'}};
    expect((await write('PUT','/private/hunt/evening',evening)).statusCode).toBe(400);
    expect((await write('POST','/quests/' + quest.id + '/complete')).statusCode).toBe(200);
    expect((await write('PUT','/private/hunt/evening',evening)).statusCode).toBe(200);
    expect((await write('PUT','/private/hunt/evening',evening)).json().revision).toBe(1);
    expect((await read('/progress/character')).json().totalXp).toBe(50);
    expect((await app.inject({url:'/private/hunt/history',headers:visitorHeaders})).json()).toEqual([]);
    expect((await read('/chronicle/export')).body).not.toContain('Private hunt reflection');
    expect((await write('POST','/private/export',{includePrivate:true})).body).toContain('Private hunt reflection');
  } finally { await app.close(); }
  const restarted = await buildApp();
  try {
    const response = await restarted.inject({url:'/private/hunt?day=' + day,headers});
    expect(response.json()).toMatchObject({morning:{value:{main:{creatureId:'golem'}}},
      evening:{value:{wins:{main:{result:'Regenerated'}},gratitude:'Grateful QA'}}});
  } finally { await restarted.close(); }
},20000);
