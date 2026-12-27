import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
import {NILE_ORIGIN,NILE_MAX_BYTES} from './nile.mjs';

const {wrapper,sqlite}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',g5='g5a.pages.dev',g6='g6f.pages.dev';
const study=(...a)=>call(env,...a);
const ip='192.0.2.44';
async function nile(host,route,body,token,{origin=NILE_ORIGIN,method,ipAddress=ip,cookie}={}){
 const headers={'Origin':origin,'CF-Connecting-IP':ipAddress,'Sec-Fetch-Site':'cross-site'};
 if(token)headers.Authorization='Bearer '+token;if(cookie)headers.Cookie=cookie;
 if(body!==undefined)headers['Content-Type']='application/json';
 const response=await handleFamily({request:new Request('https://'+host+'/api/family/nile/'+route,{method:method||(body===undefined?'GET':'POST'),headers,body:body===undefined?undefined:JSON.stringify(body)}),env});
 return {status:response.status,body:response.status===204?null:await response.json(),headers:response.headers};
}
async function expect(status,promise){const r=await promise;assert.equal(r.status,status,JSON.stringify(r.body));return r;}
const derive=async(password,c)=>{
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
 const salt=Uint8Array.from(c.salt.match(/../g),x=>parseInt(x,16));
 return Buffer.from(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:c.iterations,hash:'SHA-256'},key,256)).toString('hex');
};
const studyCred=async(host,name,pw,cookie,grade)=>derive(pw,(await expect(200,study(host,'challenge?'+(grade?'grade='+grade:'name='+encodeURIComponent(name)),undefined,cookie))).body);
const nileCred=async(host,name,pw)=>derive(pw,(await expect(200,nile(host,'challenge?name='+encodeURIComponent(name)))).body);

// Prove additive migration can be applied twice without disturbing old rows or sessions.
sqlite.exec('DROP TABLE family_nile_events; DROP TABLE family_nile_saves; DROP TABLE family_nile_sessions;');
const owner=await expect(200,study(parent,'setup',{credential:await studyCred(parent,'parent','p1'),setup:env.FAMILY_SETUP_SECRET}));
const jcred=await studyCred(parent,'Jimmy','j1',owner.cookie,5),mcred=await studyCred(parent,'Murad','m1',owner.cookie,6);
await expect(200,study(parent,'parent/password',{grade:5,credential:jcred},owner.cookie));
await expect(200,study(parent,'parent/password',{grade:6,credential:mcred},owner.cookie));
const jStudy=await expect(200,study(g5,'login',{name:'Jimmy',credential:jcred}));
const mStudy=await expect(200,study(g6,'login',{name:'Murad',credential:mcred}));
const path='grade-5/english/packs/mid-year-explained.html';
await expect(200,study(g5,'sync',{profile:'child-5',scores:[{path,question:'nf-1',choice:0,correct:true,topic:'Reading'}]},jStudy.cookie));
assert.equal((await expect(200,study(parent,'parent/dashboard',undefined,owner.cookie))).body.children[0].nile.available,false);
await expect(503,nile(g5,'register',{name:'Not Yet',credential:'a'.repeat(64)}));
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM family_profiles WHERE username='not yet'").get().n,0);
const migration=fs.readFileSync(new URL('./nile-migration.sql',import.meta.url),'utf8');sqlite.exec(migration);sqlite.exec(migration);
assert.equal((await expect(200,study(g5,'state?profile=child-5',undefined,jStudy.cookie))).body.scores.length,1);
assert.equal((await expect(200,study(g6,'me',undefined,mStudy.cookie))).body.profile.id,'child-6');

const pre=await expect(204,nile(g5,'save',undefined,null,{method:'OPTIONS'}));
assert.equal(pre.headers.get('Access-Control-Allow-Origin'),NILE_ORIGIN);
assert.match(pre.headers.get('Access-Control-Allow-Headers'),/Authorization/);
assert.equal(pre.headers.get('Access-Control-Allow-Credentials'),null);
const bad=await expect(403,nile(g5,'challenge?name=Jimmy',undefined,null,{origin:'https://omargamal7.github.io'}));
assert.equal(bad.headers.get('Access-Control-Allow-Origin'),null);
await expect(403,nile(parent,'challenge?name=parent'));
await expect(403,nile(g5,'save',undefined,null,{origin:'https://nilecity.pages.dev.evil.example',method:'OPTIONS'}));
assert.equal(await nileCred(g5,'Jimmy','j1'),jcred);
const j=await expect(200,nile(g5,'login',{name:'Jimmy',credential:jcred}));
const mo=await expect(200,nile(g6,'login',{name:'Murad',credential:mcred}));
assert.equal(j.body.profile.id,'child-5');assert.equal(j.headers.get('Set-Cookie'),null);assert.equal(j.headers.get('Access-Control-Allow-Origin'),NILE_ORIGIN);
assert.equal(j.body.token.length,64);assert(j.body.expires>Date.now()/1000);
const jtoken=j.body.token,mtoken=mo.body.token;
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_sessions WHERE digest=?').get(jtoken).n,0);
assert.equal((await expect(200,nile(g5,'me',undefined,jtoken))).body.profile.id,'child-5');
await expect(401,nile(g6,'me',undefined,jtoken));
await expect(401,nile(g5,'me',undefined,null,{cookie:jStudy.cookie}));
await expect(403,nile(g5,'me',undefined,jtoken,{origin:'https://omargamal7.github.io'}));
await expect(401,nile(g5,'me',undefined,jStudy.cookie.split('=')[1]));
await expect(403,study(g5,'login',{name:'Jimmy',credential:jcred},undefined,ip,NILE_ORIGIN));

