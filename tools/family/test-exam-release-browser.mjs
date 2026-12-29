import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {handleFamily} from './backend.mjs';
import {examManifestVersion} from './exam-manifest-source.mjs';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {testDb,testEnv,call} from './test-api.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const root=fileURLToPath(new URL('../../',import.meta.url)),draft=JSON.parse(fs.readFileSync(new URL('./exam-manifest.json',import.meta.url))),version=examManifestVersion(draft),staged=fs.mkdtempSync(path.join(os.tmpdir(),'exam-proof-browser-'));
for(const grade of [5,6])execFileSync(process.execPath,['tools/build/stage-pages.mjs','--site','g'+grade,'--out',path.join(staged,'g'+grade)],{cwd:root,stdio:'ignore'});
const {wrapper,sqlite}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',credential='e'.repeat(64);
sqlite.exec(fs.readFileSync(new URL('./exam-bonus-migration.sql',import.meta.url),'utf8'));
sqlite.exec(fs.readFileSync(new URL('./exam-writing-gate-migration.sql',import.meta.url),'utf8'));
env.FAMILY_EXAM_RELEASE=version;
env.ASSETS={fetch:async url=>new Response(fs.readFileSync(path.join(staged,'g'+(url.hostname==='g5a.pages.dev'?5:6),url.pathname.slice(1))))};
const owner=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});assert.equal(owner.status,200);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
const errors=[];
const wait=async fn=>{for(let i=0;i<160;i++){if(await fn())return;await new Promise(r=>setTimeout(r,100))}throw Error('Condition timed out')};
try{
 for(const grade of [5,6]){
  const {exam,tasks,counts}=draft.grades[grade],profile='child-'+grade,name=grade===5?'Jimmy':'Murad',host=grade===5?'g5a.pages.dev':'g6f.pages.dev',origin='https://'+host;
  assert.equal((await call(env,parent,'parent/password',{grade,credential},owner.cookie)).status,200);
  const login=await call(env,host,'login',{name,credential});assert.equal(login.status,200);
  sqlite.prepare('INSERT INTO family_exam_manifests(exam,grade,version,expected_study,expected_lesson,expected_game,expected_parent,capture_until,accept_until) VALUES(?,?,?,?,?,?,?,?,?)').run(exam,grade,version,counts.study,counts.lesson,counts.game,counts.parent,Math.floor(Date.now()/1000)+86400,Math.floor(Date.now()/1000)+4*86400);
  for(const t of tasks)sqlite.prepare('INSERT INTO family_exam_tasks(exam,task,kind,choices,answer) VALUES(?,?,?,?,?)').run(exam,t.task,t.kind,t.choices,t.answer);
  sqlite.prepare('UPDATE family_exam_manifests SET sealed=1,enabled=1 WHERE exam=?').run(exam);
  const fixture=path.join(staged,'g'+grade),ctx=await browser.newContext({viewport:{width:360,height:640},hasTouch:true,serviceWorkers:'block'});
  await ctx.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url());if(u.hostname!==host)return r.abort();
   if(u.pathname.startsWith('/api/family/')){
    const headers=await req.allHeaders();headers['CF-Connecting-IP']='192.0.2.15';
    const response=await handleFamily({request:new Request(req.url(),{method:req.method(),headers,body:req.postData()||undefined}),env});
    return r.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
   }
   let f=path.join(fixture,decodeURIComponent(u.pathname.slice(1))||'index.html');if(!fs.existsSync(f)&&!path.extname(f))f+='.html';
   if(!fs.existsSync(f))return r.fulfill({status:404,body:'Not found'});return r.fulfill({path:f});
  });
  await ctx.addCookies([{name:'__Host-bgb-family',value:login.cookie.split('=')[1],url:origin,secure:true,httpOnly:true,sameSite:'Strict'}]);
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  await p.goto(origin+'/');
  await p.getByText('Cloud profile ready.').waitFor();
  const t=tasks.find(t=>t.kind==='study'&&t.source.endsWith('-explained.html')),question=t.task.slice(('study:'+t.source+':').length);
  await p.goto(origin+'/'+t.source.replace(/\.html$/,'')+'?quick='+question);await p.getByText('Cloud profile ready.').waitFor();
  await p.locator('.practice .qtext:visible').waitFor();
  await ctx.setOffline(true);
  await p.locator('.opts button').nth((t.answer+1)%t.choices).click();
  await p.locator('.practice button.primary').first().click();
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts WHERE profile_id=?').get(profile).n,0);
  await ctx.setOffline(false);await p.evaluate(()=>dispatchEvent(new Event('online')));
  await wait(()=>sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts WHERE profile_id=? AND solved=0').get(profile).n===1);
  // Real retry UI, not a direct call to proof API.
  await p.locator('.qnav button').nth(1).click();
  await p.locator('.opts button').nth(t.answer).click();await p.locator('.practice button.primary').first().click();
  await wait(()=>sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts WHERE profile_id=? AND solved=1').get(profile).n===1);
  await wait(()=>!!sqlite.prepare('SELECT 1 FROM family_scores WHERE profile_id=? AND question=?').get(profile,question));
  const first=sqlite.prepare('SELECT correct,choice FROM family_scores WHERE profile_id=? AND question=?').get(profile,question);assert.equal(first.correct,0);
  assert.equal(first.choice,(t.answer+1)%t.choices);
  // Basic renderer actual tap, correct retry keeps its original first score.
  const basic=tasks.find(t=>t.kind==='study'&&!t.source.endsWith('-explained.html')),index=basic.task.slice(('study:'+basic.source+':').length).split('-')[0];
  await p.goto(origin+'/'+basic.source.replace(/\.html$/,'')+(grade===5?'?paper=2':''));await p.getByText('Cloud profile ready.').waitFor();
  await p.locator('fieldset[data-item="'+index+'"] button[data-answer="'+((basic.answer+1)%basic.choices)+'"]').click();
  await wait(()=>sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts WHERE profile_id=? AND solved=0').get(profile).n===2);
  await p.locator('fieldset[data-item="'+index+'"] button[data-answer="'+basic.answer+'"]').click();
  await wait(()=>sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts WHERE profile_id=? AND solved=1').get(profile).n===2);
  const newPath=grade===5?'grade-5/english/packs/vocabulary-final-revision.html':'grade-6/english/packs/paper-1-nonfiction-selection-2.html';
  const added=tasks.find(t=>t.kind==='study'&&t.source===newPath);
  await p.goto(origin+'/'+newPath.replace(/\.html$/,''));await p.getByText('Cloud profile ready.').waitFor();
  if(grade===5){
   while(!await p.locator('#qb .qstem').count())await p.locator('#next').click();
   await p.locator('label.opt').nth((added.answer+1)%added.choices).tap();await p.locator('#check').tap();
   await wait(()=>sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts WHERE profile_id=? AND solved=0 AND task=?').get(profile,added.task).n===1);
   await p.locator('#retry').tap();await p.locator('label.opt').nth(added.answer).tap();await p.locator('#check').tap();
  }else{
   const i=added.task.slice(('study:'+added.source+':').length).split('-')[0],box=p.locator('fieldset[data-item="'+i+'"]');
   await box.locator('button[data-answer="'+((added.answer+1)%added.choices)+'"]').tap();
   await wait(()=>sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts WHERE profile_id=? AND solved=0 AND task=?').get(profile,added.task).n===1);
   await box.locator('button[data-answer="'+added.answer+'"]').tap();
  }
  await wait(()=>sqlite.prepare('SELECT COUNT(*) n FROM family_exam_attempts WHERE profile_id=? AND solved=1 AND task=?').get(profile,added.task).n===1);
  // Guest never sends exam proof even through same learning UI.
  const guest=await browser.newContext({viewport:{width:360,height:640},serviceWorkers:'block'});
  await guest.route('**/*',r=>{const u=new URL(r.request().url());if(u.hostname!==host)return r.abort();if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{"error":"guest fixture"}',contentType:'application/json'});let f=path.join(fixture,u.pathname.slice(1)||'index.html');if(!fs.existsSync(f)&&!path.extname(f))f+='.html';return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:'not found'});});
  const gp=await guest.newPage();await gp.goto(origin+'/'+t.source.replace(/\.html$/,'')+'?quick='+question);await gp.locator('.practice .qtext:visible').waitFor();await gp.locator('.opts button').nth(t.answer).click();await gp.locator('.practice button.primary').first().click();assert.equal(await gp.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('exam-attempt')).length),0);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_exam_bonuses').get().n,0);
  await guest.close();await ctx.close();console.log('PASS real browser grade',grade,'offline first choice, corrected retry, basic retry, first score preserved, guest no proof');
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();fs.rmSync(staged,{recursive:true,force:true})}
