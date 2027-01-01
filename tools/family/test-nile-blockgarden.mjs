import assert from 'node:assert/strict';
import fs from 'node:fs';
import {testDb,testEnv,call} from './test-api.mjs';
import {handleFamily} from './backend.mjs';
import {NILE_ORIGIN} from './nile.mjs';
import {GARDEN_PRICE} from './nile-garden.mjs';
const {sqlite,wrapper}=testDb(),env=testEnv(wrapper),parent='begoodboy.pages.dev',g5='g5a.pages.dev',g6='g6f.pages.dev',credential='a'.repeat(64);
const now=Math.floor(Date.now()/1000);
const owner=await call(env,parent,'setup',{credential,setup:env.FAMILY_SETUP_SECRET});
for(const grade of [5,6])assert.equal((await call(env,parent,'parent/password',{grade,credential},owner.cookie)).status,200);
async function nile(host,route,b,token,origin=NILE_ORIGIN){
 const headers={Origin:origin,'CF-Connecting-IP':'192.0.2.51','Sec-Fetch-Site':'cross-site'};
 if(token)headers.Authorization='Bearer '+token;if(b!==undefined)headers['Content-Type']='application/json';
 const res=await handleFamily({request:new Request('https://'+host+'/api/family/nile/'+route,{method:b===undefined?'GET':'POST',headers,body:b===undefined?undefined:JSON.stringify(b)}),env});
 return {status:res.status,body:await res.json()};
}
async function expect(status,promise,code){const r=await promise;assert.equal(r.status,status,JSON.stringify(r.body));if(code)assert.equal(r.body.code,code,JSON.stringify(r.body));return r.body;}
const j=(await expect(200,nile(g5,'login',{name:'Jimmy',credential}))).token,m=(await expect(200,nile(g6,'login',{name:'Murad',credential}))).token;
const friend=await expect(200,nile(g5,'register',{name:'Synthetic Garden Friend',credential})),f=friend.token,fid=friend.profile.id;
const otherFriend=await expect(200,nile(g6,'register',{name:'Other Synthetic Friend',credential})),of=otherFriend.token,ofid=otherFriend.profile.id;
const save=(host,token,profile,baseRevision,mutationId,data)=>nile(host,'save',{profile,baseRevision,mutationId,data},token);
const buy=(host,token,profile,baseRevision,mutationId,area,expectedPrice=area==='rear'?50000:20000)=>nile(host,area+'-expand',{profile,baseRevision,mutationId,...(area==='garden'?(GARDEN_PRICE===12000?{}:{expectedPrice:GARDEN_PRICE}):{expectedPrice})},token);
const get=(host,token,profile)=>expect(200,nile(host,'save?profile='+profile,undefined,token));
const envelope=(coins,extras={})=>({version:1,core:{v:2,coins:37,legacy:'keep'},all:{house:{coins,items:{sofa:1},legacy:'unchanged',...extras},packs:{science:{done:true}},other:[1,2,3]}});


