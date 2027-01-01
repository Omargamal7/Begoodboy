// Fixed-price virtual expansion. Existing earned coin balances are client-
// managed; this endpoint authenticates a transaction, not the earning model.
export const REAR_PRICE=150000;
const idRx=/^[A-Za-z0-9_-]{8,96}$/;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const marker=d=>plain(d?.all?.house)&&Object.hasOwn(d.all.house,'homeRearExpansion')?d.all.house.homeRearExpansion:undefined;
export const rearReady=async db=>(await db.first("SELECT COUNT(*) AS n FROM sqlite_master WHERE (type='table' AND name='family_nile_rear_entitlements') OR (type='trigger' AND ((name='family_nile_rear_purchase_guard' AND instr(sql,'BETWEEN 150000 AND 9007199254740991')>0 AND instr(sql,')-150000,')>0) OR (name='family_nile_rear_purchase_debit' AND instr(sql,')-150000,')>0) OR name IN ('family_nile_rear_entitlement_immutable','family_nile_rear_entitlement_no_delete','family_nile_rear_save_insert_guard','family_nile_rear_save_update_guard')))"))?.n===7;
const getEntitlement=(db,id)=>db.first('SELECT mutation_id,base_revision,purchase_revision,purchased_at FROM family_nile_rear_entitlements WHERE profile_id=?',id);
export function rearSaveConflict(respond,v){
 return respond({error:'This save conflicts with the permanent rear expansion. Keep your local copy and load the cloud save before resolving.',code:'REAR_ENTITLEMENT_CONFLICT',revision:v?.revision||0,updatedAt:v?.updated_at??null},409);
}
export async function readRearSave({db,p,site,hash,t,error}){
 const ready=await rearReady(db);
 const live="EXISTS(SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)";
 // Using a left join against the profile distinguishes no save from a revoked
 // session, and reads marker/entitlement consistently even during purchase.
 const extra=ready?',e.mutation_id AS rear_mutation_id':'';
 const join=ready?' LEFT JOIN family_nile_rear_entitlements e ON e.profile_id=p.id':'';
 const row=await db.first("SELECT s.revision,s.data,s.updated_at"+extra+" FROM family_profiles p LEFT JOIN family_nile_saves s ON s.profile_id=p.id"+join+" WHERE p.id=? AND "+live,p.id,hash,p.id,site,t);
 if(!row)error(401,'Sign in to continue.');
 const data=row.data===null?null:JSON.parse(row.data),flag=marker(data);
 if(ready?(flag===true)!==!!row.rear_mutation_id:flag===true)error(503,'Rear entitlement requires reconciliation. Your current save was kept.','REAR_UNAVAILABLE');
 if(!ready){
  const exists=await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_nile_rear_entitlements'");
  if(exists&&await getEntitlement(db,p.id))error(503,'Rear entitlement requires reconciliation. Your current save was kept.','REAR_UNAVAILABLE');
 }
 return row.revision===null?{revision:0,data:null,updatedAt:null}:{revision:row.revision,data,updatedAt:row.updated_at};
}
export async function checkRearSave({db,p,b,respond,error}){
 const flag=marker(b.data),ready=await rearReady(db),entitled=ready?await getEntitlement(db,p.id):null;
 if(flag!==undefined&&typeof flag!=='boolean')error(400,'Invalid rear expansion marker.');
 if(!ready){
  // Migration may be absent (legacy ordinary saves work) or partially missing.
  // Never let a previously purchased marker vanish during a schema rollback.
  const current=await db.first("SELECT json_type(data,'$.all.house.homeRearExpansion') AS marker FROM family_nile_saves WHERE profile_id=?",p.id);
  const exists=await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_nile_rear_entitlements'");
  if(current?.marker==='true'||(exists&&await getEntitlement(db,p.id)))error(503,'Rear entitlement requires reconciliation. Your current save was kept.','REAR_UNAVAILABLE');
 }
 if((flag===true)!==!!entitled||entitled?.mutation_id===b.mutationId){
  const v=await db.first('SELECT revision,updated_at FROM family_nile_saves WHERE profile_id=?',p.id);
  return rearSaveConflict(respond,v);
 }
 return null;
}
export async function rearExpand({db,p,b,site,hash,t,rate,sign,equal,validateReceipt,error,respond,crossArea}){
 if(Object.keys(b).length!==4||!Object.hasOwn(b,'profile')||!Object.hasOwn(b,'baseRevision')||!Object.hasOwn(b,'mutationId')||!Object.hasOwn(b,'expectedPrice')||
    !Number.isSafeInteger(b.baseRevision)||b.baseRevision<0||b.baseRevision>=Number.MAX_SAFE_INTEGER||typeof b.mutationId!=='string'||!idRx.test(b.mutationId))error(400,'Invalid rear purchase.');
 if(b.expectedPrice!==REAR_PRICE)error(409,'The room price changed. Reload before purchase.','REAR_PRICE_CHANGED');
 if(!await rearReady(db))error(503,'Rear expansion is not available yet. Your existing home is unchanged.','REAR_UNAVAILABLE');
 await rate('nile-rear:'+p.id,20,60);
 const live="EXISTS(SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)",guard=[hash,p.id,site,t];
 // Read save and monotonic entitlement within the same SQLite statement.
 const readState=async()=>{
  const row=await db.first("SELECT s.revision,s.data,s.mutation_id,s.updated_at,e.mutation_id AS rear_mutation_id,e.base_revision AS rear_base_revision,e.purchase_revision,e.purchased_at FROM family_profiles p LEFT JOIN family_nile_saves s ON s.profile_id=p.id LEFT JOIN family_nile_rear_entitlements e ON e.profile_id=p.id WHERE p.id=? AND "+live,p.id,...guard);
  if(!row)error(401,'Sign in to continue.');
  return {v:row.revision===null?null:{revision:row.revision,data:row.data,mutation_id:row.mutation_id,updated_at:row.updated_at},e:row.rear_mutation_id===null?null:{mutation_id:row.rear_mutation_id,base_revision:row.rear_base_revision,purchase_revision:row.purchase_revision,purchased_at:row.purchased_at}};
 };
 const stale=v=>respond({error:'This Nile City profile has a newer save. Keep your local copy and load the cloud save before buying.',code:'REAR_SAVE_CONFLICT',revision:v?.revision||0,updatedAt:v?.updated_at??null},409);
 const owned=(v,e,charged)=>{
  const data=JSON.parse(v.data);
  if(marker(data)!==true||!e||v.revision<e.purchase_revision)error(503,'Rear entitlement requires reconciliation. Your coins were kept.','REAR_UNAVAILABLE');
  return respond({ok:true,revision:v.revision,data,updatedAt:v.updated_at,rearExpanded:true,charged,alreadyPurchased:charged===0,purchaseRevision:e.purchase_revision});
 };
 let {v,e}=await readState();
 if(e&&(e.mutation_id===b.mutationId||v?.revision===b.baseRevision)){
  if(!v)error(503,'Rear entitlement requires reconciliation.','REAR_UNAVAILABLE');
  return owned(v,e,0);
 }
 if(!v)error(409,'Save your current Nile City progress to the cloud before buying the rear expansion.','REAR_SYNC_REQUIRED');
 if(v.revision!==b.baseRevision)return stale(v);
 if(e) return stale(v);
 if(v.mutation_id===b.mutationId)error(409,'This mutation identifier is already in use.','REAR_SAVE_CONFLICT');
 const data=JSON.parse(v.data),coins=data?.all?.house?.coins;
 if(marker(data)!==undefined&&marker(data)!==false)return rearSaveConflict(respond,v);
 if(!Number.isSafeInteger(coins)||coins<0)error(409,'The cloud coin balance is unavailable. Save your current home progress first.','REAR_SYNC_REQUIRED');
 if(coins<REAR_PRICE)error(409,'You need 150,000 coins for this rear expansion.','REAR_INSUFFICIENT_FUNDS');
 // Preserve and verify existing signed Study Hub receipt, never reissue or
 // rewrite it; absent legacy receipt remains valid as before.
 await validateReceipt(db,p,data?.all?.house?.studyCredits,sign,equal,error);
 const next=b.baseRevision+1;
 // A purchase may add a few bytes to a maximal 512KiB envelope. Check the
 // actual SQLite JSON transform before charging; the same predicate is in
 // the atomic statement and immutable table guard.
 const size=await db.first("SELECT length(CAST(json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-150000,'$.all.house.homeRearExpansion',json('true')) AS BLOB)) AS n FROM family_nile_saves WHERE profile_id=? AND revision=?",p.id,b.baseRevision);
 if(!size){const current=await readState();if(current.e?.mutation_id===b.mutationId&&current.v)return owned(current.v,current.e,0);return stale(current.v);}
 if(size.n>524288)error(413,'The new rear would exceed the 512 KiB cloud save limit. Keep your local copy and make room before buying.','REAR_SAVE_TOO_LARGE');
 // One statement: conditional entitlement insert + SQL trigger debit and CAS.
 // A stale save, revoked bearer or simultaneous purchase selects no row.
 const result=await db.run("INSERT OR IGNORE INTO family_nile_rear_entitlements(profile_id,mutation_id,base_revision,purchase_revision,purchased_at) SELECT ?,?,?,?,? WHERE "+live+" AND NOT EXISTS(SELECT 1 FROM family_nile_rear_entitlements WHERE profile_id=?) AND EXISTS(SELECT 1 FROM family_nile_saves WHERE profile_id=? AND revision=? AND mutation_id<>? AND json_type(data,'$.all.house.coins')='integer' AND json_extract(data,'$.all.house.coins') BETWEEN ? AND 9007199254740991 AND COALESCE(json_type(data,'$.all.house.homeRearExpansion'),'missing') IN ('missing','false') AND length(CAST(json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-150000,'$.all.house.homeRearExpansion',json('true')) AS BLOB))<=524288)"+crossArea.sql,p.id,b.mutationId,b.baseRevision,next,t,...guard,p.id,p.id,b.baseRevision,b.mutationId,REAR_PRICE,...crossArea.params);
 ({v,e}=await readState());
 if(e&&v&&(e.mutation_id===b.mutationId||v.revision===b.baseRevision))return owned(v,e,result.meta.changes>0&&e.mutation_id===b.mutationId?REAR_PRICE:0);
 if(e||v?.revision!==b.baseRevision)return stale(v);
 error(409,'The cloud rear purchase precondition changed. No coins were charged.','REAR_SAVE_CONFLICT');
}
