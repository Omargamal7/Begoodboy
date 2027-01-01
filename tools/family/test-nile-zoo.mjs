import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHmac} from 'node:crypto';
import {zooOutcome} from './nile-zoo.mjs';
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



const zoo=(h,t,p,action,b)=>nile(h,'zoo/'+action+(b?'':'?profile='+p),b?{profile:p,...b}:undefined,t);
const status=(h,t,p)=>expect(200,zoo(h,t,p,'status'));
const begin=(h,t,p,day,run)=>zoo(h,t,p,'start',{day,run});
const open=(h,t,p,s,door,baseRevision)=>zoo(h,t,p,'open',{day:s.day,run:s.run,version:s.version,door,baseRevision});
const collect=(h,t,p,s,baseRevision)=>zoo(h,t,p,'collect',{day:s.day,run:s.run,version:s.version,baseRevision});
const sign=async s=>createHmac('sha256',env.FAMILY_AUTH_PEPPER).update(s).digest('hex');
const revealed=(s,p)=>{assert(!Object.hasOwn(s,'seed'));assert(!Object.hasOwn(s,'board'));assert(s.history.every(v=>Object.keys(v).every(k=>['door','kind','coins','item'].includes(k))));assert(s.history.length<=10);return sqlite.prepare('SELECT seed FROM family_nile_zoo_runs WHERE profile_id=? AND day=? AND run=?').get(p,s.day,s.run).seed};
async function doorFor(s,p,want){const seed=revealed(s,p);for(let i=0;i<5;i++){const o=await zooOutcome(sign,seed,s.level+1,i);if(want(o))return i}throw Error('No such door')}
const initial=envelope(650,{put:{'garden:0,0,0':'grass'},own:{grass:4}});
await expect(200,save(g5,j,'child-5',0,'zoo-old-save',initial));
assert.equal((await status(g5,j,'child-5')).available,false);
await expect(409,save(g5,j,'child-5',1,'zoo-forged-mark',envelope(650,{zooRewardTotal:100})),'ZOO_REWARD_CONFLICT');
const migration=fs.readFileSync(new URL('./nile-zoo-migration.sql',import.meta.url),'utf8');sqlite.exec(migration);sqlite.exec(migration);
assert.deepEqual((await get(g5,j,'child-5')).data,initial);
const p5='child-5',p6='child-6';let s=await status(g5,j,p5),day=s.day;
assert.equal(s.state,'ready');assert.equal(s.runsUsed,0);assert.equal(s.history.length,0);
await expect(400,begin(g5,j,p5,day,3));await expect(409,begin(g5,j,p5,day,2),'ZOO_ROUND_CHANGED');await expect(409,begin(g5,j,p5,'2000-01-01',1),'ZOO_DAY_CHANGED');
await expect(401,begin(g5,null,p5,day,1));await expect(401,begin(g5,m,p5,day,1)); // wrong grade token
const starts=await Promise.all([begin(g5,j,p5,day,1),begin(g5,j,p5,day,1)]);assert(starts.every(x=>x.status===200));s=starts[0].body;assert.equal(s.runsUsed,1);assert.equal(s.level,0);
assert.equal((await expect(200,begin(g5,j,p5,day,1))).run,1);
await expect(409,begin(g5,j,p5,day,2),'ZOO_ROUND_CHANGED');
const safe=await doorFor(s,p5,o=>o.kind!=='keeper');
const first=await expect(200,open(g5,j,p5,s,safe,1));assert.equal(first.level,1);assert.equal(first.history.length,1);
assert.deepEqual((await expect(200,open(g5,j,p5,s,safe,1))).history,first.history);
await expect(409,open(g5,j,p5,s,(safe+1)%5,1),'ZOO_ROUND_CHANGED');
const keeper=await doorFor(first,p5,o=>o.kind==='keeper');
const ended=await expect(200,open(g5,j,p5,first,keeper,1));assert.equal(ended.state,'keeper');assert.equal(ended.pending,0);assert.deepEqual(ended.pendingItems,[]);assert.deepEqual((await get(g5,j,p5)).data,initial);
await expect(409,collect(g5,j,p5,ended,1),'ZOO_ROUND_CHANGED');
s=await expect(200,begin(g5,j,p5,day,2));assert.equal(s.runsUsed,2);
let beforeGrand,rev=1;
for(let level=1;level<=10;level++){
 const d=await doorFor(s,p5,o=>o.kind!=='keeper');
 if([3,6,9,10].includes(level)){
   if(level===10)beforeGrand=s;
   const delta=level===10?s.pending+1000:s.pending+((await zooOutcome(sign,revealed(s,p5),level,d)).coins??0);
   await expect(409,open(g5,j,p5,s,d,99),'ZOO_SAVE_CONFLICT');assert.deepEqual((await status(g5,j,p5)).history,s.history);
   const results=await Promise.all([open(g5,j,p5,s,d,rev),open(g5,j,p5,s,d,rev)]);assert(results.every(x=>x.status===200),results);assert.equal(results.reduce((n,x)=>n+x.body.credited,0),delta);rev++;
   const prior=s;s=results[0].body;assert.equal(s.awarded,prior.awarded+delta);assert.equal(s.pending,0);assert.deepEqual(s.pendingItems,[]);assert.equal(s.data.all.house.coins,650+s.awarded);
   assert.equal(s.checkpoint,Math.floor(Math.min(level,9)/3)*3);
   assert.equal((await expect(200,open(g5,j,p5,prior,d,rev-1))).credited,0);
 }else{const last=s;s=await expect(200,open(g5,j,p5,s,d,rev));assert.equal(s.level,level);assert.equal((await get(g5,j,p5)).data.all.house.coins,650+last.awarded);assert.deepEqual((await status(g5,j,p5)).history,s.history)}
}
assert.equal(s.state,'grand');assert.equal(s.level,10);assert.equal(s.awarded,beforeGrand.awarded+beforeGrand.pending+1000);assert(s.gallery.includes('golden-star'));assert(s.awarded<=1900);assert.equal(s.data.all.house.coins,650+s.awarded);assert.equal(s.total,s.awarded);assert.deepEqual(s.data.all.house.put,initial.all.house.put);
let paid=await get(g5,j,p5);assert.equal(paid.revision,5);assert.equal(paid.data.all.house.zooRewardTotal,s.awarded);
const claims=await Promise.all([collect(g5,j,p5,s,rev),collect(g5,j,p5,s,rev)]);assert(claims.every(x=>x.status===200&&x.body.credited===0));assert.deepEqual(await get(g5,j,p5),paid);
await expect(400,begin(g5,j,p5,day,3));
await expect(409,save(g5,j,p5,rev,'restore-pre-zoo',initial),'ZOO_REWARD_CONFLICT');
await expect(400,save(g5,j,p5,rev,'zooReward_'+day+'_2_10',paid.data));
const newer=structuredClone(paid.data);newer.all.house.coins-=50;await expect(200,save(g5,j,p5,rev,'ordinary-spend',newer));
assert.equal((await get(g5,j,p5)).data.all.house.zooRewardTotal,s.awarded);
// Other grade has independent two runs, signed study receipt and early collect.
sqlite.prepare('INSERT INTO family_study_rewards(profile_id,path,question,choice,coins,multiplier,earned_at) VALUES(?,?,?,?,?,?,?)').run(p6,'grade-6/english/packs/mid-year-explained.html','zoo-review-reward',0,5,1,now);
const receipt=(await expect(200,nile(g6,'rewards?profile='+p6,undefined,m))).receipt;const ledger=sqlite.prepare('SELECT * FROM family_study_rewards').all();
await expect(200,save(g6,m,p6,0,'other-grade-initial',envelope(997,{studyCredits:receipt})));
let mState=await status(g6,m,p6);assert.equal(mState.runsUsed,0);assert.deepEqual(mState.gallery,[]);
mState=await expect(200,begin(g6,m,p6,mState.day,1));
const mSeed=revealed(mState,p6),doors=await Promise.all([0,1,2,3,4].map(d=>zooOutcome(sign,mSeed,1,d)));assert.equal(doors.filter(x=>x.kind==='keeper').length,1);
const d=doors.find(x=>x.kind!=='keeper').door;
mState=await expect(200,open(g6,m,p6,mState,d,1));
const results=await Promise.all([collect(g6,m,p6,mState,1),collect(g6,m,p6,mState,1)]);assert(results.every(x=>x.status===200));assert.equal(results.reduce((n,x)=>n+x.body.credited,0),mState.pending);
const mPaid=await get(g6,m,p6);assert.equal(mPaid.data.all.house.coins,997+mState.pending);assert.deepEqual(mPaid.data.all.house.studyCredits,receipt);assert.deepEqual(sqlite.prepare('SELECT * FROM family_study_rewards').all(),ledger);
assert.equal((await status(g5,f,fid)).runsUsed,0);
sqlite.exec('DROP TRIGGER family_nile_zoo_claim_credit');
assert.equal((await status(g5,j,p5)).available,false);
await expect(503,nile(g5,'save?profile='+p5,undefined,j),'ZOO_UNAVAILABLE');
sqlite.exec(migration);assert.deepEqual((await get(g6,m,p6)).data,mPaid.data);
assert.throws(()=>sqlite.prepare('DELETE FROM family_nile_zoo_runs WHERE profile_id=?').run(p5));
console.log('PASS two free Cairo runs, hidden deterministic server outcomes, keeper forfeits pending only, level10 atomic grand credit and collect replay, no third run, profile/grade isolation, old marker restore refusal, signed receipt, partial schema recovery');
// Two simultaneous different safe doors must clear only ONE level.
let fState=await status(g5,f,fid);await expect(200,save(g5,f,fid,0,'zoo-friend-save',envelope(42)));
fState=await expect(200,begin(g5,f,fid,fState.day,1));
const fsd=revealed(fState,fid),safeDoors=(await Promise.all([0,1,2,3,4].map(d=>zooOutcome(sign,fsd,1,d)))).filter(o=>o.kind!=='keeper');
const races=await Promise.all([open(g5,f,fid,fState,safeDoors[0].door,1),open(g5,f,fid,fState,safeDoors[1].door,1)]);
assert.deepEqual(races.map(x=>x.status).sort(),[200,409]);fState=await status(g5,f,fid);assert.equal(fState.level,1);assert.equal(fState.history.length,1);assert.equal((await get(g5,f,fid)).data.all.house.coins,42);
// Force a collectible-only first level on an independent synthetic profile.
// Search a local seed using secret test key; real clients never have this.
let off=await status(g6,of,ofid);await expect(200,save(g6,of,ofid,0,'zoo-other-friend-save',envelope(21)));
let seed,chosen;for(let i=0;i<100;i++){seed=i.toString(16).padStart(64,'0');chosen=await zooOutcome(sign,seed,1,0);if(chosen.kind==='collectible')break}
sqlite.prepare('INSERT INTO family_nile_zoo_runs(profile_id,day,run,seed) VALUES(?,?,1,?)').run(ofid,off.day,seed);
off=await status(g6,of,ofid);off=await expect(200,open(g6,of,ofid,off,0,1));assert.equal(off.pending,0);const badge=off.pendingItems[0];off=await expect(200,collect(g6,of,ofid,off,1));assert(off.gallery.includes(badge));assert.equal(off.credited,0);assert.equal(off.data.all.house.coins,21);
sqlite.prepare('INSERT INTO family_nile_zoo_runs(profile_id,day,run,seed) VALUES(?,?,2,?)').run(ofid,off.day,seed);
off=await status(g6,of,ofid);off=await expect(200,open(g6,of,ofid,off,0,2));off=await expect(200,collect(g6,of,ofid,off,2));assert.deepEqual(off.gallery,[badge]);assert.equal(off.credited,0);assert.equal(off.data.all.house.coins,21);
// Server Cairo rollover resets only run quota (not earned coins/gallery).
const realNow=Date.now,prevDay=day,rolloverSave=await get(g5,j,p5);try{
 Date.now=()=>realNow()+86400000;
 const tomorrow=await status(g5,j,p5);assert.notEqual(tomorrow.day,prevDay);assert.equal(tomorrow.runsUsed,0);assert(tomorrow.gallery.includes('golden-star'));
 await expect(409,begin(g5,j,p5,prevDay,1),'ZOO_DAY_CHANGED');
 const next=await expect(200,begin(g5,j,p5,tomorrow.day,1));assert.equal(next.runsUsed,1);assert.deepEqual(await get(g5,j,p5),rolloverSave);
}finally{Date.now=realNow}
console.log('PASS parallel different-door CAS, collectible-only award and duplicate nonmonetary, authoritative Cairo rollover preserves gallery');

