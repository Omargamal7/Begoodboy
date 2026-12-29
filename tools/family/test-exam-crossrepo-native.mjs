import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {handleFamily} from './backend.mjs';
import {G5_WRITING_RUBRIC} from './exam-writing-gate.mjs';
const fullWritingRubric=Object.fromEntries(G5_WRITING_RUBRIC.map(k=>[k,true]));
import {examManifestVersion} from './exam-manifest-source.mjs';
import {testDb,testEnv,call} from './test-api.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),draft=JSON.parse(fs.readFileSync(new URL('./exam-manifest.json',import.meta.url))),version=examManifestVersion(draft);
const {wrapper,sqlite}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',credential='e'.repeat(64),origin='https://nilecity.pages.dev',grade=Number(process.argv[2]||5);
const {exam,tasks,counts}=draft.grades[grade],profile='child-'+grade,name=grade===5?'Jimmy':'Murad',host=grade===5?'g5a.pages.dev':'g6f.pages.dev',hubOrigin='https://'+host,url=origin+'/'+(grade===5?'':'g6t1/'),lessonId='E'+(grade*100+1);
const taskMap=new Map(tasks.map(t=>[t.task,t]));
const fixture=process.env.HUB_GRADE_TEST_SITE,nileFile=process.env.NILE_GRADE_TEST_HTML;assert(fixture&&nileFile,'Set exact isolated grade artifacts.');
sqlite.exec(fs.readFileSync(new URL('./exam-bonus-migration.sql',import.meta.url),'utf8'));
sqlite.exec(fs.readFileSync(new URL('./exam-writing-gate-migration.sql',import.meta.url),'utf8'));env.FAMILY_EXAM_RELEASE=version;
env.ASSETS={fetch:async u=>new Response(fs.readFileSync(path.join(fixture,u.pathname.slice(1))))};
const expect=async(n,p)=>{const r=await p;assert.equal(r.status,n,JSON.stringify(r.body));return r.body;};
const owner=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});assert.equal(owner.status,200);
await expect(200,call(env,parent,'parent/password',{grade,credential},owner.cookie));
const login=await call(env,host,'login',{name,credential});assert.equal(login.status,200);
async function nile(route,b,token){const headers={Origin:origin,'CF-Connecting-IP':'192.0.2.31'};if(token)headers.Authorization='Bearer '+token;if(b!==undefined)headers['Content-Type']='application/json';const r=await handleFamily({request:new Request(hubOrigin+'/api/family/nile/'+route,{method:b===undefined?'GET':'POST',headers,body:b===undefined?undefined:JSON.stringify(b)}),env});return {status:r.status,body:await r.json()};}
const session=await expect(200,nile('login',{name,credential}));const token=session.token;
sqlite.prepare('INSERT INTO family_exam_manifests(exam,grade,version,expected_study,expected_lesson,expected_game,expected_parent,capture_until,accept_until) VALUES(?,?,?,?,?,?,?,?,?)').run(exam,grade,version,counts.study,counts.lesson,counts.game,counts.parent,Math.floor(Date.now()/1000)+86400,Math.floor(Date.now()/1000)+4*86400);
for(const t of tasks)sqlite.prepare('INSERT INTO family_exam_tasks(exam,task,kind,choices,answer) VALUES(?,?,?,?,?)').run(exam,t.task,t.kind,t.choices,t.answer);
sqlite.prepare('UPDATE family_exam_manifests SET sealed=1,enabled=1 WHERE exam=?').run(exam);
const {chromium}=createRequire(import.meta.url)('playwright'),browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-features=IsolateSandboxedIframes']});
let lost=true,requests=[],errors=[];
const prefix='nileExamProof.v1.g'+grade+'.'+profile+'.',key='nileAccount.v1.session'+(grade===6?'.g6':''),sessionSlot={token,expires:session.expires,profile:session.profile};
const proofRows=()=>sqlite.prepare('SELECT task,choice,solved,attempt_id FROM family_exam_attempts WHERE profile_id=? AND exam=?').all(profile,exam);
const qrows=p=>p.evaluate(prefix=>Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(localStorage[k]).body),prefix);
const wait=async(fn,label='condition')=>{for(let i=0;i<240;i++){if(await fn())return;await new Promise(r=>setTimeout(r,100));}throw Error('Timed out '+label)};
const tapHandle=async(p,expr)=>{const h=await p.evaluateHandle(expr),e=h.asElement();assert(e,expr);await e.tap({timeout:5000});await h.dispose();};
const realNow=Date.now;let delta=0;Date.now=()=>realNow()+delta;
async function context(){
 const ctx=await browser.newContext({viewport:{width:360,height:640},hasTouch:true,reducedMotion:'reduce',timezoneId:'Africa/Cairo'});
 await ctx.route('**/*',async r=>{const req=r.request(),u=new URL(req.url());
  if([host,parent].includes(u.hostname)&&u.pathname.startsWith('/api/family/')){
   const headers=await req.allHeaders();headers['CF-Connecting-IP']='192.0.2.31';
   const res=await handleFamily({request:new Request(req.url(),{method:req.method(),headers,body:req.postData()||undefined}),env});
   if(u.pathname.endsWith('/nile/exam/enrollment')&&req.method()==='GET'&&res.status===200){const e=await res.clone().json();if(e.available)requests.push({enrollment:true});}
   if(u.pathname.endsWith('/nile/exam/answer')&&req.method()==='POST'){
    const b=req.postDataJSON();requests.push({b,status:res.status});
    if(lost&&res.status===200){lost=false;return r.abort();}
   }
   return r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:res.status===204?'':await res.text()});
  }
  if(u.hostname==='nilecity.pages.dev'&&req.isNavigationRequest())return r.fulfill({path:nileFile,contentType:'text/html'});
  if(u.hostname!==host)return r.abort();
  let f=path.join(fixture,decodeURIComponent(u.pathname.slice(1))||'index.html');if(!fs.existsSync(f)&&!path.extname(f))f+='.html';
  return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:'Not found'});
 });
 return ctx;
}
try{
 // Grade-matching real Study Hub new pack actual wrong then corrected attempt.
 const hc=await context();await hc.addCookies([{name:'__Host-bgb-family',value:login.cookie.split('=')[1],url:hubOrigin,secure:true,httpOnly:true,sameSite:'Strict'}]);
 const hp=await hc.newPage();hp.on('pageerror',e=>errors.push(e.message));await hp.goto(hubOrigin+'/');await hp.getByText('Cloud profile ready.').waitFor();
 const newPath=grade===5?'grade-5/english/packs/vocabulary-final-revision.html':'grade-6/english/packs/paper-1-nonfiction-selection-2.html',added=tasks.find(t=>t.kind==='study'&&t.source===newPath);
 await hp.goto(hubOrigin+'/'+newPath.replace(/\.html$/,''));await hp.getByText('Cloud profile ready.').waitFor();
 if(grade===5){
  while(!await hp.locator('#qb .qstem').count())await hp.locator('#next').click();
  await hp.locator('label.opt').nth((added.answer+1)%added.choices).tap();await hp.locator('#check').tap();
  await wait(()=>proofRows().some(r=>r.task===added.task&&!r.solved),'new pack wrong');
  await hp.locator('#retry').tap();await hp.locator('label.opt').nth(added.answer).tap();await hp.locator('#check').tap();
 }else{
  const i=added.task.slice(('study:'+added.source+':').length).split('-')[0],box=hp.locator('fieldset[data-item="'+i+'"]');
  await box.locator('button[data-answer="'+((added.answer+1)%added.choices)+'"]').tap();await wait(()=>proofRows().some(r=>r.task===added.task&&!r.solved),'new pack wrong');
  await box.locator('button[data-answer="'+added.answer+'"]').tap();
 }
 await wait(()=>proofRows().some(r=>r.task===added.task&&r.solved),'new pack corrected');
 await wait(()=>!!sqlite.prepare('SELECT 1 FROM family_scores WHERE profile_id=? AND question=?').get(profile,added.task.slice(('study:'+added.source+':').length)),'ordinary first score sync');
 const originalFirst=sqlite.prepare('SELECT choice,correct FROM family_scores WHERE profile_id=? AND question=?').get(profile,added.task.slice(('study:'+added.source+':').length));assert(originalFirst&&originalFirst.correct===0);
 console.log('PASS native new Study Hub pack wrong→correct, first unchanged',grade);
 // Actual Nile real offline study and game. Auth token issued by real API; slot
 // injection is synthetic fixture login setup, not spoofed profile or backend.
 const nc=await context();
 await nc.addInitScript(({key,sessionSlot})=>{if(location.origin==='https://nilecity.pages.dev')sessionStorage.setItem(key,JSON.stringify(sessionSlot));Object.defineProperty(window,'speechSynthesis',{value:undefined});},{key,sessionSlot});
 const np=await nc.newPage();np.on('pageerror',e=>errors.push(e.message));await np.goto(url+'#exam-'+lessonId);await np.locator('.pExamRound').waitFor();
 assert.deepEqual(await np.evaluate(()=>NileAccount.getProfile()),session.profile);await wait(()=>requests.some(r=>r.enrollment===true),'server-confirmed enrollment');await np.waitForFunction(()=>NileAccount.examProofEnabled());assert.equal((await qrows(np)).length,0);await nc.setOffline(true);
 await np.locator('.pExamRound').tap();const frame=np.frames().at(-1);
 await frame.waitForFunction(()=>!!club.probe.id);
 const item=await frame.evaluate(()=>club.probe.id),game=await frame.evaluate(()=>clubStart),gameTask='game:'+lessonId+':'+game+':'+item;
 assert(taskMap.has(gameTask));
 for(let i=0;i<10&&!await frame.evaluate(()=>!!club.probe.said);i++)await tapHandle(frame,'club.probe.right[0]');
 await frame.waitForFunction(()=>!!club.probe.said);await wait(async()=> (await qrows(np)).length===1,'queued game');
 assert.equal((await qrows(np))[0].task,gameTask);assert.equal((await qrows(np))[0].choice,taskMap.get(gameTask).answer);
 await frame.locator('[data-cb=back]').tap();
 const lid=grade===5?lessonId.toLowerCase():lessonId;
 await np.evaluate(k=>{pairRate=12;lessonStart(k,'again');pairNoSound=true},lid);
 let wrongDone=false,at;
 for(let i=0;i<400;i++){
  at=await np.evaluate(k=>lessonData(k).at,lid);
  if(at==='door'||at==='menu')break;
  assert.equal((await qrows(np)).length,1,'unfinished proof leak');
  if(await np.evaluate(()=>lessonPath.length>0)){
   if(at==='use'&&!wrongDone&&await np.evaluate(()=>lessonPath[0].wrong.some(x=>!x.disabled))){await tapHandle(np,'lessonPath[0].wrong.find(x=>!x.disabled)');wrongDone=true;}
   else await tapHandle(np,'lessonPath[0].right');
  }else if(await np.evaluate(()=>!!document.querySelector('.pair .pkGo')))await tapHandle(np,"document.querySelector('.pair .pkGo')");
  await np.waitForTimeout(50);
 }
 assert.equal(at,'door');assert(wrongDone);
 const queued=await qrows(np);assert.equal(queued.length,4);assert.equal(requests.filter(r=>r.b).length,0);
 await np.reload();await np.locator('.pExamShortcut').waitFor();assert.deepEqual(await qrows(np),queued);
 await nc.setOffline(false);await wait(()=>requests.some(r=>r.status===409)&&requests.some(r=>r.status===200),'real deferred prerequisite and lost ACK');
 await np.evaluate(()=>NileAccount.syncNow());await wait(async()=>!(await qrows(np)).length,'real offline replay');
 assert.equal(proofRows().filter(r=>r.task.startsWith('lesson:')||r.task.startsWith('game:')).length,4);
 assert.equal(requests.filter(r=>r.status===200).length>=5,true);
 for(const t of [gameTask,'lesson:'+lessonId+':use','lesson:'+lessonId+':fresh'])assert(proofRows().some(r=>r.task===t&&r.solved));
 assert(proofRows().some(r=>r.task==='lesson:'+lessonId+':use'&&!r.solved));
 console.log('PASS native Nile game before lesson, real full lesson wrong/correct, offline durable and real lost ACK replay',grade,requests.length);
 // Fully populate all remaining exact synthetic manifest tasks through the
 // real authenticated APIs (not browser traversal); last required game
 // deliberately omitted. Explicitly not claiming 619 native UI traversals.
 const solved=new Set(proofRows().filter(r=>r.solved).map(r=>r.task));
 const pending=tasks.find(t=>t.kind==='game'&&!solved.has(t.task));
 let idx=0;
 async function proof(t){
  idx++;if(idx%40===0)delta+=61000;
  if(t.kind==='parent')return expect(200,call(env,parent,'parent/exam/observe',{exam,version,profile,task:t.task,...(grade===5&&t.task==='parent:final-paper'?{rubric:fullWritingRubric}:{})},owner.cookie));
  const b={exam,version,profile,task:t.task,attemptId:'fill-real-'+String(idx).padStart(5,'0'),choice:t.answer};
  const res=await expect(200,t.kind==='study'?call(env,host,'exam/answer',b,login.cookie):nile('exam/answer',b,token));
  assert.equal(res.solved,true);
 }
 for(const t of tasks)if(t!==pending&&!solved.has(t.task))await proof(t);
 const claim=()=>call(env,host,'exam/claim',{exam,version,profile},login.cookie);
 assert.equal((await expect(200,claim())).remaining,1);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_exam_bonuses').get().n,0);
 // Sync pre-bonus receipt and balance. Then claim, apply signed total once.
 await np.evaluate(()=>NileAccount.syncNow());
 const prior=(await expect(200,nile('rewards?profile='+profile,undefined,token))).receipt;
 await wait(()=>sqlite.prepare('SELECT json_extract(data,\'$.all.house.studyCredits.total\') n FROM family_nile_saves WHERE profile_id=?').get(profile)?.n===prior.total,'prior signed receipt in save');
 await wait(()=>np.evaluate(()=>NileAccount.getState().state==='synced'),'pre-claim synced');
 const pre=await np.evaluate(()=>clubBank.coins);assert(Number.isInteger(pre));
 await proof(pending);
 const grant=await expect(200,claim());assert.equal(grant.awarded,2000);assert.equal(grant.receipt.total,prior.total+2000);
 assert.equal((await expect(200,claim())).awarded,0);
 await np.evaluate(()=>NileAccount.syncNow());
 await wait(()=>np.evaluate(n=>clubBank.coins===n,pre+2000),'apply fixed reward');
 await wait(()=>sqlite.prepare('SELECT json_extract(data,\'$.all.house.studyCredits.total\') n FROM family_nile_saves WHERE profile_id=?').get(profile)?.n===prior.total+2000,'new receipt saved');
 await wait(()=>np.evaluate(()=>NileAccount.getState().state==='synced'),'bonus synced');
 await np.reload();await wait(()=>np.evaluate(()=>NileAccount.getState().state==='synced'),'reload synced');assert.equal(await np.evaluate(()=>clubBank.coins),pre+2000);
 // Real existing clubhouse purchase path; spending does not alter cumulative reward.
 assert.equal(await np.evaluate(()=>clubBank.buy('earth')),true);
 await np.evaluate(()=>NileAccount.syncNow());
 await wait(()=>sqlite.prepare('SELECT json_extract(data,\'$.all.house.coins\') n FROM family_nile_saves WHERE profile_id=?').get(profile)?.n===pre+1995,'spend save');
 await np.reload();await wait(()=>np.evaluate(()=>NileAccount.getState().state==='synced'),'spend reload');assert.equal(await np.evaluate(()=>clubBank.coins),pre+1995);
 assert.equal((await expect(200,nile('rewards?profile='+profile,undefined,token))).receipt.total,prior.total+2000);
 assert.equal(sqlite.prepare('SELECT SUM(coins) n FROM family_exam_bonuses').get().n,2000);
 const other=grade===5?6:5;await expect(200,call(env,parent,'parent/password',{grade:other,credential},owner.cookie));
 const foreign=await call(env,other===5?'g5a.pages.dev':'g6f.pages.dev','login',{name:other===5?'Jimmy':'Murad',credential});assert.equal(foreign.status,200);
 await expect(403,call(env,other===5?'g5a.pages.dev':'g6f.pages.dev','exam/claim',{exam,version,profile:'child-'+other},foreign.cookie));
 assert.deepEqual(errors,[]);
 console.log('PASS full authentic exact synthetic API fill with one missing rejects, +2000 once, real Nile signed receipt reload and spend, foreign profile blocked',grade,{pre,prior:prior.total,after:pre+1995});
 await nc.close();await hc.close();
}finally{Date.now=realNow;await browser.close();}
