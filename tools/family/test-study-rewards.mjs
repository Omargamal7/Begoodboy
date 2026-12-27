import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),g5='g5a.pages.dev',g6='g6f.pages.dev',parent='begoodboy.pages.dev';
const p5='grade-5/maths/packs/revision.html',p6='grade-6/maths/packs/revision.html',credential='a'.repeat(64);
const catalog={version:1,scored:{[p5]:{old:[3,1],first:[3,1],wrong:[2,0],import:[2,1],after:[2,1]},[p6]:{first:[4,2]}}};
env.ASSETS={fetch:async url=>{assert.equal(url.pathname,'/app/family/reward-catalog.json');assert([g5,g6].includes(url.hostname));return new Response(JSON.stringify(catalog));}};
const expect=async(n,p)=>{const r=await p;assert.equal(r.status,n,JSON.stringify(r.body));return r;};
const hub=(...a)=>call(env,...a);
const setup=await expect(200,hub(parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET}));
for(const grade of [5,6])await expect(200,hub(parent,'parent/password',{grade,credential},setup.cookie));
const james=await expect(200,hub(g5,'login',{name:'Jimmy',credential}));
const mo=await expect(200,hub(g6,'login',{name:'Murad',credential}));
const friend=await expect(200,hub(g5,'register',{name:'A Friend',credential}));
const score=(path,question,choice,correct,reward=true)=>({path,question,choice,correct,topic:'Test',...(reward?{rewardVersion:1}:{})});
const sync=(host,id,cookie,scores)=>hub(host,'sync',{profile:id,scores},cookie);
async function nile(host,route,body,token){const headers={Origin:'https://nilecity.pages.dev','Sec-Fetch-Site':'cross-site','CF-Connecting-IP':'192.0.2.5'};if(token)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';const res=await handleFamily({request:new Request('https://'+host+'/api/family/nile/'+route,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}),env});return {status:res.status,body:await res.json()};}
// Additive migration preserves all earlier first scores, and fresh requests retry if schema missing.
sqlite.exec('DROP TABLE family_study_rewards');
await expect(200,sync(g5,'child-5',james.cookie,[score(p5,'old',1,true,false)]));
await expect(503,sync(g5,'child-5',james.cookie,[score(p5,'first',1,false)]));
const migration=fs.readFileSync(new URL('./study-rewards-migration.sql',import.meta.url),'utf8');sqlite.exec(migration);sqlite.exec(migration);
await expect(503,sync(g5,'child-5',james.cookie,[score(p5,'first',1,false)]));
assert.equal((await expect(200,hub(g5,'rewards?profile=child-5',undefined,james.cookie))).body.rewardPolicy,null);
sqlite.exec(fs.readFileSync(new URL('./study-rewards-scale-migration.sql',import.meta.url),'utf8'));
assert.deepEqual((await expect(200,hub(g5,'rewards?profile=child-5',undefined,james.cookie))).body.rewardPolicy,{firstAttempt:3,correctBonus:2});
sqlite.exec(fs.readFileSync(new URL('./study-rewards-scale-activate.sql',import.meta.url),'utf8'));
assert.equal((await expect(200,hub(g5,'state?profile=child-5',undefined,james.cookie))).body.scores.length,1);
const batch=[score(p5,'old',1,true),score(p5,'first',1,false),score(p5,'wrong',1,true),score(p5,'import',1,true,false)];
await expect(401,sync(g5,'child-5',undefined,batch));
await expect(409,sync(g5,'child-5',friend.cookie,batch));
await expect(422,sync(g5,'child-5',james.cookie,[score(p6,'first',2,true)]));
// Invalid marked records fail the whole transaction, including valid legacy and reward rows.
for(const bad of [score(p5,'first',3,true),score(p5,'first',-1,true),score(p5,'fake',0,true),{...score(p5,'first',1,true),rewardVersion:2},{...score(p5,'first',1,true),rewardVersion:null}]){
 const reject=await expect(422,sync(g5,'child-5',james.cookie,[score(p5,'import',1,true,false),score(p5,'wrong',1,true),bad]));
 assert.equal(reject.body.code,'INVALID_STUDY_REWARD');assert.deepEqual(reject.body.invalidIndices,[2]);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_study_rewards WHERE profile_id=?').get('child-5').n,0);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_scores WHERE profile_id=?').get('child-5').n,1);
}
const duplicate=await expect(422,sync(g5,'child-5',james.cookie,[score(p5,'first',1,true,false),score(p5,'first',1,true)]));assert.deepEqual(duplicate.body.invalidIndices,[0,1]);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_scores WHERE profile_id=?').get('child-5').n,1);
// Same IDs subsequently earn their exact first valid grants; no poisoning from failed attempts.
let r=await expect(200,sync(g5,'child-5',james.cookie,batch));assert.equal(r.body.studyRewardTotal,160);assert.equal(r.body.newGrants,2);assert.deepEqual(r.body.rewardPolicy,{firstAttempt:60,correctBonus:40});
r=await expect(200,sync(g5,'child-5',james.cookie,batch));assert.equal(r.body.studyRewardTotal,160);assert.equal(r.body.newGrants,0);
const stored=sqlite.prepare('SELECT question,correct FROM family_scores WHERE profile_id=?').all('child-5');assert.equal(stored.find(x=>x.question==='first').correct,1);assert.equal(stored.find(x=>x.question==='wrong').correct,0);
await expect(422,sync(g5,'child-5',james.cookie,[score(p5,'wrong',0,true),score(p5,'import',1,true),score(p5,'fake',0,true)]));
await expect(200,sync(g5,'child-5',james.cookie,[score(p5,'wrong',0,true),score(p5,'import',1,true)]));
assert.equal((await expect(200,hub(g5,'rewards?profile=child-5',undefined,james.cookie))).body.total,160);
assert.equal((await expect(200,sync(g6,'child-6',mo.cookie,[score(p6,'first',2,false)]))).body.studyRewardTotal,100);
assert.equal((await expect(200,sync(g5,friend.body.profile.id,friend.cookie,[score(p5,'first',1,true)]))).body.studyRewardTotal,100);
// Asset failures are retryable; no scores or grants written by failed fresh batch.
const assets=env.ASSETS;env.ASSETS={fetch:async()=>new Response('nope',{status:404})};
await expect(503,sync(g5,'child-5',james.cookie,[score(p5,'after',1,true)]));env.ASSETS=assets;
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_scores WHERE profile_id=? AND question=?').get('child-5','after').n,0);
const j=(await expect(200,nile(g5,'login',{name:'Jimmy',credential}))).body.token;
const m=(await expect(200,nile(g6,'login',{name:'Murad',credential}))).body.token;
const fr=(await expect(200,nile(g5,'login',{name:'A Friend',credential}))).body.token;
await expect(401,nile(g5,'rewards?profile=child-5'));
await expect(409,nile(g5,'rewards?profile=child-5',undefined,fr));
await expect(401,nile(g6,'rewards?profile=child-6',undefined,j));
const receipt=(await expect(200,nile(g5,'rewards?profile=child-5',undefined,j))).body.receipt;
assert.equal(receipt.total,160);assert.equal(receipt.profile,'child-5');assert.equal(receipt.grade,5);
assert.equal((await expect(200,nile(g5,'rewards/validate',{profile:'child-5',receipt},j))).body.total,160);
await expect(400,nile(g5,'rewards/validate',{profile:'child-5',receipt:{...receipt,proof:'a'.repeat(64)}},j));
await expect(400,nile(g6,'rewards/validate',{profile:'child-6',receipt},m));
await expect(400,nile(g5,'rewards/validate',{profile:'child-5'},j));
const data=(coins,studyCredits)=>({version:1,core:null,all:{house:{coins,...(studyCredits?{studyCredits}:{})}}});
const save=(profile,baseRevision,mutationId,data)=>({profile,baseRevision,mutationId,data});
await expect(200,nile(g5,'save',save('child-5',0,'old-save-001',data(97)),j));
const first=save('child-5',1,'credit-save-001',data(257,receipt));
const a=(await expect(200,nile(g5,'save',first,j))).body;
assert.deepEqual((await expect(200,nile(g5,'save',first,j))).body,a);
await expect(400,nile(g6,'save',save('child-6',0,'wrong-receipt-1',data(8,receipt)),m));
await expect(400,nile(g5,'save',save('child-5',2,'forged-receipt-1',data(1000,{...receipt,total:999})),j));
await expect(409,nile(g5,'save',save('child-5',2,'stale-receipt-1',data(97)),j));
// Spending doesn't change the cumulative receipt. Retries after further awards still ack original mutation.
const spend=save('child-5',2,'spend-save-001',data(217,receipt));await expect(200,nile(g5,'save',spend,j));
assert.equal((await expect(200,sync(g5,'child-5',james.cookie,[score(p5,'after',1,true)]))).body.studyRewardTotal,260);
assert.equal((await expect(200,nile(g5,'save',spend,j))).body.revision,3);
assert.equal((await expect(200,nile(g5,'rewards/validate',{profile:'child-5',receipt},j))).body.total,160);
const receipt2=(await expect(200,nile(g5,'rewards?profile=child-5',undefined,j))).body.receipt;
await expect(200,nile(g5,'save',save('child-5',3,'credit-save-002',data(317,receipt2)),j));
await expect(409,nile(g5,'save',save('child-5',4,'rollback-marker-1',data(217,receipt)),j));
assert.equal((await expect(200,nile(g5,'save?profile=child-5',undefined,j))).body.data.all.house.coins,317);
await expect(409,nile(g5,'rewards/validate',{profile:'child-5',receipt},j));
assert.equal((await expect(200,nile(g5,'rewards/validate',{profile:'child-5',receipt:receipt2},j))).body.total,260);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_study_rewards WHERE profile_id=?').get('child-5').n,3);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_study_rewards WHERE multiplier=20').get().n,5);
console.log('PASS: migration, old/import/unknown records, exact catalog scoring, wrong effort, retry, separate profiles, unavailable catalog, signed receipt, legacy save preservation, spending, stale/damaged/foreign markers, CAS and retry after new grant.');
