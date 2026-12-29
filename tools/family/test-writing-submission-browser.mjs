// Entirely synthetic D1, image pixels, profiles and feedback. No network or real pupil data.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import os from 'node:os';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
import {WRITING_MAX_BYTES,validWritingJpeg} from './writing-submission.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),staged=fs.mkdtempSync(path.join(os.tmpdir(),'writing-browser-'));
for(const site of ['g5','g6','all','github'])execFileSync(process.execPath,['tools/build/stage-pages.mjs','--site',site,'--out',path.join(staged,site)],{cwd:root,stdio:'ignore',env:{...process.env,G5_URL:'https://g5a.pages.dev/',G6_URL:'https://g6f.pages.dev/'}});
for(const site of ['g6','all','github'])for(const file of ['writing-assignment.css','writing-assignment.js','writing-submission.html'])assert(!fs.existsSync(path.join(staged,site,'app/family',file)));
assert(!fs.readFileSync(path.join(staged,'g6/index.html'),'utf8').includes('writing-assignment.js'));
const {chromium}=createRequire(import.meta.url)('playwright');const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
const parent='begoodboy.pages.dev',host='g5a.pages.dev',other='g6f.pages.dev',direct='https://'+host+'/app/family/writing-submission',checklist='https://'+host+'/grade-5/english/packs/exam-eve-paper-2',studio='https://'+host+'/grade-5/english/packs/narrative-repair-studio';
try{
 for(const [width,height] of [[360,640],[601,962]]){
  const {wrapper,sqlite}=testDb(),env=testEnv(wrapper),credential='b'.repeat(64);
  sqlite.exec(fs.readFileSync(new URL('./writing-submission-migration.sql',import.meta.url),'utf8'));
  const owner=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});assert.equal(owner.status,200);
  assert.equal((await call(env,parent,'parent/password',{grade:5,credential},owner.cookie)).status,200);
  const login=await call(env,host,'login',{name:'Jimmy',credential}),friend=await call(env,host,'register',{name:'Synthetic Friend',credential});assert.equal(login.status,200);assert.equal(friend.status,200);
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  const attempts=[],errors=[];let loseFirst=true;
  await ctx.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url());if(![parent,host,other].includes(u.hostname))return r.abort();
   if(u.pathname.startsWith('/api/family/')){
    const headers=await req.allHeaders();headers['CF-Connecting-IP']='192.0.2.91';
    const isUpload=u.pathname.endsWith('/writing/submit')&&req.method()==='POST';
    if(isUpload){const data=req.postDataJSON();attempts.push(data);assert.deepEqual(Object.keys(data).sort(),['expectedPreviousId','photos','requestId']);assert(/^[a-f0-9]{32}$/.test(data.requestId));for(const b64 of data.photos){assert(validWritingJpeg(b64));assert(Buffer.from(b64,'base64').length<=WRITING_MAX_BYTES);}}
    const resp=await handleFamily({request:new Request(req.url(),{method:req.method(),headers,body:req.postData()||undefined}),env});
    if(isUpload&&loseFirst){loseFirst=false;assert.equal(resp.status,200);return r.fulfill({status:503,contentType:'application/json',body:'{"error":"Synthetic response lost"}'});}
    return r.fulfill({status:resp.status,headers:Object.fromEntries(resp.headers),body:Buffer.from(await resp.arrayBuffer())});
   }
   const site=u.hostname===host?'g5':u.hostname===other?'g6':'all';
   let f=path.join(staged,site,decodeURIComponent(u.pathname.slice(1))||'index.html');if(!fs.existsSync(f)&&!path.extname(f))f+='.html';
   return fs.existsSync(f)?r.fulfill({path:f}):r.fulfill({status:404,body:'Not found'});
  });
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  // Unauthenticated and friend never get assignment, photo/camera controls or submission.
  await p.goto(checklist);assert.equal(await p.locator('#private-writing-assignment').count(),0);
  await p.goto(direct);await p.getByText('Sign in to the assigned family profile',{exact:false}).waitFor();assert(await p.locator('#writing-submission').isHidden());
  await ctx.addCookies([{name:'__Host-bgb-family',value:friend.cookie.split('=')[1],url:'https://'+host,secure:true,httpOnly:true,sameSite:'Strict'}]);
  await p.goto(direct);await p.getByText('Sign in to the assigned family profile',{exact:false}).waitFor();assert(await p.locator('#writing-submission').isHidden());
  await p.goto('https://'+host+'/');await p.waitForTimeout(300);assert.equal(await p.locator('#private-writing-assignment').count(),0);
  await ctx.clearCookies();await p.evaluate(()=>localStorage.clear());
  await ctx.addCookies([{name:'__Host-bgb-family',value:login.cookie.split('=')[1],url:'https://'+host,secure:true,httpOnly:true,sameSite:'Strict'}]);
  for(const route of ['https://'+host+'/',checklist,studio]){
   await p.goto(route);const banner=p.locator('#private-writing-assignment');await banner.getByText('Urgent writing assignment').waitFor();
   assert.equal(await banner.getByRole('link',{name:'Open writing assignment'}).getAttribute('href'),'/app/family/writing-submission');
   assert((await banner.boundingBox()).y<height,'Urgent assignment should be visible near top of viewport: '+route);
  }
  await p.locator('#private-writing-assignment a').tap();await p.waitForURL(direct);await p.getByRole('heading',{name:'Urgent writing assignment'}).waitFor();
  const camera=p.locator('input[capture="environment"]'),gallery=p.locator('input[type=file][multiple]');
  assert.equal(await camera.getAttribute('accept'),'image/*');assert.equal(await camera.getAttribute('capture'),'environment');
  const submit=p.getByRole('button',{name:'Submit writing for review'});assert(await submit.isDisabled());
  // Synthetic original pixel fixture generated inside a canvas; no uploaded user images.
  const bytes=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=2160;c.height=2880;const x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,c.width,c.height);x.fillStyle='black';x.font='48px sans-serif';for(let i=0;i<30;i++)x.fillText('Synthetic writing page '+i,70,100+i*80);return c.toDataURL('image/png').split(',')[1];});
  const photo=Buffer.from(bytes,'base64'),file=n=>({name:'synthetic-'+n+'.png',mimeType:'image/png',buffer:photo});
  await camera.setInputFiles({name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from('not a photo')});await p.getByText('Choose a photo, not a document or video.').waitFor();assert.equal(attempts.length,0);
  await camera.setInputFiles(file(1));await p.getByText('1 of 3 pages selected').waitFor();
  await gallery.setInputFiles([file(2),file(3)]);await p.getByText('3 of 3 pages selected').waitFor();
  assert.equal(await p.locator('.writing-page-list .writing-photo').count(),3);assert(await camera.isDisabled());
  await p.getByRole('button',{name:'Move earlier'}).last().tap();await p.getByRole('button',{name:'Remove page'}).last().tap();await gallery.setInputFiles(file(3));await p.getByText('3 of 3 pages selected').waitFor();
  assert(await submit.isDisabled());assert.equal(attempts.length,0);
  for(const img of await p.locator('.writing-page-list img').all()){await img.waitFor();await p.waitForFunction(e=>e.complete&&e.naturalWidth>0,await img.elementHandle());assert(await img.evaluate(e=>e.naturalWidth<=1600&&e.naturalHeight<=1600));}
  assert((await p.locator('.writing-action:visible').evaluateAll(a=>a.map(e=>e.getBoundingClientRect().height))).every(h=>h>=44));
  await p.locator('.writing-check input').check();assert(await submit.isEnabled());await submit.tap();
  await p.getByText('Synthetic response lost',{exact:false}).waitFor();assert.equal(attempts.length,1);assert(await submit.isEnabled());
  await submit.tap();await p.getByRole('heading',{name:'Writing submitted — waiting for Dot'}).waitFor();
  assert.equal(attempts.length,2);assert.deepEqual(attempts[0],attempts[1]);assert.equal(attempts[0].photos.length,3);assert.equal(attempts[0].expectedPreviousId,null);
  assert.equal(await p.locator('input[type=file]').count(),0);assert.equal(await p.locator('.writing-photo img').count(),3);await p.locator('.writing-photo img').first().scrollIntoViewIfNeeded();await p.waitForFunction(e=>e.complete&&e.naturalWidth>0,await p.locator('.writing-photo img').first().elementHandle());
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_submissions').get().n,1);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_photos').get().n,3);
  await p.reload();await p.getByRole('heading',{name:'Writing submitted — waiting for Dot'}).waitFor();
  // Authenticated synthetic parent sends comments; literal markup must remain text.
  const comment='Check paragraph order and correct the tense. <img src=x onerror=alert(1)>';
  const review=await call(env,parent,'parent/writing/review',{id:attempts[0].requestId,feedback:comment},owner.cookie);assert.equal(review.status,200);
  await p.getByRole('button',{name:'Refresh review status'}).tap();await p.getByRole('heading',{name:'Writing feedback ready — revise and resubmit'}).waitFor();
  assert.equal(await p.locator('.writing-feedback div').innerText(),comment);assert.equal(await p.locator('.writing-feedback img').count(),0);
  await p.goto(checklist);await p.locator('#private-writing-assignment').getByText('Writing feedback ready',{exact:false}).waitFor();
  await p.locator('#private-writing-assignment a').tap();await p.getByRole('heading',{name:'Writing feedback ready — revise and resubmit'}).waitFor();
  await p.locator('input[capture="environment"]').setInputFiles(file(4));await p.getByText('1 of 3 pages selected').waitFor();
  await p.locator('.writing-check input').check();await p.getByRole('button',{name:'Submit revised writing'}).tap();await p.getByRole('heading',{name:'Writing submitted — waiting for Dot'}).waitFor();
  assert.equal(attempts.length,3);assert.notEqual(attempts[2].requestId,attempts[0].requestId);assert.equal(attempts[2].expectedPreviousId,attempts[0].requestId);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_submissions').get().n,1);assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_writing_photos').get().n,1);
  // A stale browser may have previewed a revision while another device submits.
  // It must never silently adopt a newer predecessor or overwrite that submission.
  assert.equal((await call(env,parent,'parent/writing/review',{id:attempts[2].requestId,feedback:'One more revision.'},owner.cookie)).status,200);
  await p.getByRole('button',{name:'Refresh review status'}).tap();await p.getByRole('heading',{name:'Writing feedback ready — revise and resubmit'}).waitFor();
  await p.locator('input[capture="environment"]').setInputFiles(file(5));await p.getByText('1 of 3 pages selected').waitFor();
  await p.locator('.writing-check input').check();
  const another='f'.repeat(32);
  assert.equal((await call(env,host,'writing/submit',{requestId:another,expectedPreviousId:attempts[2].requestId,photos:attempts[2].photos},login.cookie)).status,200);
  await p.getByRole('button',{name:'Submit revised writing'}).tap();await p.getByRole('heading',{name:'Writing submitted — waiting for Dot'}).waitFor();
  assert.equal(attempts.length,4);assert.equal(attempts[3].expectedPreviousId,attempts[2].requestId);
  assert.equal(sqlite.prepare('SELECT id FROM family_writing_submissions').get().id,another);
  assert.equal(await p.locator('input[type=file]').count(),0);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_study_rewards').get().n,0);
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_scores').get().n,0);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('PASS',width+'×'+height,'guest/friend hide, assigned top home/checklist/studio, camera/gallery 3 ordered compressed pages, no send before consent, idempotent retry, pending, private safe feedback, revised submission, no marks/rewards');
  await ctx.close();
 }
}finally{await browser.close();fs.rmSync(staged,{recursive:true,force:true});}
