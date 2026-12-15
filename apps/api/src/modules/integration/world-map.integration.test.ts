import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { buildApp } from '../../app.js';
import { huntEncounters, personalWorldArenas, personalWorlds } from '../../../../../packages/db/src/schema.js';
import { todayForUser } from '../campaign/day.js';

test('the world map uses the owner’s assigned arena and returns only aggregate progress', async () => {
  const app = await buildApp();
  await app.ready();
  try {
    async function signUp() {
      const signup = await app.inject({method:'POST',url:'/auth/register',
        payload:{email:'atlas-' + randomUUID() + '@forge.test',password:'TestPass123!'}});
      expect(signup.statusCode).toBe(201);
      const session = signup.json();
      return {id:session.user.id as string, headers:{authorization:'Bearer ' + session.token}};
    }

    const owner = await signUp();
    const visitor = await signUp();
    const post = (url: string, payload: object) => app.inject({method:'POST',url,headers:owner.headers,payload});
    expect((await post('/character', {name:'Atlas QA'})).statusCode).toBe(201);
    const mapped = await post('/arenas', {name:'Syntetická pojmenovaná výheň', slug:'renamed-hall', description:'Soukromý popis arény'});
    expect(mapped.statusCode).toBe(201);
    const fallback = await post('/arenas', {name:'Neaktivní alternativa', slug:'warrior'});
    expect(fallback.statusCode).toBe(201);
    const arenaId = mapped.json().id;
    await app.db.insert(personalWorlds).values({userId:owner.id});
    await app.db.insert(personalWorldArenas).values({userId:owner.id, realm:'warrior', arenaId});
    const active = await post('/quests', {arenaId,title:'Soukromý název questu',type:'SIDE',difficulty:'NORMAL',xpReward:50,status:'ACTIVE'});
    expect(active.statusCode).toBe(201);
    const draft = await post('/quests', {arenaId,title:'Rozpracovaný návrh',type:'SIDE',difficulty:'NORMAL',xpReward:50,status:'DRAFT'});
    expect(draft.statusCode).toBe(201);
    const finished = await post('/quests', {arenaId,title:'Ověřený krok pro mapu',type:'MILESTONE',difficulty:'NORMAL',xpReward:88,status:'ACTIVE'});
    expect(finished.statusCode).toBe(201);
    expect((await post('/quests/' + finished.json().id + '/complete', {})).statusCode).toBe(200);
    const today = await todayForUser(app.db, owner.id);
    await app.db.insert(huntEncounters).values([
      {userId:owner.id,day:today,slot:'main',target:{arenaId,title:'Soukromý protivník'},stages:[],completedSteps:[]},
      {userId:owner.id,day:today,slot:'side1',target:{arenaId},stages:[],completedSteps:[],defeatedAt:new Date()},
      {userId:owner.id,day:'2025-01-02',slot:'main',target:{arenaId},stages:[],completedSteps:[]},
    ]);

    const mapPath = '/arenas/map';
    expect((await app.inject({url:mapPath})).statusCode).toBe(401);
    expect((await app.inject({url:mapPath,headers:visitor.headers})).json()).toEqual([]);
    const response = await app.inject({url:mapPath,headers:owner.headers});
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.json()).toEqual([{realm:'warrior', arenaId, level:1, totalXp:88, progressPercent:31.21,
      activeQuests:1, completedQuests:1, activeBosses:1, milestones:1, activeCampaigns:0}]);

    const archive = await app.inject({method:'PUT',url:'/arenas/' + arenaId + '/archive',
      headers:owner.headers,payload:{archived:true}});
    expect(archive.statusCode).toBe(200);
    expect((await app.inject({url:mapPath,headers:owner.headers})).json()).toEqual([]);
  } finally { await app.close(); }
}, 20000);
