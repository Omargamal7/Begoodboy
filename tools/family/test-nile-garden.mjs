import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
import {NILE_ORIGIN} from './nile.mjs';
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
const buy=(host,token,profile,baseRevision,mutationId,expectedPrice=120000)=>nile(host,'garden-expand',{profile,baseRevision,mutationId,expectedPrice},token);
const get=(host,token,profile)=>expect(200,nile(host,'save?profile='+profile,undefined,token));
const envelope=(coins,extras={})=>({version:1,core:{v:2,coins:37,legacy:'keep'},all:{house:{coins,items:{sofa:1},legacy:'unchanged',...extras},packs:{science:{done:true}},other:[1,2,3]}});
const path='grade-5/english/packs/mid-year-explained.html';
sqlite.prepare('INSERT INTO family_study_rewards(profile_id,path,question,choice,coins,multiplier,earned_at) VALUES(?,?,?,?,?,?,?)').run('child-5',path,'test-garden',0,5,1,now);
const receipt=(await expect(200,nile(g5,'rewards?profile=child-5',undefined,j))).receipt;
assert.equal(receipt.total,5);
const before=envelope(200000,{studyCredits:receipt,custom:{x:1}});
await expect(503,buy(g5,j,'child-5',0,'garden-disabled'),'GARDEN_UNAVAILABLE');
await expect(409,save(g5,j,'child-5',0,'forged-before',envelope(200000,{homeGardenExpansion:true})),'GARDEN_ENTITLEMENT_CONFLICT');
await expect(200,save(g5,j,'child-5',0,'init-jim-1',before));
const prior=await get(g5,j,'child-5'),ledger=sqlite.prepare('SELECT * FROM family_study_rewards').all();
const initialMigration=fs.readFileSync(new URL('./nile-garden-migration.sql',import.meta.url),'utf8');const migration=fs.readFileSync(new URL('./nile-garden-price-v2-migration.sql',import.meta.url),'utf8');sqlite.exec(initialMigration);
await expect(503,buy(g5,j,'child-5',1,'garden-before-price-upgrade'),'GARDEN_UNAVAILABLE');
assert.deepEqual(await get(g5,j,'child-5'),prior);
// Existing v1 paid entitlement is untouched by the v2 trigger replacement.
const historic=await expect(200,nile(g5,'register',{name:'Synthetic Historic Buyer',credential}));
const hid=historic.profile.id,ht=historic.token;
await expect(200,save(g5,ht,hid,0,'historic-before',envelope(12345)));
sqlite.prepare('INSERT INTO family_nile_garden_entitlements(profile_id,mutation_id,base_revision,purchase_revision,purchased_at) VALUES(?,?,?,?,?)').run(hid,'historic-purchase',1,2,now);
const historicBefore=await get(g5,ht,hid);assert.equal(historicBefore.data.all.house.coins,345);assert(historicBefore.data.all.house.homeGardenExpansion);
const historicEntitlement=sqlite.prepare('SELECT * FROM family_nile_garden_entitlements WHERE profile_id=?').get(hid);
sqlite.exec(migration);sqlite.exec(migration);
assert.deepEqual(await get(g5,ht,hid),historicBefore);assert.deepEqual(sqlite.prepare('SELECT * FROM family_nile_garden_entitlements WHERE profile_id=?').get(hid),historicEntitlement);
assert.equal((await expect(200,buy(g5,ht,hid,2,'historic-retry'))).charged,0);
sqlite.prepare('DELETE FROM family_profiles WHERE id=?').run(hid);
assert.deepEqual(await get(g5,j,'child-5'),prior);assert.deepEqual(sqlite.prepare('SELECT * FROM family_study_rewards').all(),ledger);
await expect(401,buy(g5,null,'child-5',1,'garden-no-auth'));
await expect(403,nile(g5,'garden-expand',{profile:'child-5',baseRevision:1,mutationId:'garden-bad-origin'},j,'https://evil.example'));
await expect(401,buy(g6,j,'child-6',1,'garden-wrong-grade'));await expect(409,buy(g5,f,'child-5',1,'garden-wrong-profile'));
await expect(403,buy(parent,j,'child-5',1,'garden-parent-host'));
await expect(400,nile(g5,'garden-expand',{profile:'child-5',baseRevision:1,mutationId:'garden-cheap',price:1},j));
await expect(409,buy(g5,f,fid,0,'garden-no-cloud'),'GARDEN_SYNC_REQUIRED');
await expect(409,buy(g5,j,'child-5',0,'garden-stale'),'GARDEN_SAVE_CONFLICT');
await expect(409,buy(g5,j,'child-5',1,'init-jim-1'),'GARDEN_SAVE_CONFLICT');
await expect(409,save(g5,j,'child-5',1,'forged-after',envelope(200000,{homeGardenExpansion:true})),'GARDEN_ENTITLEMENT_CONFLICT');
assert.deepEqual(await get(g5,j,'child-5'),prior);
await expect(409,buy(g5,j,'child-5',1,'garden-old-quote',12000),'GARDEN_PRICE_CHANGED');
await expect(409,nile(g5,'garden-expand',{profile:'child-5',baseRevision:1,mutationId:'garden-no-quote'},j),'GARDEN_PRICE_CHANGED');
assert.deepEqual(await get(g5,j,'child-5'),prior);
const owned=await expect(200,buy(g5,j,'child-5',1,'garden-jim-purchase'));
assert.equal(owned.revision,2);assert.equal(owned.purchaseRevision,2);assert.equal(owned.charged,120000);assert.equal(owned.alreadyPurchased,false);
assert.deepEqual(owned.data,{...before,all:{...before.all,house:{...before.all.house,coins:80000,homeGardenExpansion:true}}});
assert.deepEqual((await get(g5,j,'child-5')).data,owned.data);assert.deepEqual(sqlite.prepare('SELECT * FROM family_study_rewards').all(),ledger);
const replay=await expect(200,buy(g5,j,'child-5',1,'garden-jim-purchase'));assert.equal(replay.charged,0);assert.equal(replay.alreadyPurchased,true);assert.deepEqual(replay.data,owned.data);
await expect(409,buy(g5,j,'child-5',1,'garden-stale-other'),'GARDEN_SAVE_CONFLICT');
const again=await expect(200,buy(g5,j,'child-5',2,'garden-already-own'));assert.equal(again.charged,0);assert.equal(again.purchaseRevision,2);
await expect(409,save(g5,j,'child-5',2,'restore-old-jim',before),'GARDEN_ENTITLEMENT_CONFLICT');
await expect(409,save(g5,j,'child-5',2,'restore-false-jim',{...owned.data,all:{...owned.data.all,house:{...owned.data.all.house,homeGardenExpansion:false}}}),'GARDEN_ENTITLEMENT_CONFLICT');
await expect(409,save(g5,j,'child-5',2,'garden-jim-purchase',owned.data),'GARDEN_ENTITLEMENT_CONFLICT');
const spent=structuredClone(owned.data);spent.all.house.coins=7650;spent.all.house.items.sofa=2;
await expect(200,save(g5,j,'child-5',2,'normal-spend-after',spent));
const oldRetry=await expect(200,buy(g5,j,'child-5',1,'garden-jim-purchase'));assert.equal(oldRetry.charged,0);assert.equal(oldRetry.revision,3);assert.deepEqual(oldRetry.data,spent);
const oldReceipt=structuredClone(spent);delete oldReceipt.all.house.studyCredits;
await expect(409,save(g5,j,'child-5',3,'remove-study-receipt',oldReceipt));
assert.deepEqual((await get(g5,j,'child-5')).data,spent);
// Direct old reader SQL cannot forge or erase the marker; immutable entitlement.
assert.throws(()=>sqlite.prepare('UPDATE family_nile_saves SET data=? WHERE profile_id=?').run(JSON.stringify(before),'child-5'));
assert.throws(()=>sqlite.prepare('UPDATE family_nile_garden_entitlements SET purchase_revision=4 WHERE profile_id=?').run('child-5'));
assert.throws(()=>sqlite.prepare('DELETE FROM family_nile_garden_entitlements WHERE profile_id=?').run('child-5'));
// G6 insufficient, then competing distinct purchases exactly one debit.
await expect(200,save(g6,m,'child-6',0,'murad-insufficient',envelope(119999)));
await expect(409,buy(g6,m,'child-6',1,'garden-not-enough'),'GARDEN_INSUFFICIENT_FUNDS');
assert.equal((await get(g6,m,'child-6')).data.all.house.coins,119999);
assert.throws(()=>sqlite.prepare('UPDATE family_nile_saves SET data=? WHERE profile_id=?').run(JSON.stringify(envelope(119999,{homeGardenExpansion:true})),'child-6'));
await expect(200,save(g6,m,'child-6',1,'murad-ready',envelope(120000)));
const m2=(await expect(200,nile(g6,'login',{name:'Murad',credential}))).token;
const race=await Promise.all([buy(g6,m,'child-6',2,'garden-race-one'),buy(g6,m2,'child-6',2,'garden-race-two')]);assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);assert.equal(race.find(x=>x.status===200).body.charged,120000);assert.equal((await get(g6,m,'child-6')).data.all.house.coins,0);
// Old reader direct insert cannot create entitlement; no live state changes.
assert.throws(()=>sqlite.prepare('INSERT INTO family_nile_saves(profile_id,revision,data,mutation_id,updated_at) VALUES(?,?,?,?,?)').run(fid,1,JSON.stringify(envelope(130000,{homeGardenExpansion:true})),'old-reader-forge',now));
// Friend profile independently purchases; duplicate simultaneous same mutation exactly once.
await expect(200,save(g5,f,fid,0,'friend-old-price',envelope(1200)));
await expect(409,buy(g5,f,fid,1,'garden-old-price'),'GARDEN_INSUFFICIENT_FUNDS');
assert.equal((await get(g5,f,fid)).data.all.house.coins,1200);
assert.throws(()=>sqlite.prepare('INSERT INTO family_nile_garden_entitlements(profile_id,mutation_id,base_revision,purchase_revision,purchased_at) VALUES(?,?,?,?,?)').run(fid,'sql-old-price',1,2,now));
await expect(200,save(g5,f,fid,1,'friend-ready',envelope(130000)));
const frace=await Promise.all([buy(g5,f,fid,2,'garden-friend-purchase'),buy(g5,f,fid,2,'garden-friend-purchase')]);
assert.deepEqual(frace.map(x=>x.status),[200,200]);assert.deepEqual(frace.map(x=>x.body.charged).sort((a,b)=>a-b),[0,120000]);assert.equal((await get(g5,f,fid)).data.all.house.coins,10000);
// Revoked bearer after preflight cannot commit; inject revocation immediately before SQL write.
await expect(200,save(g6,of,ofid,0,'other-friend-init',envelope(140000)));
const prepare=wrapper.prepare.bind(wrapper);let intercepted=false;
wrapper.prepare=sql=>{const q=prepare(sql);return {bind(...args){const stmt=q.bind(...args);return {...stmt,run:async()=>{if(!intercepted&&sql.startsWith('INSERT OR IGNORE INTO family_nile_garden_entitlements')){intercepted=true;sqlite.prepare('DELETE FROM family_nile_sessions WHERE profile_id=?').run(ofid);}return stmt.run();}};}};};
await expect(401,buy(g6,of,ofid,1,'garden-revoked-preflight'));wrapper.prepare=prepare;
assert(intercepted);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_garden_entitlements WHERE profile_id=?').get(ofid).n,0);assert.equal(JSON.parse(sqlite.prepare('SELECT data FROM family_nile_saves WHERE profile_id=?').get(ofid).data).all.house.coins,140000);
const of2=(await expect(200,nile(g6,'login',{name:'Other Synthetic Friend',credential}))).token;
for(const [i,balance] of ['140000',140000.5,Number.MAX_SAFE_INTEGER+1].entries()){
 await expect(200,save(g6,of2,ofid,i+1,'malformed-balance-'+i,envelope(balance)));
 await expect(409,buy(g6,of2,ofid,i+2,'garden-malformed-'+i),'GARDEN_SYNC_REQUIRED');
}
// The exact 512 KiB old envelope is valid, but expansion marker cannot push
// it past the cloud limit or debit the account.
const oversized=envelope(140000);oversized.all.padding='';oversized.all.padding='x'.repeat(524288-Buffer.byteLength(JSON.stringify(oversized)));
assert.equal(Buffer.byteLength(JSON.stringify(oversized)),524288);
await expect(200,save(g6,of2,ofid,4,'max-envelope-size',oversized));
await expect(413,buy(g6,of2,ofid,5,'garden-max-envelope'),'GARDEN_SAVE_TOO_LARGE');
assert.equal((await get(g6,of2,ofid)).data.all.house.coins,140000);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_garden_entitlements').get().n,3);
// Interleave ordinary newer save immediately before purchase CAS; stale
// purchase must not debit or rebase on the newly reported balance.
await expect(200,save(g6,of2,ofid,5,'race-ready-save',envelope(140000)));
const beforeRacePrepare=wrapper.prepare.bind(wrapper);let raced=false;
wrapper.prepare=sql=>{const q=beforeRacePrepare(sql);return {bind(...args){const stmt=q.bind(...args);return {...stmt,run:async()=>{if(!raced&&sql.startsWith('INSERT OR IGNORE INTO family_nile_garden_entitlements')){raced=true;await expect(200,save(g6,of2,ofid,6,'race-winning-save',envelope(150000)));}return stmt.run();}};}};};
await expect(409,buy(g6,of2,ofid,6,'garden-stale-race'),'GARDEN_SAVE_CONFLICT');wrapper.prepare=beforeRacePrepare;
assert(raced);const winner=await get(g6,of2,ofid);assert.equal(winner.revision,7);assert.equal(winner.data.all.house.coins,150000);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_garden_entitlements WHERE profile_id=?').get(ofid).n,0);
// Partial schema rollback fails closed for purchased profiles; old readers still guarded.
sqlite.exec('DROP TRIGGER family_nile_garden_purchase_guard;');
await expect(503,save(g5,j,'child-5',3,'rollback-drop-marker',before),'GARDEN_UNAVAILABLE');
await expect(503,buy(g5,j,'child-5',3,'rollback-garden'),'GARDEN_UNAVAILABLE');
await expect(503,nile(g5,'save?profile=child-5',undefined,j),'GARDEN_UNAVAILABLE');
sqlite.exec(migration);
assert.deepEqual((await get(g5,j,'child-5')).data,spent);
assert.deepEqual(sqlite.prepare('SELECT * FROM family_study_rewards').all(),ledger);
// A mistakenly retained obsolete 1200-price trigger with the same name must
// not be considered a compatible migration or claim a 120000 debit.
const obsolete=migration.match(/CREATE TRIGGER IF NOT EXISTS family_nile_garden_purchase_debit[\s\S]+?\nEND;/)[0].replaceAll('120000','12000');
sqlite.exec('DROP TRIGGER family_nile_garden_purchase_debit;');sqlite.exec(obsolete);
await expect(503,buy(g6,of2,ofid,7,'garden-obsolete-price'),'GARDEN_UNAVAILABLE');
assert.equal(JSON.parse(sqlite.prepare('SELECT data FROM family_nile_saves WHERE profile_id=?').get(ofid).data).all.house.coins,150000);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_garden_entitlements WHERE profile_id=?').get(ofid).n,0);
sqlite.exec('DROP TRIGGER family_nile_garden_purchase_debit;');sqlite.exec(migration);
assert.deepEqual(await get(g6,of2,ofid),winner);
// Account deletion remains possible as existing cascade, not an entitlement reset API.
sqlite.prepare('DELETE FROM family_profiles WHERE id=?').run(fid);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_garden_entitlements WHERE profile_id=?').get(fid).n,0);
console.log('PASS Nile garden (120000 price; old 1200 refused; stale 12000 quote rejected): disabled migration, profile/origin/revocation, exact fixed debit and opaque keys/receipt, stale and duplicate CAS, old-client marker/restore guard, simultaneous child/friend purchases, schema rollback, malformed balance, no reward mutation.');
