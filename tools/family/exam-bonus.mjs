import {G5_WRITING_EXAM,G5_WRITING_TASK,validWritingRubric,writingGateReady} from './exam-writing-gate.mjs';
// Default disabled even for a sealed manifest unless an
// explicit release version is supplied after all receipt readers are deployed.
const examRx=/^en-2026-12-30-g[56]-p[12]$/;
const attemptRx=/^[A-Za-z0-9_-]{8,96}$/;
export const bonusReady=async db=>!!await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_exam_bonuses'");
const keys=(b,allowed)=>Object.keys(b).length===allowed.length&&allowed.every(k=>Object.hasOwn(b,k));
const examFor=grade=>grade===5?'en-2026-12-30-g5-p2':grade===6?'en-2026-12-30-g6-p1':null;
const fixedChild=(p,site)=>!!p&&p.role==='child'&&p.grade===site&&p.id==='child-'+site&&[5,6].includes(site);
export async function examEnrollment({db,env,p,site,profile,error,t}){
 if(p.id!==profile)error(409,'The signed-in profile changed. Refresh before syncing.');
 if(!fixedChild(p,site)||!await bonusReady(db)||typeof env.FAMILY_EXAM_RELEASE!=='string')return {available:false};
 if(site===5&&!await writingGateReady(db))return {available:false};
 const exam=examFor(site),m=await db.first('SELECT version,capture_until,accept_until FROM family_exam_manifests WHERE exam=? AND grade=? AND enabled=1 AND sealed=1 AND (history_cutoff=0 OR history_frozen=1)',exam,site);
 if(!m||m.version!==env.FAMILY_EXAM_RELEASE||t>m.accept_until)return {available:false};
 if(t<=m.capture_until)await db.run('INSERT OR IGNORE INTO family_exam_enrollments(profile_id,exam,version,enrolled_at) VALUES(?,?,?,?)',p.id,exam,m.version,t);
 if(!await db.first('SELECT 1 FROM family_exam_enrollments WHERE profile_id=? AND exam=? AND version=?',p.id,exam,m.version))return {available:false};
 return {available:true,profile:p.id,grade:site,exam,version:m.version,captureUntil:m.capture_until,acceptUntil:m.accept_until,captureAllowed:t<=m.capture_until};
}

