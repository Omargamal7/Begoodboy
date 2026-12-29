import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {G5_WRITING_EXAM,G5_WRITING_TASK,G5_WRITING_RUBRIC} from './exam-writing-gate.mjs';
import {handleFamily} from './backend.mjs';
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',g5='g5a.pages.dev',g6='g6f.pages.dev',credential='a'.repeat(64),version='synthetic-writing-gate',now=Math.floor(Date.now()/1000),otherExam='en-2026-12-30-g6-p1';
const expect=async(n,p)=>{const r=await p;assert.equal(r.status,n,JSON.stringify(r.body));return r.body;};
const owner=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});
for(const grade of [5,6])await expect(200,call(env,parent,'parent/password',{grade,credential},owner.cookie));
const jim=await call(env,g5,'login',{name:'Jimmy',credential}),mur=await call(env,g6,'login',{name:'Murad',credential});
sqlite.exec(fs.readFileSync(new URL('./exam-bonus-migration.sql',import.meta.url),'utf8'));env.FAMILY_EXAM_RELEASE=version;
for(const [grade,exam,observed] of [[5,G5_WRITING_EXAM,G5_WRITING_TASK],[6,otherExam,'parent:ordinary']]){
 sqlite.prepare('INSERT INTO family_exam_manifests(exam,grade,version,expected_study,expected_lesson,expected_game,expected_parent,capture_until,accept_until) VALUES(?,?,?,?,?,?,?,?,?)').run(exam,grade,version,1,1,1,1,now+3600,now+86400);
 for(const [task,kind,choices,answer] of [['study:test:x','study',2,1],['lesson:test:x','lesson',2,1],['game:test:x','game',2,1],[observed,'parent',null,null]])sqlite.prepare('INSERT INTO family_exam_tasks(exam,task,kind,choices,answer) VALUES(?,?,?,?,?)').run(exam,task,kind,choices,answer);
 sqlite.prepare('UPDATE family_exam_manifests SET sealed=1,enabled=1 WHERE exam=?').run(exam);
}
const p5={profile:'child-5',exam:G5_WRITING_EXAM,version},p6={profile:'child-6',exam:otherExam,version},good=Object.fromEntries(G5_WRITING_RUBRIC.map(k=>[k,true]));
const observe=(body)=>call(env,parent,'parent/exam/observe',body,owner.cookie);
const claim5=()=>call(env,g5,'exam/claim',p5,jim.cookie),claim6=()=>call(env,g6,'exam/claim',p6,mur.cookie);
const status5=()=>call(env,g5,'exam/status',p5,jim.cookie);
assert.deepEqual(await expect(200,call(env,g5,'exam/enrollment?profile=child-5',undefined,jim.cookie)),{available:false});
assert.equal((await expect(200,call(env,g6,'exam/enrollment?profile=child-6',undefined,mur.cookie))).available,true);
// Grade 6 remains independently available without special migration.
await expect(200,observe({...p6,task:'parent:ordinary'}));
await expect(503,observe({...p5,task:G5_WRITING_TASK,rubric:good}));
await expect(503,status5());
// Simulate a prior unsafe generic observation plus old enrollment, before the
// special gate. No real production data used. New view must ignore this.
sqlite.prepare('INSERT INTO family_exam_enrollments(profile_id,exam,version,enrolled_at) VALUES(?,?,?,?)').run(p5.profile,p5.exam,version,now);
sqlite.prepare('INSERT INTO family_exam_observed(profile_id,exam,task,recorded_at) VALUES(?,?,?,?)').run(p5.profile,p5.exam,G5_WRITING_TASK,now);
for(const [p,host,cookie] of [[p5,g5,jim.cookie],[p6,g6,mur.cookie]]){
 for(const task of ['study:test:x','lesson:test:x','game:test:x']){
  const kind=task.split(':')[0];
  // Seed exact directly validated synthetic digital answer records, not fake
  // subjective observation. Other API tests cover actual selected-choice.
  sqlite.prepare('INSERT INTO family_exam_attempts(profile_id,exam,task,attempt_id,choice,solved,recorded_at) VALUES(?,?,?,?,?,?,?)').run(p.profile,p.exam,task,p.profile+'-'+kind+'-test',1,1,now);
 }
}
await expect(503,claim5());assert.equal((await expect(200,claim6())).awarded,2000);
const migration=fs.readFileSync(new URL('./exam-writing-gate-migration.sql',import.meta.url),'utf8');sqlite.exec(migration);sqlite.exec(migration);
assert.equal((await expect(200,call(env,g5,'exam/enrollment?profile=child-5',undefined,jim.cookie))).available,true);
assert.equal((await expect(200,status5())).remaining,1);
const parentStatus=await expect(200,call(env,parent,'parent/exam/status',p5,owner.cookie));assert.equal(parentStatus.parentOnly.find(x=>x.task===G5_WRITING_TASK).done,false);
assert.equal((await expect(200,claim5())).remaining,1);
assert.throws(()=>sqlite.prepare('INSERT INTO family_exam_bonuses(profile_id,exam,coins,earned_at) VALUES(?,?,2000,?)').run(p5.profile,p5.exam,now),/writing correction rubric required/);
await expect(400,observe({...p5,task:G5_WRITING_TASK}));
await expect(400,observe({...p5,task:G5_WRITING_TASK,rubric:{...good,tense:false}}));
const omitted={...good};delete omitted.correctionPractice8Stages;await expect(400,observe({...p5,task:G5_WRITING_TASK,rubric:omitted}));
await expect(400,observe({...p5,task:G5_WRITING_TASK,rubric:{...good,notes:'private text not accepted'}}));
await expect(400,observe({...p5,task:G5_WRITING_TASK,rubric:{...good,tense:1}}));
await expect(400,call(env,parent,'parent/exam/attest-history',{...p5,task:G5_WRITING_TASK},owner.cookie));
await expect(404,call(env,g5,'parent/exam/observe',{...p5,task:G5_WRITING_TASK,rubric:good},jim.cookie));
await expect(400,call(env,g5,'exam/answer',{...p5,task:G5_WRITING_TASK,choice:0,attemptId:'child-writing-bypass'},jim.cookie));
await expect(404,call(env,g5,'parent/exam/attest-history',{...p5,task:G5_WRITING_TASK},jim.cookie));
await expect(400,observe({...p6,task:G5_WRITING_TASK,rubric:good}));
assert.throws(()=>sqlite.prepare('INSERT INTO family_exam_writing_attestations(profile_id,exam,task,rubric,recorded_at) VALUES(?,?,?,?,?)').run(p5.profile,p5.exam,G5_WRITING_TASK,JSON.stringify({...good,tense:1}),now),/rubric required/);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_exam_writing_attestations').get().n,0);
assert.equal((await expect(200,claim5())).remaining,1);
await expect(200,observe({...p5,task:G5_WRITING_TASK,rubric:good}));
await expect(200,observe({...p5,task:G5_WRITING_TASK,rubric:good}));
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_exam_writing_attestations').get().n,1);
assert.equal((await expect(200,status5())).remaining,0);
assert.equal((await expect(200,claim5())).awarded,2000);assert.equal((await expect(200,claim5())).awarded,0);
assert.equal((await expect(200,claim6())).awarded,0);
console.log('PASS G5 writing gate: disabled before migration, G6 independent award, prior generic row ignored, missing/false/extra/numeric rubric, child/history/wrong grade/database bypass rejected, exact parent eight observed criteria only, one fixed award and no duplication.');