const blockBuy=(h,t,p,r,m,l,price=[0,5000,8000,12000][l])=>nile(h,'blockgarden-expand',{profile:p,baseRevision:r,mutationId:m,level:l,expectedPrice:price},t);
const oldPut={'garden:0,0,0':'grass','garden:9,9,3':'stone','garden:5,5,0':'chicken','garden:7,7,0':'lotus'};
const old=envelope(25000,{put:oldPut,own:{grass:8,stone:4,chicken:1,lotus:1}});
await expect(200,save(g5,j,'child-5',0,'block-old-save',old));
await expect(503,blockBuy(g5,j,'child-5',1,'block-no-migration',1),'BLOCKGARDEN_UNAVAILABLE');
await expect(409,save(g5,j,'child-5',1,'forged-tier-one',envelope(25000,{blockGardenLevel:1})),'BLOCKGARDEN_SAVE_CONFLICT');
assert.deepEqual((await get(g5,j,'child-5')).data,old);
const sql=fs.readFileSync(new URL('./nile-blockgarden-migration.sql',import.meta.url),'utf8');sqlite.exec(sql);sqlite.exec(sql);
assert.deepEqual((await get(g5,j,'child-5')).data,old);
for(const area of ['garden','rear','left'])sqlite.exec(fs.readFileSync(new URL('./nile-'+area+'-migration.sql',import.meta.url),'utf8'));
sqlite.exec(fs.readFileSync(new URL('./nile-garden-price-v2-migration.sql',import.meta.url),'utf8'));
await expect(409,blockBuy(g5,j,'child-5',1,'skip-level-2',2),'BLOCKGARDEN_SAVE_CONFLICT');
await expect(409,blockBuy(g5,j,'child-5',1,'stale-quote-1',1,4999),'BLOCKGARDEN_PRICE_CHANGED');
await expect(401,blockBuy(g5,null,'child-5',1,'missing-auth',1));
const rowsBefore=sqlite.prepare('SELECT * FROM family_study_rewards').all();
let rev=1,coins=25000;
for(let level=1;level<=3;level++){
 const id='purchase-block-'+level,price=[0,5000,8000,12000][level];
 const ack=await expect(200,blockBuy(g5,j,'child-5',rev,id,level));
 coins-=price;rev++;assert.equal(ack.charged,price);assert.equal(ack.revision,rev);assert.equal(ack.data.all.house.coins,coins);assert.equal(ack.data.all.house.blockGardenLevel,level);assert.deepEqual(ack.data.all.house.put,oldPut);assert.deepEqual(ack.data.all.house.own,old.all.house.own);
 assert.equal((await expect(200,blockBuy(g5,j,'child-5',rev-1,id,level))).charged,0);
 const cached=structuredClone(ack.data);delete cached.all.house.blockGardenLevel;
 await expect(409,save(g5,j,'child-5',rev,'cached-downgrade-'+level,cached),'BLOCKGARDEN_SAVE_CONFLICT');
 await expect(409,save(g5,j,'child-5',rev,id,ack.data),'BLOCKGARDEN_SAVE_CONFLICT');
 if(level<3)await expect(409,blockBuy(g5,j,'child-5',rev,id,level+1),'BLOCKGARDEN_SAVE_CONFLICT');
 if(level===3){ack.data.all.house.put['garden:15,15,0']='grass';await expect(200,save(g5,j,'child-5',rev,'normal-wide-save',ack.data));rev++;}
}
const paid=await get(g5,j,'child-5');
assert.equal(paid.data.all.house.coins,0);assert.equal(paid.data.all.house.put['garden:15,15,0'],'grass');
assert.deepEqual(sqlite.prepare('SELECT * FROM family_study_rewards').all(),rowsBefore);
await expect(409,buy(g5,j,'child-5',rev,'purchase-block-1','rear'),'REAR_SAVE_CONFLICT');
sqlite.exec('DROP TRIGGER family_nile_blockgarden_purchase_debit');
await expect(503,nile(g5,'save?profile=child-5',undefined,j),'BLOCKGARDEN_UNAVAILABLE');
await expect(503,save(g5,j,'child-5',rev,'partial-tier-save',paid.data),'BLOCKGARDEN_UNAVAILABLE');
sqlite.exec(sql);assert.deepEqual(await get(g5,j,'child-5'),paid);
assert.throws(()=>sqlite.prepare('DELETE FROM family_nile_blockgarden_entitlements WHERE profile_id=?').run('child-5'));
await expect(200,save(g6,m,'child-6',0,'g6-poor-old',envelope(4999,{put:oldPut})));
await expect(409,blockBuy(g6,m,'child-6',1,'g6-too-poor',1),'BLOCKGARDEN_INSUFFICIENT_FUNDS');
await expect(200,save(g6,m,'child-6',1,'g6-rich-old',envelope(75000,{put:oldPut})));
const mm=(await expect(200,nile(g6,'login',{name:'Murad',credential}))).token;
const race=await Promise.all([blockBuy(g6,m,'child-6',2,'g6-race-one',1),blockBuy(g6,mm,'child-6',2,'g6-race-two',1)]);
assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
const g6paid=await get(g6,m,'child-6');assert.equal(g6paid.data.all.house.coins,70000);
assert.equal((await expect(200,buy(g6,m,'child-6',3,'g6-rear-after','rear'))).charged,50000);
await expect(409,blockBuy(g6,m,'child-6',4,'g6-rear-after',2),'BLOCKGARDEN_SAVE_CONFLICT');
assert.equal((await expect(200,blockBuy(g6,m,'child-6',4,'g6-block-two',2))).charged,8000);
assert.equal((await get(g6,m,'child-6')).data.all.house.coins,12000);
assert.equal((await get(g5,f,fid)).data,null);
console.log('PASS block Garden exact tiers, ordered atomic debits, historical retry, old cached save refusal, opaque coords/ownership, partial migration, grade/friend isolation, existing rear transaction and rewards untouched');
// Reproduce delayed preflight + unrelated purchase + intervening ordinary save
// advancing to a predicted revision, in BOTH directions across block Garden.
for(const [target,source] of [['rear','blockgarden'],['blockgarden','left']]){
 const fresh=await expect(200,nile(g5,'register',{name:'Synthetic Block Race '+target,credential})),id=fresh.profile.id,token=fresh.token,mut='block-cross-'+target;
 await expect(200,save(g5,token,id,0,'block-race-setup-'+target,envelope(200000)));
 const purchase=(area,rev)=>area==='blockgarden'?blockBuy(g5,token,id,rev,mut,1):buy(g5,token,id,rev,mut,area);
 const prepare=wrapper.prepare.bind(wrapper);let injected=false,postSave;
 const query='SELECT mutation_id FROM family_nile_'+source+'_entitlements WHERE profile_id=?'+(source==='blockgarden'?' AND mutation_id=?':'');
 wrapper.prepare=q=>{const prepared=prepare(q);return {bind(...args){const st=prepared.bind(...args);return {...st,first:async()=>{
  const result=await st.first();
  if(!injected&&q===query&&args[0]===id){
   injected=true;const ack=await expect(200,purchase(source,1));
   await expect(200,save(g5,token,id,2,'block-after-race-'+target,ack.data));postSave=await get(g5,token,id);
  }
  return result;
 }}}}};
 try{await expect(409,purchase(target,3),target.toUpperCase()+'_SAVE_CONFLICT')}finally{wrapper.prepare=prepare}
 assert(injected);assert.deepEqual(await get(g5,token,id),postSave);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM family_nile_'+target+'_entitlements WHERE profile_id=?').get(id).n,0);
 console.log('PASS historical cross-area interleaving',source,'→',target);
}