export async function examAction({db,env,p,b,action,channel,sessionHash,site,t,error,sign,rate,receipt}){
 if(!await bonusReady(db)||typeof env.FAMILY_EXAM_RELEASE!=='string')error(503,'Exam completion proof is not enabled.');
 const isParent=channel==='parent';
 if(isParent ? p.role!=='parent'||site!==0 : !fixedChild(p,site)||p.id!==b.profile)error(403,'Exam completion is only available to the matching family profile.');
 if(!examRx.test(b.exam||''))error(400,'Unknown exam.');
 const m=await db.first('SELECT * FROM family_exam_manifests WHERE exam=?',b.exam);
 if(!m||m.version!==env.FAMILY_EXAM_RELEASE||b.version!==m.version||m.sealed!==1||m.enabled!==1)error(503,'Exam completion proof is not enabled.');
 if(t>m.accept_until&&action!=='status')error(409,'The exam reward replay window has ended. Your ordinary learning progress is kept.');
 if(!isParent&&action!=='status'&&!await db.first('SELECT 1 FROM family_exam_enrollments WHERE profile_id=? AND exam=? AND version=?',p.id,m.exam,m.version))error(403,'Exam enrollment is not available for this profile.');
 const target=isParent?await db.first("SELECT * FROM family_profiles WHERE id=? AND grade=? AND role='child'",b.profile,m.grade):p;
 if(!fixedChild(target,m.grade))error(403,'This exam belongs to a different grade.');
 const specialWriting=m.exam===G5_WRITING_EXAM;
 if(specialWriting&&!await writingGateReady(db))error(503,'Grade 5 writing verification is not enabled.');
 const completed=specialWriting?'family_exam_completed_writing':'family_exam_completed';
 const sessions=channel==='nile'?'family_nile_sessions':'family_sessions';
 const live='EXISTS(SELECT 1 FROM '+sessions+' WHERE digest=? AND profile_id=? AND site=? AND expires>?)';
 const guard=[sessionHash,p.id,site,t];
 const active='EXISTS(SELECT 1 FROM family_exam_manifests WHERE exam=? AND enabled=1 AND sealed=1 AND version=?)';
 const ag=[m.exam,m.version];
 if(action==='answer'){
   if(isParent||!keys(b,['profile','exam','version','task','attemptId','choice'])||typeof b.task!=='string'||b.task.length>400||!attemptRx.test(b.attemptId||'')||!Number.isInteger(b.choice))error(400,'Invalid exam answer.');
   const q=await db.first('SELECT kind,choices,answer FROM family_exam_tasks WHERE exam=? AND task=?',m.exam,b.task);
   if(!q||!((channel==='study'&&q.kind==='study')||(channel==='nile'&&['lesson','game'].includes(q.kind)))||b.choice<0||b.choice>=q.choices)error(400,'Invalid exam answer.');
   const match=/^(lesson|game):(E[56][0-9]{2}):/.exec(b.task);
   if(match&&((q.kind==='lesson'&&b.task.endsWith(':fresh'))||q.kind==='game')){
     const required=['lesson:'+match[2]+':use',...(q.kind==='game'?['lesson:'+match[2]+':fresh']:[])];
     for(const prereq of required)if(!await db.first('SELECT 1 FROM '+completed+' WHERE profile_id=? AND exam=? AND task=?',p.id,m.exam,prereq))error(409,'Complete the required lesson choices first.','EXAM_PREREQUISITE');
   }
   await rate('exam-answer:'+p.id,180,60);
   const solved=Number(b.choice===q.answer);
   await db.run('INSERT OR IGNORE INTO family_exam_attempts(profile_id,exam,task,attempt_id,choice,solved,recorded_at) SELECT ?,?,?,?,?,?,? WHERE '+live+' AND '+active,p.id,m.exam,b.task,b.attemptId,b.choice,solved,t,...guard,...ag);
   const row=await db.first('SELECT task,choice,solved FROM family_exam_attempts WHERE profile_id=? AND exam=? AND attempt_id=? AND '+live+' AND '+active,p.id,m.exam,b.attemptId,...guard,...ag);
   if(!row)error(409,'Session or exam policy changed. Keep your local answer.');
   if(row.task!==b.task||row.choice!==b.choice)error(409,'Attempt ID conflict.');
   return {ok:true,solved:row.solved===1};
 }
 if(action==='observe'){
   const writing=specialWriting&&b.task===G5_WRITING_TASK;
   if(!isParent||!keys(b,['profile','exam','version','task',...(writing?['rubric']:[])])||typeof b.task!=='string'||b.task.length>400||
    writing&&!validWritingRubric(b.rubric))error(400,writing?'Confirm every observed writing correction criterion.':'Invalid observation.');
   const q=await db.first("SELECT task FROM family_exam_tasks WHERE exam=? AND task=? AND kind='parent'",m.exam,b.task);
   if(!q)error(400,'Only unobservable tasks can be confirmed by a parent.');
   await rate('exam-observe:'+p.id,60,60);
   const observe=db.stmt('INSERT OR IGNORE INTO family_exam_observed(profile_id,exam,task,recorded_at) SELECT ?,?,?,? WHERE '+live+' AND '+active,target.id,m.exam,b.task,t,...guard,...ag);
   if(writing){
     // The two rows are one D1 transaction: never mark the generic task first.
     await db.batch([db.stmt('INSERT OR IGNORE INTO family_exam_writing_attestations(profile_id,exam,task,rubric,recorded_at) SELECT ?,?,?,?,? WHERE '+live+' AND '+active,target.id,m.exam,b.task,JSON.stringify(b.rubric),t,...guard,...ag),observe]);
     if(!await db.first('SELECT 1 FROM family_exam_writing_attestations WHERE profile_id=? AND exam=? AND task=? AND '+live+' AND '+active,target.id,m.exam,b.task,...guard,...ag))error(409,'Writing attestation not recorded.');
   }else await db.batch([observe]);
   if(!await db.first('SELECT 1 FROM family_exam_observed WHERE profile_id=? AND exam=? AND task=? AND '+live+' AND '+active,target.id,m.exam,b.task,...guard,...ag))error(409,'Session or exam policy changed.');
   return {ok:true};
 }
 if(action==='attest-history'){
   if(!isParent||!keys(b,['profile','exam','version','task'])||typeof b.task!=='string'||b.task.length>400)error(400,'Invalid historical attestation.');
   const q=await db.first("SELECT evidence FROM family_exam_history_candidates WHERE profile_id=? AND exam=? AND task=? AND evidence<>'study-verified'",target.id,m.exam,b.task);
   if(!q||m.history_frozen!==1)error(400,'This task has no eligible frozen historical record.');
   await rate('exam-history:'+p.id,60,60);
   await db.run('INSERT OR IGNORE INTO family_exam_history_attestations(profile_id,exam,task,recorded_at) SELECT ?,?,?,? WHERE '+live+' AND '+active,target.id,m.exam,b.task,t,...guard,...ag);
   if(!await db.first('SELECT 1 FROM family_exam_history_attestations WHERE profile_id=? AND exam=? AND task=? AND '+live+' AND '+active,target.id,m.exam,b.task,...guard,...ag))error(409,'Session or exam policy changed.');
   return {ok:true};
 }
 if(action==='status'){
   if(!keys(b,['exam','version','profile']))error(400,'Invalid status request.');
   const rows=await db.all("SELECT q.kind,q.task,q.label,EXISTS(SELECT 1 FROM "+completed+" c WHERE c.exam=q.exam AND c.task=q.task AND c.profile_id=?) AS done, (SELECT proof FROM "+completed+" c WHERE c.exam=q.exam AND c.task=q.task AND c.profile_id=? ORDER BY CASE c.proof WHEN 'new-verified' THEN 0 WHEN 'prior-verified' THEN 1 WHEN 'prior-attested' THEN 2 ELSE 3 END LIMIT 1) AS proof FROM family_exam_tasks q WHERE q.exam=? AND "+live+" AND "+active,target.id,target.id,m.exam,...guard,...ag);
   if(!rows.length)error(409,'Session or exam policy changed.');
   const counts={};
   for(const row of rows){counts[row.kind]??={done:0,total:0,priorVerified:0,priorAttested:0};counts[row.kind].total++;counts[row.kind].done+=row.done;counts[row.kind].priorVerified+=Number(row.proof==='prior-verified');counts[row.kind].priorAttested+=Number(row.proof==='prior-attested');}
   const awarded=!!await db.first('SELECT 1 FROM family_exam_bonuses WHERE profile_id=? AND exam=?',target.id,m.exam);
   const historical=isParent?await db.all("SELECT c.task,c.evidence,c.recorded_at,q.label FROM family_exam_history_candidates c JOIN family_exam_tasks q ON q.exam=c.exam AND q.task=c.task WHERE c.profile_id=? AND c.exam=? AND c.evidence<>'study-verified' AND NOT EXISTS(SELECT 1 FROM "+completed+" p WHERE p.profile_id=c.profile_id AND p.exam=c.exam AND p.task=c.task) ORDER BY c.task",target.id,m.exam):[];
   // Parent presentation only. A route counts complete only when every required
   // marked task for that route is complete; never count starts/events as lessons.
   const routeCompletion={};
   if(isParent){
    for(const kind of ['lesson','game']){
     const groups=new Map();
     for(const r of rows.filter(x=>x.kind===kind)){const id=r.task.split(':')[1],g=groups.get(id)||{total:0,done:0};g.total++;g.done+=r.done;groups.set(id,g);}
     routeCompletion[kind]={total:groups.size,done:[...groups.values()].filter(g=>g.total&&g.done===g.total).length};
    }
   }
   return {counts,remaining:rows.filter(r=>!r.done).length,awarded,parentOnly:isParent?rows.filter(r=>r.kind==='parent').map(r=>({task:r.task,label:r.label,done:!!r.done})):[],historical,historyCutoff:m.history_cutoff||null,...(isParent?{routeCompletion}:{})};
 }
 if(action==='claim'){
   if(isParent||!keys(b,['exam','version','profile']))error(400,'Invalid claim.');
   await rate('exam-claim:'+p.id,30,60);
   const missing=await db.first("SELECT COUNT(*) AS n FROM family_exam_tasks q WHERE q.exam=? AND NOT EXISTS(SELECT 1 FROM "+completed+" c WHERE c.exam=q.exam AND c.task=q.task AND c.profile_id=?)",m.exam,p.id);
   if(missing.n)return {ok:false,remaining:missing.n,awarded:0};
   // Trigger checks the full current evidence in the same SQLite write.
   const ins=await db.run('INSERT OR IGNORE INTO family_exam_bonuses(profile_id,exam,coins,earned_at) SELECT ?,?,2000,? WHERE '+live+' AND '+active,p.id,m.exam,t,...guard,...ag);
   if(!await db.first('SELECT 1 FROM family_exam_bonuses WHERE profile_id=? AND exam=? AND '+live,p.id,m.exam,...guard))error(409,'Session or exam policy changed.');
   return {ok:true,remaining:0,awarded:2000*ins.meta.changes,receipt:await receipt(db,p,sign)};
 }
 error(404,'Not found.');
}
