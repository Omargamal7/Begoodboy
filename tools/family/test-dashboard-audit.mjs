import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {fileURLToPath} from 'node:url';
import {testDb,testEnv,call} from './test-api.mjs';import {handleFamily} from './backend.mjs';import {examManifestVersion} from './exam-manifest-source.mjs';
const {chromium}=createRequire(import.meta.url)('playwright'),here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..'),temporary=!process.env.DASHBOARD_SITE,stage=process.env.DASHBOARD_SITE||fs.mkdtempSync(path.join(os.tmpdir(),'parent-dashboard-'));
if(temporary)execFileSync(process.execPath,['tools/build/stage-pages.mjs','--site','all','--out',stage],{cwd:root,stdio:'ignore',env:{...process.env,G5_URL:'https://g5a.pages.dev/',G6_URL:'https://g6f.pages.dev/'}});
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),host='begoodboy.pages.dev',g5='g5a.pages.dev',g6='g6f.pages.dev',credential='a'.repeat(64),now=Math.floor(Date.now()/1000);
for(const name of ['exam-bonus-migration.sql','exam-writing-gate-migration.sql','writing-submission-migration.sql'])sqlite.exec(fs.readFileSync(path.join(here,name),'utf8'));
const manifest=JSON.parse(fs.readFileSync(path.join(here,'exam-manifest.json'),'utf8'));env.FAMILY_EXAM_RELEASE=examManifestVersion(manifest);
const owner=await call(env,host,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});assert.equal(owner.status,200);
for(const grade of [5,6])assert.equal((await call(env,host,'parent/password',{grade,credential},owner.cookie)).status,200);
const paths={5:'grade-5/english/packs/mid-year-explained.html',6:'grade-6/english/packs/mid-year-explained.html'};
const catalog=JSON.parse(fs.readFileSync(path.join(stage,'app/family/catalog.json'),'utf8'));
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now*1000));
for(const grade of [5,6]){
 const id='child-'+grade,g=manifest.grades[grade];
 const s=sqlite.prepare('INSERT INTO family_scores(profile_id,path,question,choice,correct,topic,recorded_at) VALUES(?,?,?,?,?,?,?)');
 const keys=Object.keys(catalog.scored[paths[grade]].questions);
 for(let i=0;i<Math.min(18,keys.length);i++)s.run(id,paths[grade],keys[i],0,i%3?1:0,'English practice',now-(i<9?0:8*86400+i));
 if(grade===6)for(let i=0;i<8;i++)sqlite.prepare('INSERT INTO family_activity(profile_id,bucket,path,day) VALUES(?,?,?,?)').run(id,Math.floor(now/30)-i,paths[grade],day);
 sqlite.prepare('INSERT INTO family_targets(profile_id,minutes) VALUES(?,?)').run(id,30);
 const a=sqlite.prepare('INSERT INTO family_assignments(id,profile_id,title,path,due,priority,created_at,done_at) VALUES(?,?,?,?,?,?,?,?)');
 for(let i=0;i<(grade===5?12:4);i++)a.run((grade*100+i).toString(16).padStart(32,'0'),id,'Synthetic task '+i,paths[grade],day,i===0?1:0,now-i,i%3===0?now:null);
 const n=sqlite.prepare('INSERT INTO family_nile_events(profile_id,event_id,kind,action,code,label,correct,total,recorded_at,day) VALUES(?,?,?,?,?,?,?,?,?,?)');
 for(let i=0;i<(grade===5?20:5);i++)n.run(id,'event'+i,i%2?'lesson':'game',i%2?'start':'answer','E'+grade+'01','Synthetic event',i%2?null:1,i%2?null:2,now-i,day);
 const insert=sqlite.prepare('INSERT INTO family_exam_manifests(exam,grade,version,expected_study,expected_lesson,expected_game,expected_parent,history_cutoff,capture_until,accept_until) VALUES(?,?,?,?,?,?,?,?,?,?)');
 insert.run(g.exam,grade,env.FAMILY_EXAM_RELEASE,g.counts.study,g.counts.lesson,g.counts.game,g.counts.parent,0,now+86400,now+4*86400);
 const task=sqlite.prepare('INSERT INTO family_exam_tasks(exam,task,kind,choices,answer,label,history_path,history_question,history_since,history_ref) VALUES(?,?,?,?,?,?,?,?,?,?)');
 for(const t of g.tasks)task.run(g.exam,t.task,t.kind,t.choices??null,t.answer??null,t.label,t.historyPath??null,t.historyQuestion??null,t.historySince??null,t.historyRef??null);
 sqlite.prepare('UPDATE family_exam_manifests SET sealed=1 WHERE exam=?').run(g.exam);
 sqlite.prepare('UPDATE family_exam_manifests SET enabled=1 WHERE exam=?').run(g.exam);
 if(grade===5){
  sqlite.prepare('INSERT INTO family_exam_enrollments(profile_id,exam,version,enrolled_at) VALUES(?,?,?,?)').run(id,g.exam,env.FAMILY_EXAM_RELEASE,now);
  const proof=sqlite.prepare('INSERT INTO family_exam_attempts(profile_id,exam,task,attempt_id,choice,solved,recorded_at) VALUES(?,?,?,?,?,1,?)');
  // One full marked lesson; one incomplete game route must stay at zero.
  for(const [i,t] of g.tasks.filter(x=>x.task.startsWith('lesson:E501:')).entries())proof.run(id,g.exam,t.task,'audit-lesson-'+i,t.answer,now);
  const games=g.tasks.filter(x=>x.task.startsWith('game:E501:'));assert(games.length>1);proof.run(id,g.exam,games[0].task,'audit-game-partial',games[0].answer,now);
 }

}
const id='a'.repeat(32);sqlite.prepare('INSERT INTO family_writing_requests(id,profile_id,submitted_at) VALUES(?,?,?)').run(id,'child-5',now);sqlite.prepare("INSERT INTO family_writing_submissions(id,profile_id,status,submitted_at,page_count) VALUES(?,?,'pending',?,1)").run(id,'child-5',now);
const fixture=fs.readFileSync(path.join(here,'test-writing-submission.mjs'),'utf8').match(/const j='([A-Za-z0-9+/=]+)'/)[1];sqlite.prepare('INSERT INTO family_writing_photos(submission_id,page,jpeg_base64) VALUES(?,?,?)').run(id,1,fixture);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
try{
 for(const [width,height] of [[360,640],[601,962],[1366,768]]){
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<1000,isMobile:width<1000,serviceWorkers:'block'});
  await ctx.addCookies([{name:'__Host-bgb-family',value:owner.cookie.split('=')[1],domain:host,path:'/',secure:true,httpOnly:true,sameSite:'Strict'}]);
  const errors=[];await ctx.route('**/*',async r=>{const rq=r.request(),u=new URL(rq.url());if(u.hostname!==host)return r.abort();
  if(u.pathname.startsWith('/api/family/')){const headers=await rq.allHeaders();headers['CF-Connecting-IP']='192.0.2.1';const p=await handleFamily({request:new Request(rq.url(),{method:rq.method(),headers,body:rq.postData()||undefined}),env});return r.fulfill({status:p.status,headers:Object.fromEntries(p.headers),body:Buffer.from(await p.arrayBuffer())});}
  const f=path.join(stage,decodeURIComponent(u.pathname.slice(1))||'index.html');return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:'Not found'});});
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto('https://'+host+'/');await p.getByText('Jimmy · Grade 5',{exact:true}).waitFor();await p.getByText('Murad · Grade 6',{exact:true}).waitFor();await p.locator('#bgb-exam-proof-5').getByText(/proof steps remaining|bonus earned/).waitFor();await p.locator('#bgb-exam-proof-6').getByText(/proof steps remaining|bonus earned/).waitFor();
  const metrics=await p.evaluate(()=>{const f=document.querySelector('#bgb-family'),cards=[...f.querySelectorAll('.bgb-grid>.bgb-card')];return {pageWidth:document.documentElement.scrollWidth,viewport:innerWidth,sectionHeight:Math.round(f.getBoundingClientRect().height),cardHeights:cards.map(x=>Math.round(x.getBoundingClientRect().height)),forms:f.querySelectorAll('form').length,buttons:f.querySelectorAll('button').length,writingPanel:!!f.querySelector('#bgb-writing-review'),refresh:!![...f.querySelectorAll('button')].find(x=>x.textContent==='Refresh dashboard'),period:!!f.querySelector('[data-dashboard-period]')}});
  console.log(JSON.stringify({width,height,metrics,errors}));
  if(process.env.DASHBOARD_SHOTS)await p.screenshot({path:path.join(process.env.DASHBOARD_SHOTS,'dashboard-candidate-'+width+'.png'),fullPage:false});
  {
   assert(metrics.pageWidth<=width+1);assert(metrics.writingPanel&&metrics.refresh&&metrics.period);assert.deepEqual(errors,[]);assert(await p.locator('#bgb-exam-proof-5').getByText('1 / 15 exam lesson routes · 0 / 15 exam game routes fully recorded').count());
   await p.getByRole('button',{name:'Grade 5 only'}).click();assert(await p.locator('#bgb-child-5').isVisible());assert(!(await p.locator('#bgb-child-6').isVisible()));
   await p.getByRole('button',{name:'Both children'}).click();
   await p.locator('[data-dashboard-period]').selectOption('today');await p.getByText('9 first recorded answers',{exact:false}).first().waitFor();await p.getByRole('button',{name:'Refresh dashboard'}).click();await p.getByText('9 first recorded answers',{exact:false}).first().waitFor();assert.equal(await p.locator('[data-dashboard-period]').inputValue(),'today');
   await p.getByRole('button',{name:'View submitted photos'}).click();await p.locator('#bgb-writing-review img').first().waitFor();await p.waitForFunction(()=>{const e=document.querySelector('#bgb-writing-review img');return e?.complete&&e.naturalWidth>0;});
   assert(await p.getByText('Writing feedback does not earn coins or confirm the parent rubric.',{exact:false}).count());
   const review=sqlite.prepare("UPDATE family_writing_submissions SET status='reviewed',reviewed_at=?,feedback=? WHERE id=? AND status='pending'");
   if(width===360)assert.equal(review.run(now,'<script>not html</script> Synthetic writing feedback.',id).changes,1);
   await p.getByRole('button',{name:'Refresh writing status'}).click();await p.getByText('Writing feedback (not parent approval)',{exact:true}).waitFor();
   assert.equal(await p.locator('#bgb-writing-review .bgb-feedback').textContent(),'<script>not html</script> Synthetic writing feedback.');assert.equal(await p.locator('#bgb-writing-review script').count(),0);
   assert.equal(await p.locator('#bgb-writing-review img').count(),0);
  }
  await ctx.close();
 }
}finally{await browser.close();if(temporary)fs.rmSync(stage,{recursive:true,force:true});}
