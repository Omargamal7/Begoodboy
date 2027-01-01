import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
import {NILE_ORIGIN} from './nile.mjs';
import {GARDEN_PRICE} from './nile-garden.mjs';
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',g5='g5a.pages.dev',g6='g6f.pages.dev',credential='a'.repeat(64);
const now=Math.floor(Date.now()/1000);
const owner=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});
for(const grade of [5,6])assert.equal((await call(env,parent,'parent/password',{grade,credential},owner.cookie)).status,200);
async function nile(host,route,b,token,origin=NILE_ORIGIN){
 const headers={Origin:origin,'CF-Connecting-IP':'192.0.2.51','Sec-Fetch-Site':'cross-site'};
 if(token)headers.Authorization='Bearer '+token;if(b!==undefined)headers['Content-Type']='application/json';
 const res=await handleFamily({request:new Request('https://'+host+'/api/family/nile/'+route,{method:b===undefined?'GET':'POST',headers,body:b===undefined?undefined:JSON.stringify(b)}),env});
 return {status:res.status,body:await res.json()};
}
async function expect(status,promise,code){const r=await promise;assert.equal(r.status,status,JSON.stringify(r.body));if(code)assert.equal(r.body.code,code,JSON.stringify(r.body));return r.body;}
const j=(await expect(200,nile(g5,'login',{name:'Jimmy',credential}))).token,m=(await expect(200,nile(g6,'login',{name:'Murad',credential}))).token;
const friend=await expect(200,nile(g5,'register',{name:'Synthetic Garden Friend',credential})),f=friend.token,fid=friend.profile.id;
const otherFriend=await expect(200,nile(g6,'register',{name:'Other Synthetic Friend',credential})),of=otherFriend.token,ofid=otherFriend.profile.id;
const save=(host,token,profile,baseRevision,mutationId,data)=>nile(host,'save',{profile,baseRevision,mutationId,data},token);
const buy=(host,token,profile,baseRevision,mutationId,area,expectedPrice=area==='rear'?50000:20000)=>nile(host,area+'-expand',{profile,baseRevision,mutationId,...(area==='garden'?(GARDEN_PRICE===12000?{}:{expectedPrice:GARDEN_PRICE}):{expectedPrice})},token);
const get=(host,token,profile)=>expect(200,nile(host,'save?profile='+profile,undefined,token));
const envelope=(coins,extras={})=>({version:1,core:{v:2,coins:37,legacy:'keep'},all:{house:{coins,items:{sofa:1},legacy:'unchanged',...extras},packs:{science:{done:true}},other:[1,2,3]}});

