import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',credential='d'.repeat(64),version='synthetic-enrollment';
const now=Date.now(),capture=Math.floor(now/1000)+60,accept=capture+120;
const expect=async(n,p)=>{const r=await p;assert.equal(r.status,n,JSON.stringify(r.body));return r.body;};
const owner=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});
for(const grade of [5,6])await expect(200,call(env,parent,'parent/password',{grade,credential},owner.cookie));
const grade5=await call(env,'g5a.pages.dev','login',{name:'Jimmy',credential}),grade6=await call(env,'g6f.pages.dev','login',{name:'Murad',credential}),friend=await call(env,'g5a.pages.dev','register',{name:'Test Friend',credential});
sqlite.exec(fs.readFileSync(new URL('./exam-bonus-migration.sql',import.meta.url),'utf8'));
sqlite.exec(fs.readFileSync(new URL('./exam-writing-gate-migration.sql',import.meta.url),'utf8'));
for(const [g,p] of [[5,2],[6,1]]){
 const exam='en-2026-12-30-g'+g+'-p'+p;
 sqlite.prepare('INSERT INTO family_exam_manifests(exam,grade,version,expected_study,expected_lesson,expected_game,expected_parent,capture_until,accept_until) VALUES(?,?,?,?,?,?,?,?,?)').run(exam,g,version,1,1,1,1,capture,accept);
 for(const [task,kind,choices,answer] of [['study:a:question','study',2,0],['lesson:fixture:use','lesson',2,1],['game:fixture:test:item','game',2,1],['parent:paper','parent',null,null]])sqlite.prepare('INSERT INTO family_exam_tasks(exam,task,kind,choices,answer) VALUES(?,?,?,?,?)').run(exam,task,kind,choices,answer);
 sqlite.prepare('UPDATE family_exam_manifests SET sealed=1 WHERE exam=?').run(exam);
}
const enroll=(grade,id,cookie)=>call(env,grade===5?'g5a.pages.dev':'g6f.pages.dev','exam/enrollment?profile='+encodeURIComponent(id),undefined,cookie);
assert.deepEqual(await expect(200,enroll(5,'child-5',grade5.cookie)),{available:false});
env.FAMILY_EXAM_RELEASE=version;
sqlite.exec('UPDATE family_exam_manifests SET enabled=1');
assert.deepEqual(await expect(200,enroll(5,friend.body.profile.id,friend.cookie)),{available:false});
await expect(409,enroll(5,'child-6',grade5.cookie));await expect(401,enroll(5,'child-5',undefined));
const params={profile:'child-5',exam:'en-2026-12-30-g5-p2',version},body={...params,task:'study:a:question',choice:0,attemptId:'enrollment-1'};
await expect(403,call(env,'g5a.pages.dev','exam/answer',body,grade5.cookie));
const e=await expect(200,enroll(5,'child-5',grade5.cookie));
assert.deepEqual(e,{available:true,profile:'child-5',grade:5,exam:params.exam,version,captureUntil:capture,acceptUntil:accept,captureAllowed:true});
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_exam_enrollments').get().n,1);
async function nile(method,route,b,token){const headers={Origin:'https://nilecity.pages.dev','CF-Connecting-IP':'192.0.2.51'};if(token)headers.Authorization='Bearer '+token;if(b)headers['Content-Type']='application/json';const res=await handleFamily({request:new Request('https://g5a.pages.dev/api/family/nile/'+route,{method,headers,body:b?JSON.stringify(b):undefined}),env});return {status:res.status,body:await res.json()};}
const n=await expect(200,nile('POST','login',{name:'Jimmy',credential}));assert.deepEqual(await expect(200,nile('GET','exam/enrollment?profile=child-5',null,n.token)),e);
const real=Date.now;
try{
 Date.now=()=> (capture+1)*1000;
 assert.deepEqual(await expect(200,enroll(6,'child-6',grade6.cookie)),{available:false});
 await expect(403,call(env,'g6f.pages.dev','exam/answer',{profile:'child-6',exam:'en-2026-12-30-g6-p1',version,task:'study:a:question',choice:0,attemptId:'late-new-1'},grade6.cookie));
 const reauth=await call(env,'g5a.pages.dev','login',{name:'Jimmy',credential});assert.equal(reauth.status,200);
 const grace=await expect(200,enroll(5,'child-5',reauth.cookie));assert.equal(grace.available,true);assert.equal(grace.captureAllowed,false);
 assert.equal((await expect(200,call(env,'g5a.pages.dev','exam/answer',body,reauth.cookie))).solved,true);
 assert.equal((await expect(200,call(env,'g5a.pages.dev','exam/answer',body,reauth.cookie))).solved,true);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts').get().n,1);
 Date.now=()=> (accept+1)*1000;
 assert.deepEqual(await expect(200,enroll(5,'child-5',reauth.cookie)),{available:false});
 await expect(409,call(env,'g5a.pages.dev','exam/answer',{...body,attemptId:'after-grace'},reauth.cookie));
 await expect(409,call(env,'g5a.pages.dev','exam/claim',params,reauth.cookie));
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_exam_bonuses').get().n,0);
}finally{Date.now=real;}
console.log('PASS explicit server enrollment both origins, fixed profile only, disabled/friend/foreign/guest denied, no late enrollment, same-profile reauth grace and replay idempotency, expiry.');
