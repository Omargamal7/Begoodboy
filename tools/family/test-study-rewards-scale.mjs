// V1 -> V2 migration: actual synthetic authenticated API, old earned/spent
// balances and signed receipts, both grades. Never reads production data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',credential='e'.repeat(64);
const rows=[[5,'g5a.pages.dev','Jimmy',5,32],[6,'g6f.pages.dev','Murad',3,19]].map(([grade,host,name,earned,balance])=>({grade,host,name,earned,balance,id:'child-'+grade,path:'grade-'+grade+'/maths/packs/scale.html'}));
const catalog={version:1,scored:Object.fromEntries(rows.map(g=>[g.path,{historical:[3,0],legacy:[3,0],phase1:[3,0],oldCompat:[2,1],wrong:[3,0],right:[3,1],invalid:[2,0]}]))};
env.ASSETS={fetch:async()=>new Response(JSON.stringify(catalog))};
const expect=async(n,p)=>{const r=await p;assert.equal(r.status,n,JSON.stringify(r.body));return r;};
const hub=(...a)=>call(env,...a);
const setup=await expect(200,hub(parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET}));
sqlite.exec('DROP TABLE family_study_rewards');
sqlite.exec(fs.readFileSync(new URL('./study-rewards-migration.sql',import.meta.url),'utf8'));
const score=(g,question,choice,correct=true,marked=true)=>({path:g.path,question,choice,correct,topic:'Synthetic scale test',...(marked?{rewardVersion:1}:{})});
const sync=(g,scores)=>hub(g.host,'sync',{profile:g.id,scores},g.cookie);
async function nile(g,route,body,token=g.token){const headers={Origin:'https://nilecity.pages.dev','Sec-Fetch-Site':'cross-site','CF-Connecting-IP':'192.0.2.31'};if(token)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';const r=await handleFamily({request:new Request('https://'+g.host+'/api/family/nile/'+route,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}),env});return {status:r.status,body:await r.json()};}
const save=(g,baseRevision,mutationId,coins,studyCredits)=>({profile:g.id,baseRevision,mutationId,data:{version:1,core:null,all:{house:{coins,studyCredits,own:{grass:4}}}}});
for(const g of rows){
 await expect(200,hub(parent,'parent/password',{grade:g.grade,credential},setup.cookie));
 g.cookie=(await expect(200,hub(g.host,'login',{name:g.name,credential}))).cookie;
 g.token=(await expect(200,nile(g,'login',{name:g.name,credential}))).body.token;
 // Simulate V1 accepted first-score grant; retain its original base coins and choice.
 await expect(200,sync(g,[score(g,'historical',0,g.earned===5,false),score(g,'legacy',0,true,false)]));
 sqlite.prepare('INSERT INTO family_study_rewards(profile_id,path,question,choice,coins,earned_at) VALUES(?,?,?,?,?,?)').run(g.id,g.path,'historical',0,g.earned,12345);
 g.old=(await expect(200,nile(g,'rewards?profile='+g.id))).body.receipt;assert.equal(g.old.total,g.earned);
 assert.equal((await expect(200,hub(g.host,'rewards?profile='+g.id,undefined,g.cookie))).body.rewardPolicy,null);
 await expect(200,nile(g,'save',save(g,0,'pre-scale-earned-'+g.grade,g.balance+5,g.old)));
 await expect(200,nile(g,'save',save(g,1,'pre-scale-spent-'+g.grade,g.balance,g.old)));
 g.oldState=(await expect(200,nile(g,'save?profile='+g.id))).body;
 // New marker is retryable rather than silently downgraded while schema is V1.
 await expect(503,sync(g,[score(g,'right',1)]));
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_scores WHERE profile_id=?').get(g.id).n,2);
}
const prior=sqlite.prepare('SELECT profile_id,path,question,choice,coins,earned_at FROM family_study_rewards ORDER BY profile_id').all();
assert(!sqlite.prepare('PRAGMA table_info("family_study_rewards")').all().some(c=>c.name==='multiplier'));
const migration=fs.readFileSync(new URL('./study-rewards-scale-migration.sql',import.meta.url),'utf8');sqlite.exec(migration);
const after=sqlite.prepare('SELECT profile_id,path,question,choice,coins,earned_at FROM family_study_rewards ORDER BY profile_id').all();assert.deepEqual(after,prior);
assert.deepEqual(sqlite.prepare('SELECT multiplier FROM family_study_rewards ORDER BY profile_id').all().map(x=>x.multiplier),[1,1]);
// Duplicate direct ALTER fails closed, hence deployment guard/one-time migration.
assert.throws(()=>sqlite.exec(migration),/duplicate column/i);
// Before activation both old and compatible deployments see identical cumulative
// totals and continue awarding 3/5. No scaled rows exist in this phase.
for(const g of rows){
 assert.deepEqual((await expect(200,nile(g,'save?profile='+g.id))).body,g.oldState);
 assert.deepEqual((await expect(200,nile(g,'rewards?profile='+g.id))).body.receipt,g.old);
 assert.deepEqual((await expect(200,hub(g.host,'rewards?profile='+g.id,undefined,g.cookie))).body.rewardPolicy,{firstAttempt:3,correctBonus:2});
 const phase=await expect(200,sync(g,[score(g,'phase1',0)]));assert.equal(phase.body.studyRewardTotal,g.earned+5);assert.equal(phase.body.newGrants,1);
 // Mixed deployment before activation: old SQL omitting multiplier still
 // accepts a legitimate first attempt at the same base rate.
 await wrapper.batch([
  wrapper.prepare('INSERT OR IGNORE INTO family_study_rewards(profile_id,path,question,choice,coins,earned_at) VALUES(?,?,?,?,?,?)').bind(g.id,g.path,'oldCompat',0,3,12346),
  wrapper.prepare('INSERT OR IGNORE INTO family_scores(profile_id,path,question,choice,correct,topic,recorded_at) VALUES(?,?,?,?,?,?,?)').bind(g.id,g.path,'oldCompat',0,0,'Synthetic old worker',12346)
 ]);
 const oldTotal=sqlite.prepare('SELECT SUM(coins) total FROM family_study_rewards WHERE profile_id=?').get(g.id).total;
 assert.equal(oldTotal,g.earned+8);assert.equal((await expect(200,nile(g,'rewards?profile='+g.id))).body.receipt.total,oldTotal);
}
// Deliberately activate between server phase read and D1 write. The first
// unmarked score statement precedes the stale award statement, so the abort
// must roll back the entire mixed transaction, not just the reward row.
const activate=fs.readFileSync(new URL('./study-rewards-scale-activate.sql',import.meta.url),'utf8');
// Partial migration may not activate or accept a new marked write.
const guardSQL=sqlite.prepare("SELECT sql FROM sqlite_master WHERE type='trigger' AND name='family_study_reward_rate_guard'").get().sql;
sqlite.exec('DROP TRIGGER family_study_reward_rate_guard');sqlite.exec(activate);
assert.equal(sqlite.prepare('SELECT multiplier FROM family_study_reward_policy WHERE singleton=1').get().multiplier,1);
await expect(503,sync(rows[0],[score(rows[0],'wrong',1)]));
sqlite.exec(guardSQL);
const originalBatch=wrapper.batch.bind(wrapper);let fired=false;
wrapper.batch=async queries=>{if(!fired){fired=true;sqlite.exec(activate);}return originalBatch(queries);};
const raced=rows[0];await expect(503,sync(raced,[score(raced,'raceLegacy',0,true,false),score(raced,'wrong',1)]));wrapper.batch=originalBatch;
assert(fired);assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM family_scores WHERE question IN ('raceLegacy','wrong')").get().n,0);
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM family_study_rewards WHERE question='wrong'").get().n,0);
sqlite.exec(activate);sqlite.exec(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));assert.equal(sqlite.prepare('SELECT multiplier FROM family_study_reward_policy WHERE singleton=1').get().multiplier,20);
assert.throws(()=>sqlite.exec('UPDATE family_study_reward_policy SET multiplier=1 WHERE singleton=1'),/cannot be downgraded/);
assert.throws(()=>sqlite.exec('DELETE FROM family_study_reward_policy'),/cannot be deleted/);
assert.throws(()=>sqlite.exec('INSERT OR REPLACE INTO family_study_reward_policy(singleton,multiplier) VALUES(1,1)'),/cannot be downgraded/);
// An actual V1 default-multiplier insert from a stale origin (even with OR
// IGNORE) is rejected; the preceding/following score statements roll back.
for(const g of rows){
 const legacyStmt=wrapper.prepare('INSERT OR IGNORE INTO family_scores(profile_id,path,question,choice,correct,topic,recorded_at) VALUES(?,?,?,?,?,?,?)').bind(g.id,g.path,'oldWorkerEarlier',0,1,'Synthetic old worker',12345);
 const staleStmt=wrapper.prepare('INSERT OR IGNORE INTO family_study_rewards(profile_id,path,question,choice,coins,earned_at) VALUES(?,?,?,?,?,?)').bind(g.id,g.path,'oldWorkerStale',0,5,12345);
 const subsequent=wrapper.prepare('INSERT OR IGNORE INTO family_scores(profile_id,path,question,choice,correct,topic,recorded_at) VALUES(?,?,?,?,?,?,?)').bind(g.id,g.path,'oldWorkerStale',0,1,'Synthetic old worker',12345);
 await assert.rejects(wrapper.batch([legacyStmt,staleStmt,subsequent]),/study reward policy changed/);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM family_scores WHERE question IN ('oldWorkerEarlier','oldWorkerStale')").get().n,0);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM family_study_rewards WHERE question='oldWorkerStale'").get().n,0);
}
for(const g of rows){
 assert.deepEqual((await expect(200,nile(g,'save?profile='+g.id))).body,g.oldState);
 assert.equal((await expect(200,nile(g,'rewards?profile='+g.id))).body.receipt.total,g.earned+8);
 const policy=(await expect(200,hub(g.host,'rewards?profile='+g.id,undefined,g.cookie))).body.rewardPolicy;assert.deepEqual(policy,{firstAttempt:60,correctBonus:40});
 // Invalid reward batch is entirely rejected before inserts. Later correct retry earns.
 const bad=await expect(422,sync(g,[score(g,'wrong',1),score(g,'invalid',99)]));assert.deepEqual(bad.body.invalidIndices,[1]);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_scores WHERE profile_id=?').get(g.id).n,4);
 const batch=[score(g,'historical',0),score(g,'legacy',0),score(g,'wrong',1),score(g,'right',1,false)];
 const first=await expect(200,sync(g,batch));assert.equal(first.body.studyRewardTotal,g.earned+168);assert.equal(first.body.newGrants,2);
 const retry=await expect(200,sync(g,batch));assert.equal(retry.body.studyRewardTotal,g.earned+168);assert.equal(retry.body.newGrants,0);
 assert.equal((await expect(200,sync(g,[score(g,'wrong',0)]))).body.newGrants,0);
 const ledger=sqlite.prepare('SELECT question,coins,multiplier FROM family_study_rewards WHERE profile_id=? ORDER BY question').all(g.id);
 assert.deepEqual(ledger.map(r=>[r.question,r.coins,r.multiplier]),[['historical',g.earned,1],['oldCompat',3,1],['phase1',5,1],['right',5,20],['wrong',3,20]]);
 // Old signed receipt remains valid despite larger earned total, until applying the newer watermark.
 assert.equal((await expect(200,nile(g,'rewards/validate',{profile:g.id,receipt:g.old}))).body.total,g.earned);
 const spend=save(g,2,'offline-spent-after-'+g.grade,g.balance-5,g.old);const ack=(await expect(200,nile(g,'save',spend))).body;
 assert.deepEqual((await expect(200,nile(g,'save',spend))).body,ack);
 const updated=(await expect(200,nile(g,'rewards?profile='+g.id))).body.receipt;assert.equal(updated.total,g.earned+168);
 // Same signed delta, never multiply again, and prices/balance stay unchanged.
 const credited=save(g,3,'scale-credit-'+g.grade,g.balance-5+updated.total-g.old.total,updated);
 const creditedAck=(await expect(200,nile(g,'save',credited))).body;assert.deepEqual((await expect(200,nile(g,'save',credited))).body,creditedAck);
 await expect(409,nile(g,'save',save(g,4,'rollback-old-'+g.grade,g.balance,g.old)));
 await expect(409,nile(g,'rewards/validate',{profile:g.id,receipt:g.old}));
 await expect(400,nile(g,'rewards/validate',{profile:g.id,receipt:{...updated,total:updated.total*20}}));
 assert.equal((await expect(200,nile(g,'save?profile='+g.id))).body.data.all.house.coins,g.balance-5+168);
}
assert.equal((await expect(200,hub(rows[0].host,'rewards?profile='+rows[0].id,undefined,rows[0].cookie))).body.total,173);
assert.equal((await expect(200,hub(rows[1].host,'rewards?profile='+rows[1].id,undefined,rows[1].cookie))).body.total,171);
const dashboard=(await expect(200,hub(parent,'parent/dashboard',undefined,setup.cookie))).body;assert.deepEqual(dashboard.children.map(g=>[g.grade,g.studyRewardTotal]),[[5,173],[6,171]]);
await expect(401,nile(rows[1],'rewards?profile='+rows[1].id,undefined,rows[0].token));
console.log('PASS V1 to V2 both grades: historical ledger and spent snapshots byte-equal, old signed receipts unchanged, pre-migration 503, old-rate compatibility, stale origin and policy-change race atomic rollback, +60/+100 once, invalid atomicity, CAS/lost ACK and monotonic watermark, no cross-profile mint');
