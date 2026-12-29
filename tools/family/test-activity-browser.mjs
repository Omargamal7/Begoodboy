import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {handleFamily} from './backend.mjs';
import {testDb,testEnv,call} from './test-api.mjs';
const {chromium}=createRequire(import.meta.url)('playwright');
// Real shared family reader, native interaction and timer, synthetic canonical
// origins + in-memory API. No school answers, production accounts or network.
const source=fs.readFileSync(new URL('../../app/family/family.js',import.meta.url),'utf8');
const parent='begoodboy.pages.dev',hosts={5:'g5a.pages.dev',6:'g6f.pages.dev'};
const pack=g=>'grade-'+g+'/english/packs/mid-year-explained.html';
const catalog={version:1,routes:[pack(5),pack(6)],scored:{}};
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),cred='a'.repeat(64);
const actualNow=Date.now,anchor=Date.UTC(2026,11,29,12),sent=[],errors=[];
let serverNow=anchor,browser;
try{
 Date.now=()=>serverNow;
 const owner=await call(env,parent,'setup',{credential:cred,setup:env.FAMILY_SETUP_SECRET});assert.equal(owner.status,200);
 const logins={};
 for(const grade of [5,6]){
  assert.equal((await call(env,parent,'parent/password',{grade,credential:cred},owner.cookie)).status,200);
  const login=await call(env,hosts[grade],'login',{name:grade===5?'Jimmy':'Murad',credential:cred});assert.equal(login.status,200);logins[grade]=login;
 }
 const friend=await call(env,hosts[5],'register',{name:'Synthetic Friend',credential:cred});assert.equal(friend.status,200);
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']});
 async function pageFor(grade,login){
  const ctx=await browser.newContext({viewport:{width:360,height:640},hasTouch:true,isMobile:true,serviceWorkers:'block'});
  if(login){
   await ctx.addCookies([{name:'__Host-bgb-family',value:login.cookie.split('=')[1],url:'https://'+hosts[grade],httpOnly:true,secure:true,sameSite:'Strict'}]);
   await ctx.addInitScript(profile=>localStorage.setItem('bgb-family:active-v1',JSON.stringify(profile)),login.body.profile);
  }
  await ctx.route('**/*',async route=>{
   const req=route.request(),u=new URL(req.url());if(u.hostname!==hosts[grade])return route.abort();
   if(u.pathname.startsWith('/api/family/')){
    const headers=await req.allHeaders();headers['CF-Connecting-IP']='192.0.2.96';
    const response=await handleFamily({request:new Request(req.url(),{method:req.method(),headers,body:req.postData()||undefined}),env});
    if(u.pathname==='/api/family/activity')sent.push({grade,body:req.postDataJSON(),status:response.status});
    return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())});
   }
   if(u.pathname==='/app/family/family.js')return route.fulfill({contentType:'application/javascript',body:source});
   if(u.pathname==='/app/family/catalog.json')return route.fulfill({json:catalog});
   if(req.isNavigationRequest())return route.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><script src="/app/family/family.js" data-family-mode="g'+grade+'"></script><main><button id="study" style="height:48px">Synthetic study interaction</button></main>'});
   return route.fulfill({status:404});
  });
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.clock.install({time:new Date(anchor)});
  async function visit(rel){
   await p.goto('https://'+hosts[grade]+'/'+rel);
   await p.locator('#study').waitFor();
   if(login)await p.getByText('Cloud profile ready.').waitFor();
   else await p.getByText('Guest study works now.',{exact:false}).waitFor();
  }
  async function tick({tap=true,expect=null,advance=31000}={}){
   const before=sent.length;
   if(tap)await p.locator('#study').tap();
   await p.clock.fastForward(advance);
   if(expect){
    const stop=actualNow()+3000;while(sent.length===before&&actualNow()<stop)await new Promise(r=>setTimeout(r,30));
    assert.equal(sent.length,before+1,expect);
    assert.deepEqual(sent.at(-1),{grade,body:{profile:'child-'+grade,path:expect},status:200});
   }else{
    await new Promise(r=>setTimeout(r,150));assert.equal(sent.length,before,'ineligible time ping');
   }
  }
  return {ctx,p,visit,tick};
 }
 function rows(grade){return sqlite.prepare("SELECT path,bucket FROM family_activity WHERE profile_id=? ORDER BY bucket").all('child-'+grade);}
 for(const grade of [5,6]){
  const c=await pageFor(grade,logins[grade]),route=pack(grade);
  await c.visit(route.slice(0,-5));await c.tick({expect:route});assert.equal(rows(grade).length,1);
  // Same server 30-second bucket, another real page-local timer: no double-count.
  await c.visit(route);await c.tick({expect:route});assert.equal(rows(grade).length,1);
  serverNow+=30000;await c.tick({expect:route});assert.equal(rows(grade).length,2);
  // Last interaction old: no activity even though visible and authenticated.
  await c.tick({tap:false,advance:121000});assert.equal(rows(grade).length,2);
  await c.p.evaluate(()=>Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}));
  await c.tick();await c.p.evaluate(()=>delete document.hidden);
  await c.ctx.setOffline(true);await c.tick();await c.ctx.setOffline(false);
  await c.visit(pack(grade===5?6:5).slice(0,-5));await c.tick();
  await c.visit('grade-'+grade+'/english/packs/not-in-catalog');await c.tick();
  await c.visit('');await c.tick();
  serverNow+=30000;const hash='grade'+grade+'-english-grammar';await c.visit('#'+hash);await c.tick({expect:'binder:'+hash});
  assert.equal(rows(grade).length,3);assert.equal(rows(grade).at(-1).path,'binder:'+hash);
  await c.ctx.close();
  const guest=await pageFor(grade,null);await guest.visit(route.slice(0,-5));await guest.tick();await guest.ctx.close();
 }
 const guestFriend=await pageFor(5,friend);await guestFriend.visit(pack(5).slice(0,-5));await guestFriend.tick();await guestFriend.ctx.close();
 // No score, reward or cross-child activity writes. Dashboard sums true rows.
 const dashboard=await call(env,parent,'parent/dashboard',undefined,owner.cookie);assert.equal(dashboard.status,200);
 assert.deepEqual(dashboard.body.children.map(c=>[c.grade,c.seconds,c.score.total]),[[5,90,0],[6,90,0]]);
 assert.deepEqual(errors,[]);console.log('PASS native Study Hub clock: clean/.html both grades, same-bucket dedup, visible recent interaction only, idle/hidden/offline/guest/friend/wrong grade/unlisted/root denied, Binder preserved, real API/dashboard 90s each, no scores.');
}finally{Date.now=actualNow;await browser?.close();}
