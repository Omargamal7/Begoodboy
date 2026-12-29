import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { handleFamily } from './backend.mjs';
import {testDb,testEnv,call} from './test-api.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'nile-family-test-')),parent='https://begoodboy.pages.dev/',nile='https://nilecity.pages.dev/',github='https://omargamal7.github.io/',g5='https://g5a.pages.dev/',g6='https://g6f.pages.dev/';
const env=testEnv(testDb().wrapper);
let browser;
try{
 execFileSync(process.execPath,['tools/build/stage-pages.mjs','--out',temp,'--site','all'],{env:{...process.env,G5_URL:g5,G6_URL:g6}});
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:360,height:640},hasTouch:true,isMobile:true});
 const errors=[];
 await ctx.route('**/*',async r=>{
  const req=r.request(),u=new URL(req.url());
  if(u.pathname.startsWith('/api/family/')&&[parent,g5,g6].includes(u.origin+'/')){
   const headers=await req.allHeaders();headers['CF-Connecting-IP']='192.0.2.66';
   const response=await handleFamily({request:new Request(req.url(),{method:req.method(),headers,body:req.postData()||undefined}),env});
   return r.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:response.status===204?'':await response.text()});
  }
  if(u.origin+'/'===nile||u.origin+'/'===github)return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><html><body>Isolated test origin</body></html>'});
  if(u.origin+'/'!==parent)return r.abort();
  const f=path.join(temp,decodeURIComponent(u.pathname.slice(1))||'index.html');
  if(!fs.existsSync(f)){errors.push('missing asset '+u.pathname);return r.fulfill({status:404,body:'not found'});}
  return r.fulfill({path:f});
 });
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(parent);
 await p.getByLabel('Private one-time setup code').fill(env.FAMILY_SETUP_SECRET);await p.getByLabel('Choose parent password (2+ characters)').fill('p1');await p.getByLabel('Confirm password').fill('p1');await p.getByRole('button',{name:'Set up private dashboard'}).click();
 for(const [n,pw] of [['Jimmy','j1'],['Murad','m1']]){
  await p.getByRole('button',{name:'Set '+n+'’s password'}).click();await p.getByLabel('New password (2+ characters)').fill(pw);await p.getByLabel('Confirm password').fill(pw);await p.getByRole('button',{name:'Save password'}).click();await p.locator('#bgb-family .bgb-card').filter({hasText:n+' · Grade'}).getByRole('button',{name:'Reset password',includeHidden:true}).waitFor({state:'attached'});
 }
 // Real browser origin, actual WebCrypto and CORS (no cookies); not a production account.
 const n=await ctx.newPage();await n.goto(nile);
 const result=await n.evaluate(async ({g5,g6})=>{
   const fetchApi=async(base,route,body,token)=>{
    const headers={Accept:'application/json'};if(token)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';
    const response=await fetch(base+'api/family/nile/'+route,{method:body===undefined?'GET':'POST',credentials:'omit',headers,body:body===undefined?undefined:JSON.stringify(body)});
    return {status:response.status,body:await response.json()};
   };
   const login=async(base,name,password,register=false)=>{
    const c=(await fetchApi(base,'challenge?name='+encodeURIComponent(name))).body;
    const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
    const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:Uint8Array.from(c.salt.match(/../g),h=>parseInt(h,16)),iterations:c.iterations,hash:'SHA-256'},key,256);
    const credential=[...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,'0')).join('');
    return fetchApi(base,register?'register':'login',{name,credential});
   };
   const j=await login(g5,'Jimmy','j1'),m=await login(g6,'Murad','m1'),f=await login(g5,'Demo Friend','f1',true);
   if(j.status!==200||m.status!==200||f.status!==200)return {logins:[j.status,m.status,f.status]};
   const tok=j.body.token,id=j.body.profile.id;
   sessionStorage.setItem('test-nile-token',tok);
   const save=await fetchApi(g5,'save',{profile:id,baseRevision:0,mutationId:'browser-mutation-1',data:{version:1,core:{coins:42},all:{clubhouse:{bench:true}}}},tok);
   const conflict=await fetchApi(g5,'save',{profile:id,baseRevision:0,mutationId:'browser-mutation-2',data:{version:1,core:null,all:{}}},tok);
   const swapped=await fetchApi(g5,'save?profile=child-6',undefined,tok);
   const e=await fetchApi(g5,'events',{profile:id,events:[{id:'browser-lesson-a',kind:'lesson',action:'completed',code:'MA18',label:'Prime factors',correct:3,total:4},{id:'browser-game-aa',kind:'game',action:'completed',code:'team-doctor',label:'Team Doctor'},{id:'browser-club-aa',kind:'clubhouse',action:'placed',code:'bench',label:'Locker bench'}]},tok);
   const fe=await fetchApi(g5,'events',{profile:f.body.profile.id,events:[{id:'friend-event-aa',kind:'game',action:'completed',code:'friend',label:'Friend event'}]},f.body.token);
   return {logins:[j.status,m.status,f.status],save:save.status,conflict:conflict.status,swapped:swapped.status,events:e.body,friend:fe.body,token:tok};
 },{g5,g6});
 assert.deepEqual(result.logins,[200,200,200]);assert.equal(result.save,200);assert.equal(result.conflict,409);assert.equal(result.swapped,409);assert.equal(result.events.tracked,true);assert.equal(result.friend.tracked,false);
 await p.reload();await p.locator('#bgb-child-5').getByText('Nile City activity & study coins',{exact:true}).click();await p.getByText('Prime factors',{exact:true}).waitFor();await p.getByText('Team Doctor',{exact:true}).waitFor();await p.getByText('Locker bench',{exact:true}).waitFor();
 const cards=p.locator('#bgb-family .bgb-card');const j=cards.filter({hasText:'Jimmy · Grade 5'}),m=cards.filter({hasText:'Murad · Grade 6'});
 assert.equal(await j.getByText('1 today · 1 recorded').count(),3);assert.equal(await m.getByText('No signed-in Nile City activity yet.').count(),1);
 assert.equal(await p.getByText('Friend event').count(),0);assert(await j.getByText('3/4',{exact:false}).first().isVisible());
 for(const [width,height] of [[320,620],[360,640],[412,915],[601,962],[962,601],[1366,768]]){await p.setViewportSize({width,height});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Parent Nile dashboard overflow at '+width);}
 const attacker=await ctx.newPage();await attacker.goto(github);
 const rejected=await attacker.evaluate(async({url,token})=>{try{const r=await fetch(url+'api/family/nile/me',{credentials:'omit',headers:{Authorization:'Bearer '+token}});const body=await r.json();return r.status===403&&!body.profile;}catch{return true;}},{url:g5,token:result.token});
 assert.equal(rejected,true);
 // Reset through actual parent UI: old Nile bearer ceases to work.
 await j.getByText('Account controls',{exact:true}).click();await j.getByRole('button',{name:'Reset password'}).click();await p.getByLabel('New password (2+ characters)').fill('j2');await p.getByLabel('Confirm password').fill('j2');await p.getByRole('button',{name:'Save password'}).click();await p.getByText('Password saved.').waitFor();
 const revoked=await n.evaluate(async({url,token})=>(await fetch(url+'api/family/nile/me',{credentials:'omit',headers:{Authorization:'Bearer '+token}})).status,{url:g5,token:result.token});
 assert.equal(revoked,401);assert.deepEqual(errors,[]);
 console.log('PASS: real Chromium canonical cross-origin WebCrypto auth, grade and friend isolation, save conflict, family-only events, actual private parent dashboard (six widths), blocked GitHub origin and password-reset bearer revocation.');
}finally{await browser?.close();fs.rmSync(temp,{recursive:true,force:true});}