// Existing signed reward history must survive all three purchases unchanged.
sqlite.prepare('INSERT INTO family_study_rewards(profile_id,path,question,choice,coins,multiplier,earned_at) VALUES(?,?,?,?,?,?,?)').run('child-5','grade-5/english/packs/mid-year-explained.html','house-review-reward',0,5,1,now);
const receipt=(await expect(200,nile(g5,'rewards?profile=child-5',undefined,j))).receipt;
assert.equal(receipt.total,5);
const ledger=sqlite.prepare('SELECT * FROM family_study_rewards').all();
const before=envelope(350000,{custom:{x:1},studyCredits:receipt});
await expect(503,buy(g5,j,'child-5',0,'rear-disabled','rear'),'REAR_UNAVAILABLE');
await expect(409,save(g5,j,'child-5',0,'forged-rear',envelope(350000,{homeRearExpansion:true})),'REAR_ENTITLEMENT_CONFLICT');
await expect(200,save(g5,j,'child-5',0,'initial-child5',before));
const prior=await get(g5,j,'child-5');
const migrationFor=area=>fs.readFileSync(new URL('./nile-'+area+'-migration.sql',import.meta.url),'utf8');
sqlite.exec(migrationFor('garden'));sqlite.exec(migrationFor('garden'));
if(GARDEN_PRICE!==12000)sqlite.exec(fs.readFileSync(new URL('./nile-garden-price-v2-migration.sql',import.meta.url),'utf8'));
// Garden-only compatibility and a wing table added between lookup and INSERT.
const transition=await expect(200,nile(g5,'register',{name:'Synthetic Migration Transition',credential}));
const tid=transition.profile.id,tt=transition.token;
await expect(200,save(g5,tt,tid,0,'transition-ready',envelope(350000)));
const transitionBefore=await get(g5,tt,tid),transitionPrepare=wrapper.prepare.bind(wrapper);let transitionInjected=false;
wrapper.prepare=sql=>{const q=transitionPrepare(sql);return {bind(...args){const stmt=q.bind(...args);return {...stmt,first:async()=>{
 const result=await stmt.first();
 if(!transitionInjected&&sql==="SELECT name FROM sqlite_master WHERE type='table' AND name=?"&&args[0]==='family_nile_rear_entitlements'){
  assert.equal(result,null);transitionInjected=true;sqlite.exec(migrationFor('rear'));
 }
 return result;
}}}}};
try{await expect(409,buy(g5,tt,tid,1,'transition-guard','garden'),'GARDEN_SAVE_CONFLICT')}
finally{wrapper.prepare=transitionPrepare}
assert(transitionInjected);assert.deepEqual(await get(g5,tt,tid),transitionBefore);
assert.equal((await expect(200,buy(g5,tt,tid,1,'transition-retry','garden'))).charged,GARDEN_PRICE);
for(const area of ['rear','left']){const sql=migrationFor(area);sqlite.exec(sql);sqlite.exec(sql);}
console.log('PASS no unsafe missing-table reference and additive-schema change fails closed before debit');
assert.deepEqual(await get(g5,j,'child-5'),prior);
await expect(401,buy(g5,null,'child-5',1,'rear-no-auth','rear'));
await expect(409,buy(g5,f,'child-5',1,'rear-wrong-profile','rear'));
await expect(409,buy(g5,j,'child-5',1,'rear-wrong-price','rear',1),'REAR_PRICE_CHANGED');
await expect(409,buy(g5,j,'child-5',1,'rear-stale-old-price','rear',150000),'REAR_PRICE_CHANGED');
await expect(409,buy(g5,j,'child-5',1,'left-stale-old-price','left',75000),'LEFT_PRICE_CHANGED');
await expect(409,buy(g5,j,'child-5',1,'left-stale-recent-price','left',30000),'LEFT_PRICE_CHANGED');
assert.deepEqual(await get(g5,j,'child-5'),prior);
await expect(409,save(g5,j,'child-5',1,'forged-left',envelope(350000,{homeLeftExpansion:true})),'LEFT_ENTITLEMENT_CONFLICT');
const r=await expect(200,buy(g5,j,'child-5',1,'rear-buy-once','rear'));
assert.equal(r.charged,50000);assert.equal(r.data.all.house.coins,300000);assert.equal(r.data.all.house.homeRearExpansion,true);assert.deepEqual(r.data.all.house.custom,{x:1});
assert.equal((await expect(200,buy(g5,j,'child-5',1,'rear-buy-once','rear'))).charged,0);
await expect(409,buy(g5,j,'child-5',2,'rear-buy-once','left'),'LEFT_SAVE_CONFLICT');
const l=await expect(200,buy(g5,j,'child-5',2,'left-buy-once','left'));
assert.equal(l.charged,20000);assert.equal(l.data.all.house.coins,280000);assert.equal(l.data.all.house.homeRearExpansion,true);assert.equal(l.data.all.house.homeLeftExpansion,true);
assert.equal((await expect(200,buy(g5,j,'child-5',3,'left-already-owned','left'))).charged,0);
const g=await expect(200,buy(g5,j,'child-5',3,'garden-buy-after','garden'));assert.equal(g.charged,GARDEN_PRICE);
assert.equal(g.data.all.house.coins,280000-GARDEN_PRICE);assert.equal(g.data.all.house.homeGardenExpansion,true);
assert.deepEqual(g.data.all.house.studyCredits,receipt);
assert.deepEqual(sqlite.prepare('SELECT * FROM family_study_rewards').all(),ledger);
const drop=structuredClone(g.data);delete drop.all.house.homeRearExpansion;
await expect(409,save(g5,j,'child-5',4,'remove-rear',drop),'REAR_ENTITLEMENT_CONFLICT');
const dropL=structuredClone(g.data);delete dropL.all.house.homeLeftExpansion;
await expect(409,save(g5,j,'child-5',4,'remove-left',dropL),'LEFT_ENTITLEMENT_CONFLICT');
assert.deepEqual((await get(g5,j,'child-5')).data,g.data);
assert.throws(()=>sqlite.prepare("UPDATE family_nile_saves SET data=? WHERE profile_id=?").run(JSON.stringify(drop),'child-5'));
assert.throws(()=>sqlite.prepare("DELETE FROM family_nile_rear_entitlements WHERE profile_id=?").run('child-5'));
assert.throws(()=>sqlite.prepare("DELETE FROM family_nile_left_entitlements WHERE profile_id=?").run('child-5'));
await expect(200,save(g6,m,'child-6',0,'initial-child6',envelope(19999)));
await expect(409,buy(g6,m,'child-6',1,'left-too-poor','left'),'LEFT_INSUFFICIENT_FUNDS');
assert.equal((await get(g6,m,'child-6')).data.all.house.coins,19999);
await expect(200,save(g6,m,'child-6',1,'child6-ready',envelope(70000)));
const m2=(await expect(200,nile(g6,'login',{name:'Murad',credential}))).token;
const race=await Promise.all([buy(g6,m,'child-6',2,'rear-race-one','rear'),buy(g6,m2,'child-6',2,'left-race-two','left')]);
assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
const current=await get(g6,m,'child-6');const other=current.data.all.house.homeRearExpansion?'left':'rear';
const finished=await expect(200,buy(g6,m,'child-6',3,'buy-other-room',other));
assert.equal(finished.data.all.house.coins,0);assert.equal(finished.data.all.house.homeRearExpansion,true);assert.equal(finished.data.all.house.homeLeftExpansion,true);
assert.equal((await get(g5,f,fid)).data,null);
// Partial schemas fail closed on paid owners, including purchases in another
// area. Reapplying the additive migration restores the byte-equivalent save.
const oldRear=await get(g5,j,'child-5');
sqlite.exec('DROP TRIGGER family_nile_rear_purchase_guard;');
await expect(503,nile(g5,'save?profile=child-5',undefined,j),'REAR_UNAVAILABLE');
await expect(503,save(g5,j,'child-5',4,'partial-save-rear',oldRear.data),'REAR_UNAVAILABLE');
await expect(503,buy(g5,j,'child-5',4,'partial-other-garden','garden'),'REAR_UNAVAILABLE');
assert.deepEqual(JSON.parse(sqlite.prepare('SELECT data FROM family_nile_saves WHERE profile_id=?').get('child-5').data),oldRear.data);
sqlite.exec(migrationFor('rear'));assert.deepEqual(await get(g5,j,'child-5'),oldRear);
const oldLeft=await get(g6,m,'child-6');
sqlite.exec('DROP TRIGGER family_nile_left_purchase_debit;');
await expect(503,nile(g6,'save?profile=child-6',undefined,m),'LEFT_UNAVAILABLE');
await expect(503,save(g6,m,'child-6',4,'partial-save-left',oldLeft.data),'LEFT_UNAVAILABLE');
await expect(503,buy(g6,m,'child-6',4,'partial-other-garden','garden'),'LEFT_UNAVAILABLE');
assert.deepEqual(JSON.parse(sqlite.prepare('SELECT data FROM family_nile_saves WHERE profile_id=?').get('child-6').data),oldLeft.data);
sqlite.exec(migrationFor('left'));assert.deepEqual(await get(g6,m,'child-6'),oldLeft);
console.log('PASS partial wing schema fail-closed, no debit, recovery preserves exact paid state');
// The original preflight-only check failed here: it captured "no previous
// entitlement ID", then a competing room purchase and ordinary save advanced
// the wallet to the requested future revision. Test every target handler.
for(const [target,source] of [['garden','rear'],['rear','left'],['left','rear']]){
 const fresh=await expect(200,nile(g5,'register',{name:'Synthetic Cross Race '+target,credential}));
 const id=fresh.profile.id,token=fresh.token,mutation='cross-race-'+target;
 await expect(200,save(g5,token,id,0,'cross-ready-'+target,envelope(350000)));
 const prepare=wrapper.prepare.bind(wrapper);let injected=false,postSave;
 wrapper.prepare=sql=>{const q=prepare(sql);return {bind(...args){const stmt=q.bind(...args);return {...stmt,first:async()=>{
  const result=await stmt.first();
  if(!injected&&sql==='SELECT mutation_id FROM family_nile_'+source+'_entitlements WHERE profile_id=?'&&args[0]===id){
   injected=true;
   const purchased=await expect(200,buy(g5,token,id,1,mutation,source));
   await expect(200,save(g5,token,id,2,'cross-intervening-'+target,purchased.data));
   postSave=await get(g5,token,id);
  }
  return result;
 }}}}};
 try{await expect(409,buy(g5,token,id,3,mutation,target),target.toUpperCase()+'_SAVE_CONFLICT')}
 finally{wrapper.prepare=prepare}
 assert(injected);assert.deepEqual(await get(g5,token,id),postSave);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_'+target+'_entitlements WHERE profile_id=?').get(id).n,0);
 assert.equal(sqlite.prepare('SELECT mutation_id FROM family_nile_'+source+'_entitlements WHERE profile_id=?').get(id).mutation_id,mutation);
 assert.equal((await expect(200,buy(g5,token,id,1,mutation,source))).charged,0);
 console.log('PASS atomic cross-area historical mutation race',source,'→',target);
}
// Former proposed (never deployed) price triggers must fail readiness rather
// than be silently accepted with the new client/server quote.
for(const [area,currentPrice,oldPrice] of [['rear','50000','150000'],['left','20000','75000'],['left','20000','30000']]){
 const current=await get(g5,j,'child-5');
 sqlite.exec('DROP TRIGGER family_nile_'+area+'_purchase_guard; DROP TRIGGER family_nile_'+area+'_purchase_debit;');
 sqlite.exec(migrationFor(area).replaceAll(currentPrice,oldPrice));
 await expect(503,nile(g5,'save?profile=child-5',undefined,j),area.toUpperCase()+'_UNAVAILABLE');
 await expect(503,buy(g5,j,'child-5',4,'obsolete-schema-'+area,area),area.toUpperCase()+'_UNAVAILABLE');
 assert.deepEqual(JSON.parse(sqlite.prepare('SELECT data FROM family_nile_saves WHERE profile_id=?').get('child-5').data),current.data);
 sqlite.exec('DROP TRIGGER family_nile_'+area+'_purchase_guard; DROP TRIGGER family_nile_'+area+'_purchase_debit;');
 sqlite.exec(migrationFor(area));assert.deepEqual(await get(g5,j,'child-5'),current);
}
console.log('PASS stale former quote/trigger prices refuse purchase; existing paid state unchanged');
console.log('PASS two independent house entitlements, fixed quotes, both grades, cross-room CAS, duplicate retry, insufficient funds, ordinary save and SQL marker guards, guest/migration isolation, existing garden compatible.');
