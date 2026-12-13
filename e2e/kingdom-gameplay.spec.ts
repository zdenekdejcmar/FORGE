import { randomUUID } from 'node:crypto';
import { expect,test } from '@playwright/test';
import { qaApiUrl } from '../scripts/qa-environment';

test('links a bestiary encounter to a real quest and earns a persistent companion from completed quests', async ({page}) => {
  const signup = await page.request.post(qaApiUrl+'/auth/register',{
    data:{email:'kingdom-'+randomUUID()+'@forge.test',password:'TestPass123!'},
  });
  expect(signup.status()).toBe(201);
  const {token,user}=await signup.json();
  const headers={Authorization:'Bearer '+token};
  const post=(path:string,data?:object)=>page.request.post(qaApiUrl+path,{headers,data});
  const get=(path:string)=>page.request.get(qaApiUrl+path,{headers});
  const equip=()=>page.request.put(qaApiUrl+'/inventory/companion',{headers,data:{itemId:'obsidian-whelp'}});
  expect((await post('/character',{name:'Kingdom QA'})).ok()).toBeTruthy();
  const arena=await post('/arenas',{name:'Trénink',slug:'trenink'});
  const {id:arenaId}=await arena.json();
  const newQuest=(title:string)=>post('/quests',{arenaId,title,type:'SIDE',difficulty:'NORMAL',xpReward:50});
  const planned=await newQuest('Silový trénink');
  const {id:questId}=await planned.json();
  expect((await equip()).status()).toBe(403);
  expect((await (await get('/inventory/companion-progress')).json()).find(({id})=>id==='obsidian-whelp'))
    .toMatchObject({quests:0,unlockedAt:null});
  await page.addInitScript(({token,user})=>{
    localStorage.setItem('forge-token',token);
    localStorage.setItem('forge-user',JSON.stringify(user));
    localStorage.setItem('forge-guide:dismissed:'+user.id,'1');
  },{token,user});

  await page.goto('/hunt');
  const main=page.getByRole('group',{name:'Hlavní protivník'});
  await main.getByLabel('Překážka nebo úkol').fill('Pět dřepů v technice');
  await main.getByLabel('Podmínka vítězství').fill('Dokončit pět opakování');
  await main.getByLabel('Navázaný quest').selectOption(questId);
  await main.getByText('Vybrat z bestiáře',{exact:true}).click();
  const catalog=main.getByRole('region',{name:'Katalog protivníků'});
  await catalog.getByLabel('Kategorie').selectOption('Síla');
  const colossus=catalog.getByRole('article',{name:'Železný kolos'});
  await colossus.getByRole('button',{name:'Oblíbená kreatura Železný kolos'}).click();
  await catalog.getByLabel('Jen oblíbené').check();
  await catalog.getByRole('button',{name:'Náhodná kreatura'}).click();
  await expect(main.getByRole('combobox',{name:'Kreatura',exact:true})).toHaveValue('iron-colossus');
  await page.getByRole('button',{name:'Uložit ranní plán'}).click();
  await expect(page.getByRole('status').filter({hasText:'Server potvrdil uložení'})).toBeVisible();
  await main.getByRole('link',{name:'Otevřít navázaný quest'}).click();
  const encounter=page.getByRole('region',{name:'Střet z Daily Hunt'});
  await expect(encounter.getByText('Železný kolos',{exact:true})).toBeVisible();
  await expect(encounter.getByText('Podmínka vítězství · Dokončit pět opakování')).toBeVisible();
  await page.locator('#quest-'+questId).getByRole('button',{name:'Dokončit quest'}).click();
  await expect(encounter.getByText('Quest splněn',{exact:true})).toBeVisible();
  await expect(encounter.getByRole('link',{name:'Zapsat výsledek do Síně vítězství'})).toBeVisible();
  expect((await post('/quests/'+questId+'/complete')).status()).toBe(409);
  for(let i=0;i<4;i++) {
    const quest=await newQuest('Samostatný skutečný krok '+i);
    const {id}=await quest.json();
    expect((await post('/quests/'+id+'/complete')).ok()).toBeTruthy();
  }
  const xpBefore=(await (await get('/progress/character')).json()).totalXp;
  expect((await (await get('/inventory/companion-progress')).json()).find(({id})=>id==='obsidian-whelp'))
    .toMatchObject({quests:5,unlockedAt:expect.any(String)});
  await page.goto('/achievements');
  const companionReward=page.getByRole('link').filter({hasText:'Obsidian Whelp'});
  await expect(companionReward.getByText('5 z 5 dokončených questů')).toBeVisible();
  await page.goto('/inventory');
  await page.getByRole('combobox',{name:'Slot',exact:true}).selectOption('companion');
  await page.getByRole('button',{name:'Nasadit Obsidian Whelp'}).click();
  const portrait=page.getByRole('figure',{name:'Podoba postavy Kingdom QA'});
  await expect(portrait.getByText('Obsidian Whelp',{exact:true}).first()).toBeVisible();
  await page.reload();
  await expect(portrait.getByText('Obsidian Whelp',{exact:true}).first()).toBeVisible();
  await page.getByRole('button',{name:'Sundat Obsidian Whelp'}).click();
  await expect(portrait.locator('[data-companion="obsidian-whelp"]')).toHaveCount(0);
  expect((await (await get('/progress/character')).json()).totalXp).toBe(xpBefore);
});
