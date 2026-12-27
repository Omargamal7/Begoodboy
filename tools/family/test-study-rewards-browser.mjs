// Cross-project integration test: real staged Study Hub and an actual Nile City
// Grade 5 or Grade 6 HTML build, intercepted origins and actual backend with synthetic D1.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {handleFamily} from './backend.mjs';
import {testDb,testEnv,call} from './test-api.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const grade=Number(process.env.STUDY_TEST_GRADE||6);assert([5,6].includes(grade));
const profileId='child-'+grade,name=grade===5?'Jimmy':'Murad';
const hubRoot=process.env.HUB_GRADE_TEST_SITE||process.env.HUB_G6_TEST_SITE, nileFile=process.env.NILE_GRADE_TEST_HTML||process.env.NILE_G6_TEST_HTML;
assert(hubRoot&&nileFile,'Set HUB_GRADE_TEST_SITE and NILE_GRADE_TEST_HTML to isolated staged artifacts.');
const {wrapper,sqlite}=testDb(),env=testEnv(wrapper),g6='g6f.pages.dev',g5='g5a.pages.dev',parent='begoodboy.pages.dev',host=grade===5?g5:g6;
// Each synthetic browser run represents the verified post-activation phase.
sqlite.exec(fs.readFileSync(new URL('./study-rewards-scale-activate.sql',import.meta.url),'utf8'));
env.ASSETS={fetch:async url=>{assert.equal(url.hostname,host);assert.equal(url.pathname,'/app/family/reward-catalog.json');return new Response(fs.readFileSync(path.join(hubRoot,url.pathname.slice(1))));}};
const derive=async (host,name,pw,cookie,grade)=>{
 const c=(await call(env,host,'challenge?'+(grade?'grade='+grade:'name='+encodeURIComponent(name)),undefined,cookie)).body;
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
 return Buffer.from(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:c.iterations,salt:Uint8Array.from(c.salt.match(/../g),x=>parseInt(x,16))},key,256)).toString('hex');
};
const parentAuth=await call(env,parent,'setup',{credential:await derive(parent,'parent','p1'),setup:env.FAMILY_SETUP_SECRET});assert.equal(parentAuth.status,200);
const cred=await derive(parent,name,'m1',parentAuth.cookie,grade);assert.equal((await call(env,parent,'parent/password',{grade,credential:cred},parentAuth.cookie)).status,200);
// Seed a legitimate pre-bridge legacy save with its existing balance and possession.
sqlite.prepare('INSERT INTO family_nile_saves(profile_id,revision,data,mutation_id,updated_at) VALUES(?,?,?,?,?)').run(profileId,1,JSON.stringify({version:1,core:null,all:{house:{coins:37,own:{grass:4,chicken:1,sunflower:1}}}}),'legacy-seed',Math.floor(Date.now()/1000));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
const errors=[];let firstNilePost=false,dropAck=false;
async function newContext(){const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:"block"});await c.route('**/*',async r=>{
 const req=r.request(),u=new URL(req.url());
 if(u.pathname.startsWith('/api/family/')&&[g5,g6,parent].includes(u.hostname)){
  const headers=await req.allHeaders();headers['CF-Connecting-IP']='192.0.2.71';
  const response=await handleFamily({request:new Request(req.url(),{method:req.method(),headers,body:req.postData()||undefined}),env});
  if(dropAck&&u.pathname.endsWith('/nile/save')&&req.method()==='POST'&&response.status===200){dropAck=false;firstNilePost=true;return r.abort();}
  return r.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:response.status===204?'':await response.text()});
 }
 if(u.hostname==='nilecity.pages.dev'){
  // The downloadable lite page intentionally blocks networking; mirror Nile's
  // existing accounttest.py website-CSP fixture without touching the source/build.
  const body=fs.readFileSync(nileFile,'utf8').replace("media-src data:;","connect-src 'self' https://g5a.pages.dev https://g6f.pages.dev; media-src 'self' data:;");return r.fulfill({body,contentType:'text/html'});
 }
 if(u.hostname!==host)return r.abort();
 const f=path.join(hubRoot,decodeURIComponent(u.pathname.slice(1))||'index.html');if(!fs.existsSync(f))return r.fulfill({status:404,body:'Not found'});return r.fulfill({path:f});
 });return c;}