// Checkpoint then risk one more gift, meet keeper: only post-checkpoint
// uncollected gifts disappear. Next run collect both prior safe and new loot.
const cpProfile=await expect(200,nile(g5,'register',{name:'Synthetic Zoo Checkpoint',credential})),cp=cpProfile.profile.id,ct=cpProfile.token;
await expect(200,save(g5,ct,cp,0,'cp-initial',envelope(500)));
let cpS=await status(g5,ct,cp);cpS=await expect(200,begin(g5,ct,cp,cpS.day,1));let cpRev=1;
for(let i=1;i<=4;i++){
 const d=await doorFor(cpS,cp,o=>o.kind!=='keeper');cpS=await expect(200,open(g5,ct,cp,cpS,d,cpRev));if(i===3)cpRev++;
}
const safeCoins=cpS.awarded,safeItems=cpS.awardedItems.slice(),risked=cpS.pending;
const kd=await doorFor(cpS,cp,o=>o.kind==='keeper');
cpS=await expect(200,open(g5,ct,cp,cpS,kd,cpRev));assert.equal(cpS.state,'keeper');assert.equal(cpS.pending,0);assert.equal(cpS.awarded,safeCoins);assert.deepEqual(cpS.awardedItems,safeItems);assert.equal((await get(g5,ct,cp)).data.all.house.coins,500+safeCoins);
cpS=await expect(200,begin(g5,ct,cp,cpS.day,2));
for(let i=1;i<=4;i++){const d=await doorFor(cpS,cp,o=>o.kind!=='keeper');cpS=await expect(200,open(g5,ct,cp,cpS,d,cpRev));if(i===3)cpRev++;}
const secured=cpS.awarded,newRisk=cpS.pending,oldTotal=cpS.total;
const both=await Promise.all([collect(g5,ct,cp,cpS,cpRev),collect(g5,ct,cp,cpS,cpRev)]);assert(both.every(x=>x.status===200));assert.equal(both.reduce((n,x)=>n+x.body.credited,0),newRisk);
cpS=both[0].body;assert.equal(cpS.awarded,secured+newRisk);assert.equal(cpS.total,oldTotal+newRisk);assert.equal(cpS.data.all.house.coins,500+safeCoins+secured+newRisk);
console.log('PASS all 3/6/9 checkpoints automatic atomic credits, no loss of secured coins and badges on keeper, collect only new risk after checkpoint, grand adds 1000, concurrent/replay idempotent');