await expect(400,nile(g5,'register',{name:'Jimmy',credential:'a'.repeat(64)}));
await expect(400,nile(g6,'register',{name:'Gamal',credential:'a'.repeat(64)}));
const frCred=await nileCred(g5,'Guest Friend','f1');
const friend=await expect(200,nile(g5,'register',{name:'Guest Friend',credential:frCred}));
assert.equal(friend.body.profile.role,'friend');
await expect(409,study(g5,'register',{name:'Guest Friend',credential:frCred},undefined,'192.0.2.77'));
const frid=friend.body.profile.id,ftoken=friend.body.token;
assert.deepEqual((await expect(200,nile(g5,'save?profile=child-5',undefined,jtoken))).body,{revision:0,data:null,updatedAt:null});
await expect(409,nile(g5,'save?profile=child-5',undefined,ftoken));
await expect(409,nile(g5,'save',{profile:'child-5',baseRevision:0,mutationId:'friend-0001',data:{version:1,core:null,all:{coins:100}}},ftoken));
const data={version:1,core:{v:2,coins:123},all:{clubhouse:{rooms:[1]},packs:{math:1}}};
const first={profile:'child-5',baseRevision:0,mutationId:'mutation-0001',data};
const one=await expect(200,nile(g5,'save',first,jtoken));assert.equal(one.body.revision,1);
assert.deepEqual((await expect(200,nile(g5,'save',first,jtoken))).body,one.body);
const changed={version:1,core:{v:2,coins:127},all:{clubhouse:{rooms:[1,2]},packs:{math:2}}};
await expect(409,nile(g5,'save',{...first,data:changed},jtoken));
const stale=await expect(409,nile(g5,'save',{...first,mutationId:'mutation-0002',data:changed},jtoken));assert.equal(stale.body.revision,1);
const second={profile:'child-5',baseRevision:1,mutationId:'mutation-0002',data:changed};
const two=await expect(200,nile(g5,'save',second,jtoken));assert.equal(two.body.revision,2);
await expect(409,nile(g5,'save',{...second,mutationId:'mutation-0003'},jtoken));
assert.deepEqual((await expect(200,nile(g5,'save?profile=child-5',undefined,jtoken))).body.data,changed);
assert.equal((await expect(200,nile(g6,'save?profile=child-6',undefined,mtoken))).body.revision,0);
await expect(200,nile(g6,'save',{profile:'child-6',baseRevision:0,mutationId:'mutation-murad',data:{version:1,core:{coins:2},all:{}}},mtoken));
// Actual competing writes from two sessions: SQLite CAS has exactly one winner.
const m2=(await expect(200,nile(g6,'login',{name:'Murad',credential:mcred}))).body.token;
const competing=await Promise.all([nile(g6,'save',{profile:'child-6',baseRevision:1,mutationId:'mutation-race-a',data:{version:1,core:{coins:3},all:{}}},mtoken),nile(g6,'save',{profile:'child-6',baseRevision:1,mutationId:'mutation-race-b',data:{version:1,core:{coins:4},all:{}}},m2)]);
assert.deepEqual(competing.map(x=>x.status).sort(),[200,409]);
assert.equal((await expect(200,nile(g6,'save?profile=child-6',undefined,mtoken))).body.revision,2);
await expect(200,nile(g5,'save',{profile:frid,baseRevision:0,mutationId:'mutation-friend',data:{version:1,core:null,all:{friendOnly:true}}},ftoken));
await expect(400,nile(g5,'save',{...second,data:{version:1,core:[],all:{}}},jtoken));
await expect(400,nile(g5,'save',{...second,data:{version:1,core:null,all:{},unexpected:1}},jtoken));
const huge={version:1,core:null,all:{text:'x'.repeat(NILE_MAX_BYTES)}};
await expect(413,nile(g5,'save',{...second,data:huge},jtoken));
await expect(413,nile(g5,'save',{...second,data:{version:1,core:null,all:{text:'x'.repeat(NILE_MAX_BYTES+20000)}}},jtoken));
assert.equal((await expect(200,nile(g5,'save?profile=child-5',undefined,jtoken))).body.revision,2);
const events=[
 {id:'event-lesson-1',kind:'lesson',action:'completed',code:'MA18',label:'Prime factors',correct:8,total:10},
 {id:'event-game-001',kind:'game',action:'completed',code:'team-doctor',label:'Team Doctor'},
 {id:'event-club-001',kind:'clubhouse',action:'placed',code:'bench',label:'Locker bench'}
];
await expect(409,nile(g5,'events',{profile:'child-5',events},ftoken));
await expect(400,nile(g5,'events',{profile:'child-5',events:Array(21).fill(events[0])},jtoken));
await expect(400,nile(g5,'events',{profile:'child-5',events:[{...events[0],correct:11}]},jtoken));
await expect(400,nile(g5,'events',{profile:'child-5',events:[{...events[0],kind:'other'}]},jtoken));
const ev=await expect(200,nile(g5,'events',{profile:'child-5',events},jtoken));assert.equal(ev.body.tracked,true);
await expect(200,nile(g5,'events',{profile:'child-5',events},jtoken));
await expect(200,nile(g6,'events',{profile:'child-6',events:[{...events[1],label:'Murad game'}]},mtoken));
const friendEv=await expect(200,nile(g5,'events',{profile:frid,events:[{...events[0],label:'Friend score'}]},ftoken));assert.deepEqual(friendEv.body,{ok:true,accepted:0,tracked:false});
const dash=(await expect(200,study(parent,'parent/dashboard',undefined,owner.cookie))).body.children;
assert.equal(dash.length,2);assert.equal(dash[0].score.total,1);
assert.deepEqual(dash[0].nile.today,{lesson:1,game:1,clubhouse:1});assert.equal(dash[0].nile.save.revision,2);assert.equal(dash[0].nile.recent.length,3);
assert.equal(dash[1].nile.today.game,1);assert(!JSON.stringify(dash).includes('friendOnly'));assert(!JSON.stringify(dash).includes('Friend score'));assert(!JSON.stringify(dash).includes('coins'));
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_events WHERE profile_id=?').get(frid).n,0);

