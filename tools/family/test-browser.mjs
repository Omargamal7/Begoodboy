import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { handleFamily } from './backend.mjs';
import {testDb,testEnv} from './test-api.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'family-web-test-')),hosts={'begoodboy.pages.dev':'all','g5a.pages.dev':'g5','g6f.pages.dev':'g6','omargamal7.github.io':'github'},env=testEnv(testDb().wrapper);
let browser, delayTargetRefresh=false;
try{
 for(const site of Object.values(hosts))execFileSync(process.execPath,['tools/build/stage-pages.mjs','--out',path.join(temp,site),'--site',site],{env:{...process.env,G5_URL:'https://g5a.pages.dev/',G6_URL:'https://g6f.pages.dev/'}});
 env.ASSETS={fetch:async url=>{const u=new URL(url),site=hosts[u.hostname];const f=path.join(temp,site||'missing',u.pathname.slice(1));return fs.existsSync(f)?new Response(fs.readFileSync(f)):new Response('Not found',{status:404});}};
 const errors=[];
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:360,height:640},hasTouch:true,isMobile:true,acceptDownloads:true});
 const routeHandler=async r=>{
  const req=r.request(),url=new URL(req.url()),site=hosts[url.hostname];
  if(!site)return r.abort();
  if(url.pathname.startsWith('/api/family/')){
   const headers=await req.allHeaders();headers['CF-Connecting-IP']='192.0.2.55';
   const response=await handleFamily({request:new Request(req.url(),{method:req.method(),headers,body:req.postData()||undefined}),env});
   // Exercise the real asynchronous dashboard rebuild rather than relying on
   // instant mock network timing. The test waits for the new DOM, not this delay.
   if(url.pathname==='/api/family/parent/target'&&req.method()==='POST'&&response.ok)delayTargetRefresh=true;
   if(delayTargetRefresh&&url.pathname==='/api/family/parent/dashboard'){delayTargetRefresh=false;await new Promise(resolve=>setTimeout(resolve,500));}
   return r.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
  }
  const rel=decodeURIComponent(url.pathname).replace(/^\/(?:Begoodboy\/)?/,'')||'index.html',f=path.join(temp,site,rel);
  if(!fs.existsSync(f)){errors.push('404 '+url);return r.fulfill({status:404,body:'Not found'});}
  return r.fulfill({path:f});
 };
 await ctx.route('**/*',routeHandler);
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 const parent='https://begoodboy.pages.dev/',g5='https://g5a.pages.dev/',g6='https://g6f.pages.dev/';
 const form=()=>p.locator('#bgb-family form');
 const box=()=>p.locator('#bgb-family');
 const waitText=async s=>box().getByText(s,{exact:false}).first().waitFor();
 await p.goto(parent);await form().waitFor();await p.getByLabel('Private one-time setup code').fill(env.FAMILY_SETUP_SECRET);await p.getByLabel('Choose parent password (2+ characters)').fill('p');await p.getByLabel('Confirm password').fill('p');await p.getByRole('button',{name:'Set up private dashboard'}).click();await waitText('Use 2–128 characters.');await p.getByLabel('Choose parent password (2+ characters)').fill('p1');await p.getByLabel('Confirm password').fill('p1');await p.getByRole('button',{name:'Set up private dashboard'}).click();await waitText('Jimmy · Grade 5');await waitText('Murad · Grade 6');
 for(const [n,pw] of [['Jimmy','j1'],['Murad','testing-murad-password']]){await p.getByRole('button',{name:'Set '+n+'’s password'}).click();await p.getByLabel('New password (2+ characters)').fill('x');await p.getByLabel('Confirm password').fill('x');await p.getByRole('button',{name:'Save password'}).click();await waitText('Use 2–128 characters.');await p.getByLabel('New password (2+ characters)').fill(pw);await p.getByLabel('Confirm password').fill(pw);await p.getByRole('button',{name:'Save password'}).click();await box().locator('.bgb-card').filter({hasText:n+' · Grade'}).getByRole('button',{name:'Reset password',includeHidden:true}).waitFor({state:'attached'});}
 await p.goto(g5);await p.getByRole('button',{name:'Jimmy · sign in'}).waitFor();
 const rel='grade-5/english/packs/mid-year-explained.html',catalog=JSON.parse(fs.readFileSync(path.join(temp,'g5','app/family/catalog.json'))),def=catalog.scored[rel],q=Object.keys(def.questions)[0];
 await p.evaluate(({key,q})=>localStorage.setItem(key,JSON.stringify({first:{[q]:{c:0,ok:false}}})),{key:def.key,q});
 await p.getByRole('button',{name:'Jimmy · sign in'}).click();await p.getByLabel('Password',{exact:true}).fill('j');await p.getByRole('button',{name:'Sign in',exact:true}).click();await waitText('Use 2–128 characters.');await p.getByLabel('Password',{exact:true}).fill('j1');await p.getByRole('button',{name:'Sign in',exact:true}).click();await waitText('Signed in as Jimmy');await waitText('Cloud profile ready.');
 // Original guest score cannot leak into the account before explicit import.
 assert.equal(await p.evaluate(k=>localStorage.getItem(k),def.key),null);
 await p.getByRole('button',{name:'Preview local scores'}).click();await waitText('1 eligible Grade 5 first-attempt');await p.getByRole('button',{name:'Import into Jimmy'}).click();await waitText('Import complete.');
 assert.equal((await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),def.key)).first[q].ok,false);
 // Actual lesson interactions at existing pack entry.
 const lesson=JSON.parse(fs.readFileSync(path.join(temp,'g5',rel),'utf8').match(/var DATA=(.+);\r?\n/)[1]),q2=lesson.tabs[0].quiz.find(x=>x.id!==q&&x.type==='mcq');
 await p.evaluate(({rel})=>{localStorage.setItem('begoodboy_hub_bookmarks_v1',JSON.stringify([rel]));localStorage.setItem('science-en-2026:3-1:done','true');localStorage.setItem('begoodboy:grade5-ict-test',JSON.stringify({done:{'1':true},stats:{sitting1:{right:2,total:3,date:'2026-12-27'}},privateNote:'do not upload'}));},{rel});
 await p.waitForFunction(async()=>{const d=await fetch('/api/family/progress?profile=child-5').then(r=>r.json());return d.records?.length===3;});
 await p.goto(g5+'grade-5/science/packs/english-term1/lesson-3-1.html');await p.locator('#bgb-family').waitFor();await waitText('Signed in as Jimmy');
 await p.goto(g5+rel+'?quick='+q2.id);await p.locator('.practice .qtext:visible').waitFor();
 await p.locator('.opts button').nth(q2.answer).click();await p.locator('.practice button.primary').first().click();await p.locator('.feedback .why').waitFor();await waitText('Saved to your cloud profile.');
 assert.equal((await p.evaluate(({key,id})=>JSON.parse(localStorage.getItem(key)).first[id],{key:def.key,id:q2.id})).ok,true);
 // Parent sees genuine scores, and controls daily target and assignment.
 await p.goto(parent);await waitText('1 / 2 first recorded answers correct');await waitText('1 reading checkmarks · 1 Binder sittings recorded');
 const card=box().locator('#bgb-child-5'),target=card.getByLabel('Daily study target, minutes');
 await card.locator('summary').filter({hasText:'Study plan ·'}).click();
 // The old value check was already true after fill(), before the POST and
 // subsequent dashboard rebuild. Wait for the actual successful request and
 // replaced input, then confirm the persisted value on the fresh dashboard.
 const oldTarget=await target.elementHandle();assert(oldTarget);
 await target.fill('35');
 const targetSaved=p.waitForResponse(r=>new URL(r.url()).pathname==='/api/family/parent/target'&&r.request().method()==='POST');
 await card.getByRole('button',{name:'Save daily target'}).click();assert.equal((await targetSaved).status(),200);
 await p.waitForFunction(e=>!e.isConnected,oldTarget);await oldTarget.dispose();assert.equal(await target.inputValue(),'35');
 await card.getByLabel('Task name').fill('Read this lesson');await card.getByLabel('Lesson').selectOption(rel);await card.getByLabel('Due date').fill('2026-12-30');await card.getByLabel('Priority task').check();await card.getByRole('button',{name:'Assign',exact:true}).click();await waitText('Read this lesson · Open');
 await p.goto(g5);await waitText('Read this lesson');await waitText('/ 35 minutes today');await p.getByRole('button',{name:'Mark done'}).click();await p.getByRole('button',{name:'Reopen'}).waitFor();
 await p.goto(g6);await p.getByRole('button',{name:'Murad · sign in'}).click();await p.getByLabel('Password',{exact:true}).fill('testing-murad-password');await p.getByRole('button',{name:'Sign in',exact:true}).click();try{await waitText('Signed in as Murad');}catch(e){console.log('Grade 6 sign in state:',await box().innerText());throw e;}await waitText('Cloud profile ready.');assert.equal(await p.getByText('Read this lesson').count(),0);
 // No public friend signup sent to parent. Separate browser, separate account.
 const ctx2=await browser.newContext({viewport:{width:412,height:915}});await ctx2.route('**/*',routeHandler);
 const fpage=await ctx2.newPage();fpage.on('pageerror',e=>errors.push(e.message));await fpage.goto(g5);await fpage.getByRole('button',{name:'Create user'}).click();await fpage.getByLabel('Enter your name').fill('Test Friend');await fpage.getByLabel('Choose password (2+ characters)').fill('f');await fpage.getByLabel('Confirm password').fill('f');await fpage.locator('#bgb-family form').getByRole('button',{name:'Create user'}).click();await fpage.getByText('Use 2–128 characters.').waitFor();await fpage.getByLabel('Choose password (2+ characters)').fill('f1');await fpage.getByLabel('Confirm password').fill('f1');await fpage.locator('#bgb-family form').getByRole('button',{name:'Create user'}).click();await fpage.getByText('Signed in as Test Friend').waitFor();assert.equal(await fpage.getByText('Read this lesson').count(),0);
 await fpage.getByRole('button',{name:'Change password'}).click();await fpage.getByLabel('Current password').fill('f1');await fpage.getByLabel('New password',{exact:true}).fill('f');await fpage.getByLabel('Confirm new password').fill('f');await fpage.getByRole('button',{name:'Save new password'}).click();await fpage.getByText('Use 2–128 characters.').waitFor();await fpage.getByLabel('New password',{exact:true}).fill('f2');await fpage.getByLabel('Confirm new password').fill('f2');await fpage.getByRole('button',{name:'Save new password'}).click();await fpage.getByText('Password changed; other sessions signed out.').waitFor();await fpage.getByRole('button',{name:'Guest / sign out'}).click();await fpage.getByRole('button',{name:'Sign in to another profile'}).waitFor();await fpage.getByRole('button',{name:'Sign in to another profile'}).click();await fpage.getByLabel('Name',{exact:true}).fill('Test Friend');await fpage.getByLabel('Password',{exact:true}).fill('f2');await fpage.getByRole('button',{name:'Sign in',exact:true}).click();await fpage.getByText('Signed in as Test Friend').waitFor();
 const ctx3=await browser.newContext();await ctx3.route('**/*',routeHandler);const device=await ctx3.newPage();await device.goto(g5);await device.getByRole('button',{name:'Jimmy · sign in'}).click();await device.getByLabel('Password',{exact:true}).fill('j1');await device.getByRole('button',{name:'Sign in',exact:true}).click();await device.getByText('Signed in as Jimmy').waitFor();await device.getByText('Cloud profile ready.').waitFor();
 assert.equal(Object.keys((await device.evaluate(k=>JSON.parse(localStorage.getItem(k)),def.key)).first).length,2);assert.deepEqual(await device.evaluate(()=>JSON.parse(localStorage.getItem('begoodboy_hub_bookmarks_v1'))),[rel]);

 await p.goto(g5);await waitText('Signed in as Jimmy');await p.getByRole('button',{name:'Guest / sign out'}).click();await p.getByRole('button',{name:'Jimmy · sign in'}).waitFor();
 assert.equal((await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),def.key)).first[q].ok,false);
 assert.equal(Object.keys((await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),def.key)).first).length,1);
 // Two-character parent password change and sign-in; existing child reset preserves scores.
 await p.goto(parent);await waitText('Private family dashboard');
 await p.getByText('Parent account controls',{exact:true}).click();await p.getByRole('button',{name:'Change password'}).click();await p.getByLabel('Current password').fill('p1');await p.getByLabel('New password',{exact:true}).fill('p');await p.getByLabel('Confirm new password').fill('p');await p.getByRole('button',{name:'Save new password'}).click();await waitText('Use 2–128 characters.');await p.getByLabel('New password',{exact:true}).fill('p2');await p.getByLabel('Confirm new password').fill('p2');await p.getByRole('button',{name:'Save new password'}).click();await waitText('Password changed; other sessions signed out.');await p.getByRole('button',{name:'Sign out',exact:true}).click();await p.getByLabel('Parent password').fill('p2');await p.getByRole('button',{name:'Parent sign in'}).click();await waitText('Private family dashboard');
 await box().locator('#bgb-child-5').getByText('Account controls',{exact:true}).click();await box().locator('#bgb-child-5').getByRole('button',{name:'Reset password'}).click();await p.getByLabel('New password (2+ characters)').fill('j2');await p.getByLabel('Confirm password').fill('j2');await p.getByRole('button',{name:'Save password'}).click();await waitText('Password saved.');await waitText('1 / 2 first recorded answers correct');
 await p.goto(g5);await p.getByRole('button',{name:'Jimmy · sign in'}).click();await p.getByLabel('Password',{exact:true}).fill('j2');await p.getByRole('button',{name:'Sign in',exact:true}).click();await waitText('Signed in as Jimmy');await waitText('Cloud profile ready.');
 assert.equal(Object.keys((await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),def.key)).first).length,2);
 // GitHub fallback offers export, not login. No cloud auth.
 await p.goto('https://omargamal7.github.io/Begoodboy/');await p.getByRole('button',{name:'Export local study scores'}).waitFor();
 // Layout of all actual production home origins at standard sizes.
 for(const [w,h] of [[320,620],[360,640],[412,915],[601,962],[962,601],[1366,768]]){
  await p.setViewportSize({width:w,height:h});
  for(const host of [g5,g6,parent]){await p.goto(host);await p.locator('#bgb-family').waitFor();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),host+' '+w);}
 }
 assert.deepEqual(errors,[]);console.log('PASS: 2-character credentials for parent setup/change/login, child setup/reset/login, friend signup/change/login; 1-character rejection and longer-password compatibility; Chromium independent friend signup, guest isolation, opt-in import, scored lesson, parent dashboard, task target/completion, separate grades, GitHub fallback and 6 viewport checks.');
}finally{await browser?.close();fs.rmSync(temp,{recursive:true,force:true});}
