import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
import {G5_WRITING_RUBRIC} from './exam-writing-gate.mjs';
const fullWritingRubric=Object.fromEntries(G5_WRITING_RUBRIC.map(k=>[k,true]));
import {freezeExamHistory} from './exam-history-freeze.mjs';
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',host='g5a.pages.dev',other='g6f.pages.dev',credential='a'.repeat(64),profile='child-5',exam='en-2026-12-30-g5-p2',version='synthetic-history',cutoff=Math.floor(Date.now()/1000)-5;
const expect=async(n,p)=>{const r=await p;assert.equal(r.status,n,JSON.stringify(r.body));return r.body;};
const admin=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});
for(const grade of [5,6])await expect(200,call(env,parent,'parent/password',{grade,credential},admin.cookie));
const login=await call(env,host,'login',{name:'Jimmy',credential});
const friend=await call(env,host,'register',{name:'Friendname',credential});
const otherLogin=await call(env,other,'login',{name:'Murad',credential});
sqlite.exec(fs.readFileSync(new URL('./exam-bonus-migration.sql',import.meta.url),'utf8'));
sqlite.exec(fs.readFileSync(new URL('./exam-writing-gate-migration.sql',import.meta.url),'utf8'));
env.FAMILY_EXAM_RELEASE=version;
const task=(q)=>'study:grade-5/english/packs/exam.html:'+q,lessonUse='lesson:E501:use',lessonFresh='lesson:E501:fresh',game='game:E501:english-evidence:item',obs='parent:final-paper';
const path='grade-5/english/packs/exam.html';
const defs=[
 [task('verified'),'study',3,1,path,'verified',cutoff-1000,null],
 [task('wrong'),'study',3,1,path,'wrong',cutoff-1000,null],
 [task('unmarked'),'study',3,1,path,'unmarked',cutoff-1000,null],
 [task('too-old'),'study',3,1,path,'too-old',cutoff-100,null],
 [task('future'),'study',3,1,path,'future',cutoff-1000,null],
 [task('new-pack-without-time'),'study',3,1,path,'new-pack-without-time',null,null],
 [lessonUse,'lesson',2,1,null,null,null,'lesson:e501'],
 [lessonFresh,'lesson',2,0,null,null,null,'lesson:e501'],
 [game,'game',3,2,null,null,null,'english-evidence/item'],
 [obs,'parent',null,null,null,null,null,null]
];
sqlite.prepare('INSERT INTO family_exam_manifests(exam,grade,version,expected_study,expected_lesson,expected_game,expected_parent,history_cutoff,capture_until,accept_until) VALUES(?,?,?,?,?,?,?,?,?,?)').run(exam,5,version,6,2,1,1,cutoff,Math.floor(Date.now()/1000)+86400,Math.floor(Date.now()/1000)+4*86400);
for(const d of defs)sqlite.prepare('INSERT INTO family_exam_tasks(exam,task,kind,choices,answer,history_path,history_question,history_since,history_ref) VALUES(?,?,?,?,?,?,?,?,?)').run(exam,...d);
sqlite.exec('UPDATE family_exam_manifests SET sealed=1');
assert.throws(()=>sqlite.exec('UPDATE family_exam_manifests SET enabled=1'),/freeze historical evidence/);
assert.throws(()=>sqlite.exec('UPDATE family_exam_manifests SET history_cutoff=history_cutoff+1000'),/sealed/);
sqlite.exec('DROP TRIGGER family_study_reward_rate_guard');
const reward=sqlite.prepare('INSERT INTO family_study_rewards(profile_id,path,question,choice,coins,multiplier,earned_at) VALUES(?,?,?,?,?,?,?)');
const score=sqlite.prepare('INSERT INTO family_scores(profile_id,path,question,choice,correct,topic,recorded_at) VALUES(?,?,?,?,?,?,?)');
for(const [q,choice,coins,t] of [['verified',1,5,cutoff-10],['wrong',0,3,cutoff-10],['too-old',1,5,cutoff-101],['future',1,5,cutoff+1],['new-pack-without-time',1,5,cutoff-15]]){
 reward.run(profile,path,q,choice,coins,20,t);score.run(profile,path,q,choice,Number(coins===5),'synthetic',t);
}
score.run(profile,path,'unmarked',1,1,'synthetic',cutoff-10);
reward.run(friend.body.profile.id,path,'verified',1,5,20,cutoff-10);
reward.run('child-6',path,'verified',1,5,20,cutoff-10);
const event=sqlite.prepare('INSERT INTO family_nile_events(profile_id,event_id,kind,action,code,label,recorded_at,day) VALUES(?,?,?,?,?,?,?,?)');
event.run(profile,'test-lesson','lesson','completed','lesson:e501','Synthetic',cutoff-10,'2026-12-29');
const date=new Date((cutoff-5)*1000).toISOString().slice(0,10);
sqlite.prepare('INSERT INTO family_nile_saves(profile_id,revision,data,mutation_id,updated_at) VALUES(?,?,?,?,?)').run(profile,1,JSON.stringify({version:1,core:null,all:{house:{q:{'english-evidence/item':{right:date}}}}}),'test-save',cutoff-1);
const db={stmt:(s,...a)=>wrapper.prepare(s).bind(...a),first:(s,...a)=>wrapper.prepare(s).bind(...a).first(),all:async(s,...a)=>(await wrapper.prepare(s).bind(...a).all()).results,batch:x=>wrapper.batch(x)};
const frozen=await freezeExamHistory(db,exam,version,cutoff+5);
assert.deepEqual(frozen,{verified:1,priorStudyCandidates:4,priorLessonCandidates:2,priorGameCandidates:1});
assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM family_exam_history_candidates WHERE profile_id<>?").get(profile).n,0);
await assert.rejects(()=>freezeExamHistory(db,exam,version,cutoff+100),/Invalid/);
assert.throws(()=>sqlite.prepare('INSERT INTO family_exam_history_candidates(profile_id,exam,task,evidence,recorded_at) VALUES(?,?,?,?,?)').run(profile,exam,task('future'),'study-attempt',cutoff-2),/historical candidates frozen/);
sqlite.exec('UPDATE family_exam_manifests SET enabled=1');
const params={profile,exam,version};
assert.equal((await expect(200,call(env,host,'exam/enrollment?profile='+profile,undefined,login.cookie))).available,true);
const status=(cookie=login.cookie)=>call(env,host,'exam/status',params,cookie);
const attest=(t)=>call(env,parent,'parent/exam/attest-history',{...params,task:t},admin.cookie);
const claim=()=>call(env,host,'exam/claim',params,login.cookie);
let st=await expect(200,status());assert.equal(st.remaining,9);assert.equal(st.counts.study.priorVerified,1);assert.deepEqual(st.historical,[]);
const ps=await expect(200,call(env,parent,'parent/exam/status',params,admin.cookie));assert.equal(ps.historical.length,7);assert(!ps.historical.some(r=>r.task===task('future')));
await expect(400,attest(task('verified')));await expect(400,attest(task('future')));
await expect(404,call(env,host,'parent/exam/attest-history',{...params,task:task('wrong')},login.cookie));
await expect(403,call(env,other,'exam/status',{...params,profile:'child-6'},otherLogin.cookie));
for(const row of ps.historical)await expect(200,attest(row.task));
st=await expect(200,status());assert.equal(st.remaining,2);assert.equal(st.counts.study.priorAttested,4);assert.equal(st.counts.lesson.priorAttested,2);assert.equal(st.counts.game.priorAttested,1);
await expect(200,call(env,parent,'parent/exam/observe',{...params,task:obs,rubric:fullWritingRubric},admin.cookie));
assert.equal((await expect(200,claim())).remaining,1);
await expect(200,call(env,host,'exam/answer',{...params,task:task('future'),choice:1,attemptId:'future-solved'},login.cookie));
assert.equal((await expect(200,claim())).awarded,2000);assert.equal((await expect(200,claim())).awarded,0);
assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_study_rewards').get().n,7);
console.log('PASS frozen prior proof: only exact trusted first-credit, parent-only prior attempts/lesson/game, immutable cutoff, future/foreign/friends excluded, no missing-task payout, fixed one reward.');
