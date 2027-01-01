// Server-authoritative free Zoo reward. One choice per level, two daily runs.
// No client-supplied outcome, points, date authority, stake or paid replay.
const table='family_nile_zoo_runs',prefix='zooReward_';
export const ZOO_ITEMS=Object.freeze(['paw-print','leaf-badge','safari-compass','feather-pin']);
const grandItem='golden-star';
const names=['insert_guard','transition_guard','claim_credit','run_no_delete','save_insert_guard','save_update_guard'];
const totalSQL="(SELECT COALESCE(SUM(awarded),0) FROM family_nile_zoo_runs WHERE profile_id=p.id)";
const marker=d=>d?.all?.house?.zooRewardTotal;
const good=n=>n===undefined||(Number.isSafeInteger(n)&&n>=0);
const live="EXISTS(SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)";
const present=db=>db.first("SELECT name FROM sqlite_master WHERE type='table' AND name=?",table);
const ready=async db=>(await db.first("SELECT COUNT(*) AS n FROM sqlite_master WHERE (type='table' AND name=? AND instr(sql,'run BETWEEN 1 AND 2')>0 AND instr(sql,'awarded BETWEEN 0 AND 1900')>0 AND instr(sql,'credit_version INTEGER NOT NULL DEFAULT 0')>0) OR (type='trigger' AND name IN ("+names.map(()=>'?').join(',')+"))",table,...names.map(n=>'family_nile_zoo_'+n)))?.n===7;
const unavailable=error=>error(503,'Daily Zoo bonus temporarily unavailable. Your coins are unchanged.','ZOO_UNAVAILABLE');
const markerConflict=(respond,v)=>respond({error:'This save conflicts with collected Zoo bonuses. Keep the local copy and load your cloud save.',code:'ZOO_REWARD_CONFLICT',revision:v?.revision||0,updatedAt:v?.updated_at??null},409);
export const reservedZooMutation=id=>typeof id==='string'&&id.startsWith(prefix);
export async function readZooSave({db,p,site,hash,t,error}){
 const enabled=await ready(db);
 const row=await db.first("SELECT s.revision,s.data,s.updated_at,"+(enabled?totalSQL:"0")+" AS total FROM family_profiles p LEFT JOIN family_nile_saves s ON s.profile_id=p.id WHERE p.id=? AND "+live,p.id,hash,p.id,site,t);
 if(!row)error(401,'Sign in to continue.');
 const data=row.data===null?null:JSON.parse(row.data),n=marker(data);
 if(!good(n)||(n??0)!==row.total||(!enabled&&await present(db)&&await db.first("SELECT 1 FROM "+table+" WHERE profile_id=? AND credit_version>0",p.id)))unavailable(error);
 return row.revision===null?{revision:0,data:null,updatedAt:null}:{revision:row.revision,data,updatedAt:row.updated_at};
}
export async function checkZooSave({db,p,b,respond,error}){
 const n=marker(b.data);if(!good(n))error(400,'Invalid Zoo reward marker.');
 const enabled=await ready(db),current=await db.first("SELECT revision,updated_at,data FROM family_nile_saves WHERE profile_id=?",p.id);
 const ledger=(enabled||await present(db))?await db.first("SELECT COALESCE(SUM(awarded),0) AS total,COUNT(CASE WHEN credit_version>0 THEN 1 END) AS claims FROM "+table+" WHERE profile_id=?",p.id):{total:0,claims:0};
 const old=current?marker(JSON.parse(current.data)):undefined;
 if(!good(old)||(!enabled&&((old??0)>0||ledger.claims>0)))unavailable(error);
 if((n??0)!==ledger.total)return markerConflict(respond,current);
 return null;
}
const exact=(b,keys)=>Object.keys(b).length===keys.length&&keys.every(k=>Object.hasOwn(b,k));
const items=s=>JSON.parse(s);
const unique=a=>[...new Set(a)].sort();
// Secret per-run seed (never returned), keyed outcomes stable across lost ACKs.
// Rejection sampling eliminates modulo bias; independent keeper/reward domains.
async function draw(sign,seed,level,domain,n){
 for(let i=0;i<32;i++){const h=await sign('zoo-v1:'+seed+':'+level+':'+domain+':'+i);const v=parseInt(h.slice(0,8),16),lim=2**32-2**32%n;if(v<lim)return v%n}
 throw Error('Zoo random draw unavailable');
}
export async function zooOutcome(sign,seed,level,door){
 const keeper=await draw(sign,seed,level,'keeper',5);
 if(door===keeper)return {door,kind:'keeper'};
 if(level===10)return {door,kind:'grand',coins:1000,item:grandItem};
 const reward=await draw(sign,seed,level,'safe-'+door,6);
 return reward===0?{door,kind:'coins',coins:50}:reward===1?{door,kind:'coins',coins:100}:{door,kind:'collectible',item:ZOO_ITEMS[reward-2]};
}
export async function zooAction({db,p,b,action,site,hash,t,isoDay,random,rate,error,respond,sign,equal,validateReceipt}){
 const day=isoDay(t),guard=[hash,p.id,site,t];
 if(!await ready(db))return action==='status'?respond({available:false}):unavailable(error);
 const read=async(run=null)=>{
  const row=await db.first("SELECT z.*,s.revision,s.data,s.updated_at,"+totalSQL+" AS total,(SELECT COUNT(*) FROM "+table+" WHERE profile_id=p.id AND day=?) AS used FROM family_profiles p LEFT JOIN "+table+" z ON z.profile_id=p.id AND z.day=? AND z.run="+(run===null?"(SELECT MAX(run) FROM "+table+" WHERE profile_id=p.id AND day=?)":"?")+" LEFT JOIN family_nile_saves s ON s.profile_id=p.id WHERE p.id=? AND "+live,day,day,run??day,p.id,...guard);
  if(!row)error(401,'Sign in to continue.');
  const data=row.data===null?null:JSON.parse(row.data),m=marker(data);
  if(!good(m)||(m??0)!==row.total)unavailable(error);
  return {r:row.run===null?null:row,used:row.used,save:{revision:row.revision??0,data,updatedAt:row.updated_at??null},total:row.total};
 };
 async function publicState(s,withSave=false,credited=0){
  const r=s.r,rows=await db.all("SELECT DISTINCT j.value AS item FROM "+table+" z,json_each(z.awarded_items) j WHERE z.profile_id=? AND z.credit_version>0 AND "+live,p.id,...guard);
  const gallery=unique(rows.map(x=>x.item).filter(x=>ZOO_ITEMS.includes(x)||x===grandItem));
  return respond({available:true,day,walletRevision:s.save.revision,runsUsed:s.used,run:r?.run??0,version:r?.version??0,level:r?.level??0,state:r?.state??'ready',pending:r?.pending??0,pendingItems:r?items(r.pending_items):[],history:r?items(r.history):[],checkpoint:r?Math.floor(Math.min(r.level,9)/3)*3:0,awarded:r?.awarded??0,awardedItems:r?items(r.awarded_items):[],gallery,total:s.total,...(withSave?{...s.save,credited}: {})});
 }
 if(action==='status')return publicState(await read());
 if(b.day!==day)error(409,'A new Cairo day has started. Refresh Zoo.','ZOO_DAY_CHANGED');
 if(!Number.isInteger(b.run)||b.run<1||b.run>2)error(400,'Invalid Zoo run.');
 await rate('nile-zoo:'+p.id,60,60);
 const changed=()=>error(409,'Your Zoo run changed in another tab. Refresh to continue.','ZOO_ROUND_CHANGED');
 if(action==='start'){
  if(!exact(b,['profile','day','run']))error(400,'Invalid Zoo start.');
  const s=await read();
  if(s.r?.run===b.run)return publicState(s);
  if(s.used!==b.run-1||s.r?.state==='active')changed();
  // Guard predecessor inside the write too. A stale parallel start cannot create run 3.
  await db.run("INSERT OR IGNORE INTO "+table+"(profile_id,day,run,seed) SELECT ?,?,?,? WHERE "+live+" AND (?=1 OR EXISTS(SELECT 1 FROM "+table+" WHERE profile_id=? AND day=? AND run=1 AND state<>'active'))",p.id,day,b.run,random(),...guard,b.run,p.id,day);
  return publicState(await read());
 }
 if(!Number.isInteger(b.version)||b.version<0||b.version>11||!Number.isSafeInteger(b.baseRevision)||b.baseRevision<1||b.baseRevision>=Number.MAX_SAFE_INTEGER)error(400,'Invalid Zoo version or save revision.');
 let s=await read(b.run),r=s.r;if(!r)changed();
 const closed=()=>r.state==='banked'||r.state==='grand';
 if(action==='open'){
  if(!exact(b,['profile','day','run','version','door','baseRevision'])||!Number.isInteger(b.door)||b.door<0||b.door>4)error(400,'Invalid Zoo door.');
  if(r.version!==b.version||r.state!=='active'){
   const previous=items(r.history)[b.version];
   if(previous?.door===b.door)return publicState(s,closed()||r.credit_version>b.version);
   changed();
  }
  const nextLevel=r.level+1,outcome=await zooOutcome(sign,r.seed,nextLevel,b.door),history=JSON.stringify([...items(r.history),outcome]);
  if(outcome.kind==='grand'){
   // Reaching level 10 auto-secures both pending rewards and the grand prize.
   return await secure('grand',nextLevel,r.pending+1000,unique([...items(r.pending_items),grandItem]),history);
  }
  if(outcome.kind!=='keeper'&&[3,6,9].includes(nextLevel)){
   return await secure('active',nextLevel,r.pending+(outcome.coins??0),unique([...items(r.pending_items),...(outcome.item?[outcome.item]:[])]),history);
  }
  const busted=outcome.kind==='keeper',pending=busted?0:r.pending+(outcome.coins??0),pendingItems=busted?[]:unique([...items(r.pending_items),...(outcome.item?[outcome.item]:[])]);
  const result=await db.run("UPDATE "+table+" SET level=?,version=version+1,state=?,pending=?,pending_items=?,history=? WHERE profile_id=? AND day=? AND run=? AND state='active' AND version=? AND "+live,busted?r.level:nextLevel,busted?'keeper':'active',pending,JSON.stringify(pendingItems),history,p.id,day,b.run,b.version,...guard);
  s=await read(b.run);r=s.r;
  if(result.meta.changes!==1&&items(r.history)[b.version]?.door!==b.door)changed();
  return publicState(s,closed()||r.credit_version>b.version);
 }
 if(action!=='collect'||!exact(b,['profile','day','run','version','baseRevision']))error(400,'Invalid Zoo collect.');
 if(closed())return publicState(s,true);
 if(r.state!=='active'||r.version!==b.version||r.level<1)changed();
 return await secure('banked',r.level,r.pending,items(r.pending_items),r.history);
 async function secure(status,level,amount,awardedItems,history){
  if(s.save.revision!==b.baseRevision)error(409,'Sync your latest coins before collecting.','ZOO_SAVE_CONFLICT');
  const coins=s.save.data?.all?.house?.coins;
  if(!Number.isSafeInteger(coins)||coins<0||coins>Number.MAX_SAFE_INTEGER-amount)error(409,'Sync a valid coin balance before collecting.','ZOO_SAVE_CONFLICT');
  await validateReceipt(db,p,s.save.data?.all?.house?.studyCredits,sign,equal,error);
  // One accepted-save CAS and daily-state CAS; trigger credits coins and total
  // with no negative balance changes. No reveal if level 10 cannot bank safely.
  const result=await db.run("UPDATE "+table+" SET state=?,level=?,version=version+1,credit_version=version+1,pending=0,pending_items='[]',awarded=awarded+?,awarded_items=?,history=?,base_revision=?,claimed_at=? WHERE profile_id=? AND day=? AND run=? AND state='active' AND version=? AND EXISTS(SELECT 1 FROM family_nile_saves WHERE profile_id=? AND revision=? AND json_type(data,'$.all.house.coins')='integer' AND json_extract(data,'$.all.house.coins') BETWEEN 0 AND 9007199254740991-? AND length(CAST(json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')+?,'$.all.house.zooRewardTotal',COALESCE(json_extract(data,'$.all.house.zooRewardTotal'),0)+?) AS BLOB))<=524288) AND "+live,status,level,amount,JSON.stringify(unique([...items(r.awarded_items),...awardedItems])),history,b.baseRevision,t,p.id,day,b.run,b.version,p.id,b.baseRevision,amount,amount,amount,...guard);
  s=await read(b.run);r=s.r;if(result.meta.changes===1)return publicState(s,true,amount);
  if(action==='open'&&items(r.history)[b.version]?.door===b.door&&r.credit_version>b.version)return publicState(s,true,0);
  if(action==='collect'&&closed())return publicState(s,true,0);
  if(r.state==='keeper'||r.version!==b.version)changed();
  error(409,'Zoo bonus not collected yet. Sync and try again.','ZOO_SAVE_CONFLICT');
 }
}
