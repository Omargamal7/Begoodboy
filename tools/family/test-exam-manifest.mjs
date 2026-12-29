// Exact authored baseline identifiers, synthetic users; missing new packs
// deliberately NOT used as real policy. Exercise all baseline tasks through
// API to validate the prototype with real manifest cardinality.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
import {G5_WRITING_RUBRIC} from './exam-writing-gate.mjs';
const fullWritingRubric=Object.fromEntries(G5_WRITING_RUBRIC.map(k=>[k,true]));
import {examManifestVersion} from './exam-manifest-source.mjs';
const draft=JSON.parse(fs.readFileSync(new URL('./exam-manifest.json',import.meta.url)));
assert.equal(draft.status,'REVIEWED_CANDIDATE_DEFAULT_DISABLED');
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),credential='f'.repeat(64),parent='begoodboy.pages.dev',version=examManifestVersion(draft);
sqlite.exec(fs.readFileSync(new URL('./exam-bonus-migration.sql',import.meta.url),'utf8'));
sqlite.exec(fs.readFileSync(new URL('./exam-writing-gate-migration.sql',import.meta.url),'utf8'));
const expect=async(n,p)=>{const r=await p;assert.equal(r.status,n,JSON.stringify(r.body));return r.body;};
const a=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});assert.equal(a.status,200);
env.FAMILY_EXAM_RELEASE=version;
let idx=0;
const realNow=Date.now;let delta=0;Date.now=()=>realNow()+delta;
try{
for(const grade of [5,6]){
 const {exam,tasks,counts}=draft.grades[grade],profile='child-'+grade,host=grade===5?'g5a.pages.dev':'g6f.pages.dev',name=grade===5?'Jimmy':'Murad';
 assert.equal(tasks.length,counts.study+counts.lesson+counts.game+counts.parent);
 sqlite.prepare('INSERT INTO family_exam_manifests(exam,grade,version,expected_study,expected_lesson,expected_game,expected_parent,capture_until,accept_until) VALUES(?,?,?,?,?,?,?,?,?)').run(exam,grade,version,counts.study,counts.lesson,counts.game,counts.parent,Math.floor(Date.now()/1000)+86400,Math.floor(Date.now()/1000)+4*86400);
 for(const t of tasks)sqlite.prepare('INSERT INTO family_exam_tasks(exam,task,kind,choices,answer) VALUES(?,?,?,?,?)').run(exam,t.task,t.kind,t.choices,t.answer);
 sqlite.prepare('UPDATE family_exam_manifests SET sealed=1,enabled=1 WHERE exam=?').run(exam);
 await expect(200,call(env,parent,'parent/password',{grade,credential},a.cookie));
 const login=await call(env,host,'login',{name,credential});assert.equal(login.status,200);
 assert.equal((await expect(200,call(env,host,'exam/enrollment?profile='+profile,undefined,login.cookie))).available,true);
 async function nile(route,b,token){
  const headers={Origin:'https://nilecity.pages.dev','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.50'};
  if(token)headers.Authorization='Bearer '+token;
  const r=await handleFamily({request:new Request('https://'+host+'/api/family/nile/'+route,{method:'POST',headers,body:JSON.stringify(b)}),env});return {status:r.status,body:await r.json()};
 }
 const token=(await expect(200,nile('login',{name,credential}))).token;
 const claim=()=>call(env,host,'exam/claim',{exam,version,profile},login.cookie);
 async function proof(t){
  idx++;if(idx%50===0)delta+=61000;
  if(t.kind==='parent')return expect(200,call(env,parent,'parent/exam/observe',{exam,version,profile,task:t.task,...(grade===5&&t.task==='parent:final-paper'?{rubric:fullWritingRubric}:{})},a.cookie));
  const b={exam,version,profile,task:t.task,choice:t.answer,attemptId:'baseline-'+String(idx).padStart(5,'0')};
  const r=await expect(200,t.kind==='study'?call(env,host,'exam/answer',b,login.cookie):nile('exam/answer',b,token));assert.equal(r.solved,true);
 }
 assert.equal((await expect(200,claim())).remaining,tasks.length);
 const pending=tasks.find(t=>t.kind==='game');
 for(const t of tasks.filter(t=>t!==pending))await proof(t);
 assert.equal((await expect(200,claim())).remaining,1);
 await proof(pending);
 assert.equal((await expect(200,claim())).awarded,2000);
 assert.equal((await expect(200,claim())).awarded,0);
 console.log('PASS baseline synthetic grade',grade,counts,'all exact scoped proof, missing final one rejects, fixed one grant');
}
assert.equal(sqlite.prepare('SELECT SUM(coins) total FROM family_exam_bonuses').get().total,4000);
}finally{Date.now=realNow;}