// Both frontends share the same account/IP throttle, not parallel guesses.
for(let i=0;i<8;i++){
 const attempt=i%2?study(g5,'login',{name:'Unknown',credential:'a'.repeat(64)},undefined,'192.0.2.98'):nile(g5,'login',{name:'Unknown',credential:'a'.repeat(64)},null,{ipAddress:'192.0.2.98'});
 await expect(401,attempt);
}
await expect(429,nile(g5,'login',{name:'Unknown',credential:'a'.repeat(64)},null,{ipAddress:'192.0.2.98'}));
await expect(200,nile(g5,'logout',{profile:frid},ftoken));await expect(401,nile(g5,'me',undefined,ftoken));
assert.equal((await expect(200,study(g5,'me',undefined,jStudy.cookie))).body.profile.id,'child-5');
const newJ=await studyCred(parent,'Jimmy','j2',owner.cookie,5);
await expect(200,study(parent,'parent/password',{grade:5,credential:newJ},owner.cookie));
await expect(401,nile(g5,'me',undefined,jtoken));await expect(401,study(g5,'state?profile=child-5',undefined,jStudy.cookie));
const renewed=await expect(200,nile(g5,'login',{name:'Jimmy',credential:newJ}));
assert.equal((await expect(200,nile(g5,'save?profile=child-5',undefined,renewed.body.token))).body.revision,2);
const jm=await expect(200,study(g5,'login',{name:'Jimmy',credential:newJ},undefined,'192.0.2.79'));
const newJ3=await studyCred(g5,'Jimmy','j3');
await expect(200,study(g5,'password',{profile:'child-5',current:newJ,credential:newJ3},jm.cookie));
await expect(401,nile(g5,'me',undefined,renewed.body.token));
assert.equal((await expect(200,nile(g6,'me',undefined,mtoken))).body.profile.id,'child-6');
console.log('PASS: additive/idempotent Nile migration, exact-origin CORS, shared two-character credentials/signup/throttles, scoped bearer and grade/profile separation, independent save CAS/idempotency/oversize, family-only deduped activity, logout isolation and both password reset/change revocation; existing Study Hub rows preserved.');
