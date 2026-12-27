import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { handleFamily } from './backend.mjs';
export function testDb() {
 const sqlite=new DatabaseSync(':memory:');sqlite.exec(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
 const wrapper={ prepare(sql){
   const q=sqlite.prepare(sql);
   return {bind(...args){return {first:async()=>q.get(...args)||null,all:async()=>({results:q.all(...args)}),run:async()=>({meta:{changes:Number(q.run(...args).changes)}})};}};
  },async batch(queries){sqlite.exec('BEGIN');try{const result=[];for(const q of queries)result.push(await q.run());sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 return {sqlite,wrapper};
}
export const testEnv = db=>({FAMILY_DB:db,FAMILY_AUTH_PEPPER:'test-only-secret-for-local-crypto-validation-32-bytes',FAMILY_SETUP_SECRET:'test-only-one-time-parent-setup-code'});
export async function call(env,host,route,body,cookie,ip='192.0.2.1',origin){
 const url='https://'+host+'/api/family/'+route,headers={'CF-Connecting-IP':ip};
 if(cookie)headers.Cookie=cookie;if(body!==undefined){headers.Origin=origin||'https://'+host;headers['Content-Type']='application/json';}
 const res=await handleFamily({request:new Request(url,{method:body===undefined?'GET':'POST',headers,body:body===undefined?undefined:JSON.stringify(body)}),env});
 return {status:res.status,body:await res.json(),cookie:res.headers.get('Set-Cookie')?.split(';')[0],headers:res.headers};
}
if(import.meta.url===new URL(process.argv[1],'file:').href){
 const {wrapper,sqlite}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',g5='g5a.pages.dev',g6='g6f.pages.dev',credential='a'.repeat(64),pw2='b'.repeat(64);
 const g=(...args)=>call(env,...args);
 async function expect(status,...args){const d=await g(...args);assert.equal(d.status,status,JSON.stringify(d));return d;}
 assert.equal((await expect(200,g5,'me')).body.profile,null);
 assert.equal((await expect(200,g5,'challenge?name=Anonymous')).body.salt.length,32);
 assert.equal((await expect(200,g5,'challenge?name=Anonymous')).body.iterations,600000);
 await expect(403,parent,'setup',{credential,setup:'wrong'});
 const owner=await expect(200,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});
 assert(owner.headers.get('Set-Cookie').includes('Secure; HttpOnly; SameSite=Strict'));
 await expect(409,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});
 await expect(403,parent,'parent/target',{grade:5,minutes:25},owner.cookie,'192.0.2.1','https://evil.example');
 await expect(400,g5,'register',{name:'Jimmy',credential});
 await expect(400,g6,'register',{name:'Murad',credential});
 await expect(400,g5,'register',{name:'Gamal',credential});
 for(const grade of [5,6])await expect(200,parent,'parent/password',{grade,credential},owner.cookie);
 const jim=await expect(200,g5,'login',{name:'Jimmy',credential});
 const mur=await expect(200,g6,'login',{name:'Murad',credential});
 const friend=await expect(200,g5,'register',{name:'Test Friend',credential});
 await expect(409,g5,'register',{name:'Test Friend',credential});
 await expect(401,g6,'login',{name:'Test Friend',credential});
 await expect(401,g5,'login',{name:'Jimmy',credential:pw2});
 await expect(404,g5,'parent/dashboard',undefined,jim.cookie);
 await expect(401,parent,'parent/dashboard',undefined,jim.cookie);
 await expect(401,g6,'state?profile=child-5',undefined,jim.cookie);
 await expect(409,g5,'sync',{profile:'child-5',scores:[]},friend.cookie);
 const p='grade-5/english/packs/mid-year-explained.html',scores=[{path:p,question:'nf-1',choice:0,correct:true,topic:'Nonfiction'}];
 await expect(400,g5,'sync',{profile:'child-5',scores:[{...scores[0],path:'grade-6/english/packs/mid-year-explained.html'}]},jim.cookie);
 await expect(200,g5,'sync',{profile:'child-5',scores},jim.cookie);
 await expect(200,g5,'sync',{profile:'child-5',scores:[{...scores[0],correct:false}]},jim.cookie);
 assert.equal((await expect(200,g5,'state?profile=child-5',undefined,jim.cookie)).body.scores[0].correct,1);
 assert.equal((await expect(200,g6,'state?profile=child-6',undefined,mur.cookie)).body.scores.length,0);
 assert.equal((await expect(200,g5,'state?profile='+friend.body.profile.id,undefined,friend.cookie)).body.scores.length,0);
 await expect(200,g5,'sync',{profile:friend.body.profile.id,scores:[{...scores[0],correct:false}]},friend.cookie);
 await expect(200,parent,'parent/target',{grade:5,minutes:45},owner.cookie);
 const assignment=await expect(200,parent,'parent/assign',{grade:5,title:'Read fiction',path:p,due:'2026-12-30',priority:true},owner.cookie);
 assert.equal((await expect(200,g5,'tasks?profile=child-5',undefined,jim.cookie)).body.tasks[0].priority,1);
 assert.equal((await expect(200,g5,'tasks?profile='+friend.body.profile.id,undefined,friend.cookie)).body.tasks.length,0);
 await expect(400,g5,'task-done',{profile:friend.body.profile.id,id:assignment.body.id,done:true},friend.cookie);
 await expect(200,g5,'task-done',{profile:'child-5',id:assignment.body.id,done:true},jim.cookie);
 await expect(200,g5,'activity',{profile:'child-5',path:p},jim.cookie);
 await expect(200,g5,'activity',{profile:'child-5',path:p},jim.cookie);
 await expect(200,g5,'progress',{profile:'child-5',records:[{key:'begoodboy_hub_bookmarks_v1',value:[p]},{key:'science-en-2026:1-1:done',value:true},{key:'begoodboy:grade5-ict-l1',value:{done:{'1':true},stats:{sitting1:{right:2,total:3,minutes:10,date:'2026-12-27'}},privateNote:'DO NOT STORE'}}]},jim.cookie);
 await expect(400,g5,'progress',{profile:'child-5',records:[{key:'science-en-2026:1-1:notes',value:'private note'}]},jim.cookie);
 await expect(409,g5,'progress',{profile:'child-5',records:[]},friend.cookie);
 const pr=(await expect(200,g5,'progress?profile=child-5',undefined,jim.cookie)).body.records;
 assert.equal(pr.length,3);assert.deepEqual(pr.find(x=>x.key==='begoodboy:grade5-ict-l1').value,{done:{'1':true},stats:{sitting1:{right:2,total:3,minutes:10,date:'2026-12-27'}}});
 const dash=(await expect(200,parent,'parent/dashboard',undefined,owner.cookie)).body.children;
 assert.equal(dash.length,2);assert.equal(dash[0].score.total,1);assert.equal(dash[0].seconds,30);assert.equal(dash[0].target,45);assert.equal(dash[0].reading,1);assert.equal(dash[0].binder,1);assert(dash[0].assignments[0].done_at);assert.equal(dash[1].score.total,0);
 for(let i=0;i<8;i++)await expect(401,g5,'login',{name:'Unknown',credential},undefined,'192.0.2.99');
 await expect(429,g5,'login',{name:'Unknown',credential},undefined,'192.0.2.99');
 await expect(200,parent,'parent/password',{grade:5,credential:pw2},owner.cookie);
 await expect(401,g5,'state?profile=child-5',undefined,jim.cookie);
 const newJim=await expect(200,g5,'login',{name:'Jimmy',credential:pw2});
 const newFriend=await expect(200,g5,'password',{profile:friend.body.profile.id,current:credential,credential:pw2},friend.cookie);
 await expect(401,g5,'state?profile='+friend.body.profile.id,undefined,friend.cookie);
 await expect(401,g5,'login',{name:'Test Friend',credential});
 await expect(200,g5,'state?profile='+friend.body.profile.id,undefined,newFriend.cookie);

 assert.equal((await expect(200,g5,'state?profile=child-5',undefined,newJim.cookie)).body.scores[0].correct,1);
 await expect(200,g5,'logout',{},newJim.cookie);
 assert.equal((await expect(200,g5,'me',undefined,newJim.cookie)).body.profile,null);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM family_profiles WHERE role='friend'").get().n,1);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM family_profiles WHERE verifier=?").get(credential).n,0);
 console.log('PASS: setup, reserved names, registration, rate limits, same-origin auth, isolation, scores, targets, tasks, active-time deduplication, reset, logout.');
}