const ledgerTotal=()=>sqlite.prepare('SELECT COALESCE(SUM(coins*multiplier),0) total FROM family_study_rewards WHERE profile_id=?').get(profileId).total;
const saved=()=>JSON.parse(sqlite.prepare('SELECT data FROM family_nile_saves WHERE profile_id=?').get(profileId).data);
const wait=async fn=>{const until=Date.now()+20000;while(Date.now()<until){if(await fn())return;await new Promise(r=>setTimeout(r,100));}throw Error('Condition timed out')};
async function hubLogin(p){await p.goto('https://'+host+'/');await p.getByRole('button',{name:name+' · sign in'}).click();await p.getByLabel('Password',{exact:true}).fill('m1');await p.getByRole('button',{name:'Sign in',exact:true}).click();await p.getByText('Cloud profile ready.').waitFor();}
async function nileLogin(p){await p.goto('https://nilecity.pages.dev/'+(grade===6?'g6t1/':''));await p.locator('#naStatusBtn').click();await p.locator('label[for="naGrade'+grade+'"]').click();await p.locator('.na-tabs').getByRole('button',{name:'Log in',exact:true}).click();await p.locator('#naUsername').fill(name);await p.locator('#naPassword').fill('m1');await p.locator('#nileAcctDialog button[type="submit"]').click();try{await p.waitForFunction(id=>NileAccount.getProfile()?.id===id&&['local','synced'].includes(NileAccount.getState().state),profileId,{timeout:10000});}catch(e){console.error('Nile state',await p.evaluate(()=>({profile:NileAccount.getProfile(),state:NileAccount.getState(),dialog:document.querySelector('#nileAcctDialog')?.innerText})),errors);throw e;}const close=p.locator('#nileAcctDialog .na-close');if(await close.isVisible())await close.click();}
const rel='grade-'+grade+'/mathematics/packs/term-1-explained.html',html=fs.readFileSync(path.join(hubRoot,rel),'utf8'),data=JSON.parse(html.match(/var DATA=(.+);\r?\n/)[1]),questions=data.tabs.flatMap(t=>t.quiz).filter(q=>q.type==='mcq').slice(0,6);
async function openQuestion(p,q){await p.goto('https://'+host+'/'+rel+'?quick='+q.id);await p.locator('.practice .qtext:visible').waitFor();await p.getByText('Cloud profile ready.').waitFor();}
async function answer(p,q,right){const index=right?q.answer:(q.answer+1)%q.options.length;await p.locator('.opts button').nth(index).click();await p.locator('.practice button.primary').first().click();await p.locator('.feedback .why').waitFor();}
try{
 const hc=await newContext(),nc=await newContext(),hp=await hc.newPage(),np=await nc.newPage();for(const p of [hp,np])p.on('pageerror',e=>errors.push(e.message));
 await hubLogin(hp);await nileLogin(np);assert.equal(await np.evaluate(()=>clubBank.coins),37);
 await nc.setOffline(true);assert.equal(await np.evaluate(()=>clubBank.buy('earth')),true);assert.equal(await np.evaluate(()=>clubBank.coins),32);assert.equal(saved().all.house.coins,37);
 // Actual wrong first answer offline. The first-choice marker remains namespaced and queued.
 await openQuestion(hp,questions[0]);await hc.setOffline(true);await answer(hp,questions[0],false);assert.equal(ledgerTotal(),0);await hc.setOffline(false);await hp.evaluate(()=>window.dispatchEvent(new Event('online')));await wait(()=>ledgerTotal()===60);
 await openQuestion(hp,questions[1]);await answer(hp,questions[1],true);await wait(()=>ledgerTotal()===160);await hp.getByText('160 Study Hub coins earned for Nile City',{exact:false}).waitFor();await hp.getByText('New scored first attempts earn +60 coins, plus +40 if correct.',{exact:false}).waitFor();
 dropAck=true;await nc.setOffline(false);await np.evaluate(()=>window.dispatchEvent(new Event('online')));await np.evaluate(()=>{NileAccount.syncNow();});await wait(()=>firstNilePost);await np.evaluate(()=>{NileAccount.syncNow()});try{await wait(()=>saved().all.house.coins===192)}catch(e){console.error('after reconnect',saved(),await np.evaluate(()=>({state:NileAccount.getState(),coins:clubBank.coins,online:navigator.onLine})));throw e;}await np.evaluate(()=>{NileAccount.syncNow();});await np.waitForFunction(()=>NileAccount.getState().state==='synced'&&clubBank.coins===192);assert.equal(saved().all.house.studyCredits.total,160);
 assert.equal(await np.evaluate(()=>clubBank.buy('grass')),true);await np.evaluate(()=>{NileAccount.syncNow();});await wait(()=>saved().all.house.coins===187);assert.equal(saved().all.house.studyCredits.total,160);assert.equal(saved().all.house.own.earth,4);
 const dc=await newContext(),dp=await dc.newPage();dp.on('pageerror',e=>errors.push(e.message));await nileLogin(dp);assert.equal(await dp.evaluate(()=>clubBank.coins),187);
 await np.reload();await np.waitForFunction(()=>NileAccount.getState().state==='synced');assert.equal(await np.evaluate(()=>clubBank.coins),187);
 // A second new answer and two separate devices, both attempting to credit it.
 await openQuestion(hp,questions[2]);await answer(hp,questions[2],true);await wait(()=>ledgerTotal()===260);
 await Promise.all([np.evaluate(()=>{NileAccount.syncNow()}),dp.evaluate(()=>{NileAccount.syncNow()})]);await wait(()=>saved().all.house.coins===287&&saved().all.house.studyCredits.total===260);
 await wait(async()=>{const a=await np.evaluate(()=>NileAccount.getState().state),b=await dp.evaluate(()=>NileAccount.getState().state);return ['synced','conflict'].includes(a)&&['synced','conflict'].includes(b)});
 assert.equal(saved().all.house.coins,287);assert.equal(saved().all.house.own.grass,8);
 // Explicit same-watermark conflict: replace only with a saved safety copy; never sum the balances.
 for(const p of [np,dp])if(await p.evaluate(()=>NileAccount.getState().state)==='conflict'){
  await p.evaluate(()=>NileAccount.openDialog());await p.getByRole('button',{name:'2. Keep cloud progress',exact:true}).click();await p.getByRole('button',{name:'Yes, keep cloud',exact:true}).click();await p.waitForFunction(()=>NileAccount.getState().state==='synced');await p.locator('#nileAcctDialog .na-close').click();
 }
 await nc.setOffline(true);await dc.setOffline(true);
 assert.equal(await np.evaluate(()=>clubBank.buy('earth')),true);assert.equal(await dp.evaluate(()=>clubBank.buy('sand')),true);
 await nc.setOffline(false);await np.evaluate(()=>{NileAccount.syncNow()});await wait(()=>saved().all.house.coins===282&&saved().all.house.own.earth===8);
 await dc.setOffline(false);await dp.evaluate(()=>{NileAccount.syncNow()});await dp.waitForFunction(()=>NileAccount.getState().state==='conflict');
 await dp.evaluate(()=>NileAccount.openDialog());await dp.getByRole('button',{name:'3. Replace cloud with this device',exact:true}).click();await dp.getByRole('button',{name:'Yes, replace cloud',exact:true}).click();await dp.waitForFunction(()=>NileAccount.getState().state==='synced');
 assert.equal(saved().all.house.coins,282);assert.equal(saved().all.house.own.sand,4);assert.equal(saved().all.house.own.earth,4);assert.equal(saved().all.house.studyCredits.total,260);
 const safety=await dp.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('nileAccount.v1.cache.')).map(k=>JSON.parse(localStorage.getItem(k))).find(c=>c.backupSafety)?.backupSafety);
 assert.equal(safety.envelope.all.house.own.earth,8);assert.equal(safety.envelope.all.house.coins,282);assert.equal(safety.envelope.all.house.studyCredits.total,260);await dp.locator('#nileAcctDialog .na-close').click();
 // A same-profile backup with forged proof has valid shape but must not change any local or remote progress.
 const backup=await dp.evaluate(()=>NileAccount.buildAccountBackupCode()),i=backup.indexOf(' '),forged=JSON.parse(backup.slice(i+1));forged.all.house.studyCredits.proof='a'.repeat(64);forged.all.house.coins=999;
 await dp.evaluate(()=>NileAccount.openDialog('backup'));await dp.locator('#naImportBox').fill(backup.slice(0,i+1)+JSON.stringify(forged));await dp.getByRole('button',{name:'Preview import',exact:true}).click();await dp.getByRole('button',{name:'Yes, import into '+name,exact:true}).click();await dp.getByText('Nothing was changed.',{exact:false}).waitFor();
 assert.equal(await dp.evaluate(()=>clubBank.coins),282);assert.equal(saved().all.house.coins,282);assert.equal(await dp.evaluate(()=>NileAccount.buildAccountBackupCode()),backup);
 // New guest study is never credited. No cloud profile, no grant.
 const gc=await newContext(),gp=await gc.newPage();await gp.goto('https://'+host+'/'+rel+'?quick='+questions[3].id);await gp.locator('.practice .qtext:visible').waitFor();await answer(gp,questions[3],true);await gp.waitForTimeout(1300);assert.equal(ledgerTotal(),260);
 // Both other supported renderer formats also store the immutable first choice, not the retry answer.
 const basicRel='grade-'+grade+'/mathematics/packs/term-1-review.html',basic=fs.readFileSync(path.join(hubRoot,basicRel),'utf8'),basicItems=JSON.parse(basic.match(/const items=(.+);\r?\n/)[1]),bi=basicItems.findIndex(q=>q.type==='mcq'),bq=basicItems[bi],bwrong=(bq.answer+1)%bq.options.length;
 await hp.goto('https://'+host+'/'+basicRel);await hp.getByText('Cloud profile ready.').waitFor();await hc.setOffline(true);
 const field=hp.locator('fieldset[data-item="'+bi+'"]');await field.locator('button[data-answer="'+bwrong+'"]').click();await field.locator('button[data-answer="'+bq.answer+'"]').click();await hc.setOffline(false);await hp.evaluate(()=>window.dispatchEvent(new Event('online')));await wait(()=>ledgerTotal()===320);
 const bgrant=sqlite.prepare('SELECT choice,coins,multiplier FROM family_study_rewards WHERE profile_id=? AND path=?').get(profileId,basicRel);assert.equal(bgrant.choice,bwrong);assert.equal(bgrant.coins,3);assert.equal(bgrant.multiplier,20);
 const revRel='grade-'+grade+'/science/assessments/2026-12-02-monthly-review.html',rev=JSON.parse(fs.readFileSync(path.join(hubRoot,revRel),'utf8').match(/<script[^>]*id="sheet-data"[^>]*>([\s\S]*?)<\/script>/)[1]);let ri=rev.parts.findIndex(part=>part.items.some(q=>q.type==='mcq')),rj=rev.parts[ri].items.findIndex(q=>q.type==='mcq'),rq=rev.parts[ri].items[rj],rwrong=(rq.answer+1)%rq.options.length;
 await hp.goto('https://'+host+'/'+revRel);await hp.getByText('Cloud profile ready.').waitFor();assert.equal(ri,0);assert.equal(rj,0);await hp.getByRole('button',{name:'Go to the questions',exact:true}).first().click();await hc.setOffline(true);
 await hp.locator('input[name="q"][value="'+rwrong+'"]').check();await hp.locator('#check').click();await hp.locator('#retry').click();await hp.locator('input[name="q"][value="'+rq.answer+'"]').check();await hp.locator('#check').click();await hc.setOffline(false);await hp.evaluate(()=>window.dispatchEvent(new Event('online')));await wait(()=>ledgerTotal()===380);
 const rgrant=sqlite.prepare('SELECT choice,coins,multiplier FROM family_study_rewards WHERE profile_id=? AND path=? AND question=?').get(profileId,revRel,rq.id);assert.equal(rgrant.choice,rwrong);assert.equal(rgrant.coins,3);assert.equal(rgrant.multiplier,20);
 // Synthetic malformed local first attempt: API must reject the whole mixed batch;
 // the actual browser must keep the bad record locally and submit the good subset.
 const valid=questions[3],invalid=questions[4];await hp.evaluate(({key,valid,invalid})=>{const s=JSON.parse(localStorage.getItem(key))||{};s.first??={};s.first[valid.id]={c:valid.answer,ok:true,rewardV:1};s.first[invalid.id]={c:99,ok:true,rewardV:1};localStorage.setItem(key,JSON.stringify(s));},{key:data.key,valid,invalid});
 await wait(()=>ledgerTotal()===480);await hp.getByText('Some practice answers remain saved on this device',{exact:false}).waitFor();
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_scores WHERE profile_id=? AND path=? AND question=?').get(profileId,rel,invalid.id).n,0);
 assert.equal(await hp.evaluate(({key,id})=>JSON.parse(localStorage.getItem(key)).first[id].c,{key:data.key,id:invalid.id}),99);
 // A repaired source record for that same ID is eligible later, proving no poisoned key.
 await hp.evaluate(({key,q})=>{const s=JSON.parse(localStorage.getItem(key));s.first[q.id]={c:q.answer,ok:true,rewardV:1};localStorage.setItem(key,JSON.stringify(s));},{key:data.key,q:invalid});await wait(()=>ledgerTotal()===580);
 assert.deepEqual(errors,[]);console.log('PASS: actual Grade '+grade+' all three Study Hub score renderers, wrong-to-right offline first-choice preservation, +60/+100, real Nile login, legacy 37 preserved, lost ACK retry once, spend, reload, two devices, guest isolation, offline spending before receipt, explicit conflict safety copy, forged backup rejection, and invalid mixed-batch recovery.');
}finally{await browser.close();}
