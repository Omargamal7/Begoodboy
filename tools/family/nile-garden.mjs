// Fixed-price virtual expansion. Existing earned coin balances are client-
// managed; this endpoint authenticates a transaction, not the earning model.
export const GARDEN_PRICE=120000;
const idRx=/^[A-Za-z0-9_-]{8,96}$/;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const marker=d=>plain(d?.all?.house)&&Object.hasOwn(d.all.house,'homeGardenExpansion')?d.all.house.homeGardenExpansion:undefined;
const schemaHasPrice=async (db,price)=>(await db.first(`SELECT COUNT(*) AS n FROM sqlite_master WHERE (type='table' AND name='family_nile_garden_entitlements') OR (type='trigger' AND ((name='family_nile_garden_purchase_guard' AND instr(sql,'BETWEEN ${price} AND 9007199254740991')>0 AND instr(sql,')-${price},')>0) OR (name='family_nile_garden_purchase_debit' AND instr(sql,')-${price},')>0) OR name IN ('family_nile_garden_entitlement_immutable','family_nile_garden_entitlement_no_delete','family_nile_garden_save_insert_guard','family_nile_garden_save_update_guard')))`))?.n===7;
export const gardenReady=async db=>await schemaHasPrice(db,120000)||await schemaHasPrice(db,12000);
const getEntitlement=(db,id)=>db.first('SELECT mutation_id,base_revision,purchase_revision,purchased_at FROM family_nile_garden_entitlements WHERE profile_id=?',id);
export function gardenSaveConflict(respond,v){
 return respond({error:'This save conflicts with the permanent garden expansion. Keep your local copy and load the cloud save before resolving.',code:'GARDEN_ENTITLEMENT_CONFLICT',revision:v?.revision||0,updatedAt:v?.updated_at??null},409);
}
export async function readGardenSave({db,p,site,hash,t,error}){
 const ready=await gardenReady(db);
 const live="EXISTS(SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)";
 // Using a left join against the profile distinguishes no save from a revoked
 // session, and reads marker/entitlement consistently even during purchase.
 const extra=ready?',e.mutation_id AS garden_mutation_id':'';
 const join=ready?' LEFT JOIN family_nile_garden_entitlements e ON e.profile_id=p.id':'';
 const row=await db.first("SELECT s.revision,s.data,s.updated_at"+extra+" FROM family_profiles p LEFT JOIN family_nile_saves s ON s.profile_id=p.id"+join+" WHERE p.id=? AND "+live,p.id,hash,p.id,site,t);
 if(!row)error(401,'Sign in to continue.');
 const data=row.data===null?null:JSON.parse(row.data),flag=marker(data);
 if(ready?(flag===true)!==!!row.garden_mutation_id:flag===true)error(503,'Garden entitlement requires reconciliation. Your current save was kept.','GARDEN_UNAVAILABLE');
 if(!ready){
  const exists=await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_nile_garden_entitlements'");
  if(exists&&await getEntitlement(db,p.id))error(503,'Garden entitlement requires reconciliation. Your current save was kept.','GARDEN_UNAVAILABLE');
 }
 return row.revision===null?{revision:0,data:null,updatedAt:null}:{revision:row.revision,data,updatedAt:row.updated_at};
}
export async function checkGardenSave({db,p,b,respond,error}){
 const flag=marker(b.data),ready=await gardenReady(db),entitled=ready?await getEntitlement(db,p.id):null;
 if(flag!==undefined&&typeof flag!=='boolean')error(400,'Invalid garden expansion marker.');
 if(!ready){
  // Migration may be absent (legacy ordinary saves work) or partially missing.
  // Never let a previously purchased marker vanish during a schema rollback.
  const current=await db.first("SELECT json_type(data,'$.all.house.homeGardenExpansion') AS marker FROM family_nile_saves WHERE profile_id=?",p.id);
  const exists=await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_nile_garden_entitlements'");
  if(current?.marker==='true'||(exists&&await getEntitlement(db,p.id)))error(503,'Garden entitlement requires reconciliation. Your current save was kept.','GARDEN_UNAVAILABLE');
 }
 if((flag===true)!==!!entitled||entitled?.mutation_id===b.mutationId){
  const v=await db.first('SELECT revision,updated_at FROM family_nile_saves WHERE profile_id=?',p.id);
  return gardenSaveConflict(respond,v);
 }
 return null;
}
export async function gardenExpand({db,p,b,site,hash,t,rate,sign,equal,validateReceipt,error,respond,crossArea}){
 if(![3,4].includes(Object.keys(b).length)||Object.keys(b).some(k=>!['profile','baseRevision','mutationId','expectedPrice'].includes(k))||!Object.hasOwn(b,'profile')||!Object.hasOwn(b,'baseRevision')||!Object.hasOwn(b,'mutationId')||
    !Number.isSafeInteger(b.baseRevision)||b.baseRevision<0||b.baseRevision>=Number.MAX_SAFE_INTEGER||typeof b.mutationId!=='string'||!idRx.test(b.mutationId))error(400,'Invalid garden purchase.');
 if(!await schemaHasPrice(db,GARDEN_PRICE))error(503,'Garden expansion is not available yet. Your existing home is unchanged.','GARDEN_UNAVAILABLE');
 if(b.expectedPrice!==GARDEN_PRICE)error(409,'Garden price changed. Reload Nile City before purchasing.','GARDEN_PRICE_CHANGED');
 await rate('nile-garden:'+p.id,20,60);
 const live="EXISTS(SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)",guard=[hash,p.id,site,t];
 // Read save and monotonic entitlement within the same SQLite statement.
 const readState=async()=>{
  const row=await db.first("SELECT s.revision,s.data,s.mutation_id,s.updated_at,e.mutation_id AS garden_mutation_id,e.base_revision AS garden_base_revision,e.purchase_revision,e.purchased_at FROM family_profiles p LEFT JOIN family_nile_saves s ON s.profile_id=p.id LEFT JOIN family_nile_garden_entitlements e ON e.profile_id=p.id WHERE p.id=? AND "+live,p.id,...guard);
  if(!row)error(401,'Sign in to continue.');
  return {v:row.revision===null?null:{revision:row.revision,data:row.data,mutation_id:row.mutation_id,updated_at:row.updated_at},e:row.garden_mutation_id===null?null:{mutation_id:row.garden_mutation_id,base_revision:row.garden_base_revision,purchase_revision:row.purchase_revision,purchased_at:row.purchased_at}};
 };
 const stale=v=>respond({error:'This Nile City profile has a newer save. Keep your local copy and load the cloud save before buying.',code:'GARDEN_SAVE_CONFLICT',revision:v?.revision||0,updatedAt:v?.updated_at??null},409);
 const owned=(v,e,charged)=>{
  const data=JSON.parse(v.data);
  if(marker(data)!==true||!e||v.revision<e.purchase_revision)error(503,'Garden entitlement requires reconciliation. Your coins were kept.','GARDEN_UNAVAILABLE');
  return respond({ok:true,revision:v.revision,data,updatedAt:v.updated_at,gardenExpanded:true,charged,alreadyPurchased:charged===0,purchaseRevision:e.purchase_revision});
 };
 let {v,e}=await readState();
 if(e&&(e.mutation_id===b.mutationId||v?.revision===b.baseRevision)){
  if(!v)error(503,'Garden entitlement requires reconciliation.','GARDEN_UNAVAILABLE');
  return owned(v,e,0);
 }
 if(!v)error(409,'Save your current Nile City progress to the cloud before buying the garden expansion.','GARDEN_SYNC_REQUIRED');
 if(v.revision!==b.baseRevision)return stale(v);
 if(e) return stale(v);
 if(v.mutation_id===b.mutationId)error(409,'This mutation identifier is already in use.','GARDEN_SAVE_CONFLICT');
 const data=JSON.parse(v.data),coins=data?.all?.house?.coins;
 if(marker(data)!==undefined&&marker(data)!==false)return gardenSaveConflict(respond,v);
 if(!Number.isSafeInteger(coins)||coins<0)error(409,'The cloud coin balance is unavailable. Save your current home progress first.','GARDEN_SYNC_REQUIRED');
 if(coins<GARDEN_PRICE)error(409,'You need 120,000 coins for this garden expansion.','GARDEN_INSUFFICIENT_FUNDS');
 // Preserve and verify existing signed Study Hub receipt, never reissue or
 // rewrite it; absent legacy receipt remains valid as before.
 await validateReceipt(db,p,data?.all?.house?.studyCredits,sign,equal,error);
 const next=b.baseRevision+1;
 // A purchase may add a few bytes to a maximal 512KiB envelope. Check the
 // actual SQLite JSON transform before charging; the same predicate is in
 // the atomic statement and immutable table guard.
 const size=await db.first("SELECT length(CAST(json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-120000,'$.all.house.homeGardenExpansion',json('true')) AS BLOB)) AS n FROM family_nile_saves WHERE profile_id=? AND revision=?",p.id,b.baseRevision);
 if(!size){const current=await readState();if(current.e?.mutation_id===b.mutationId&&current.v)return owned(current.v,current.e,0);return stale(current.v);}
 if(size.n>524288)error(413,'The new garden would exceed the 512 KiB cloud save limit. Keep your local copy and make room before buying.','GARDEN_SAVE_TOO_LARGE');
 // One statement: conditional entitlement insert + SQL trigger debit and CAS.
 // A stale save, revoked bearer or simultaneous purchase selects no row.
 const result=await db.run("INSERT OR IGNORE INTO family_nile_garden_entitlements(profile_id,mutation_id,base_revision,purchase_revision,purchased_at) SELECT ?,?,?,?,? WHERE "+live+" AND NOT EXISTS(SELECT 1 FROM family_nile_garden_entitlements WHERE profile_id=?) AND EXISTS(SELECT 1 FROM family_nile_saves WHERE profile_id=? AND revision=? AND mutation_id<>? AND json_type(data,'$.all.house.coins')='integer' AND json_extract(data,'$.all.house.coins') BETWEEN ? AND 9007199254740991 AND COALESCE(json_type(data,'$.all.house.homeGardenExpansion'),'missing') IN ('missing','false') AND length(CAST(json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-120000,'$.all.house.homeGardenExpansion',json('true')) AS BLOB))<=524288)"+crossArea.sql,p.id,b.mutationId,b.baseRevision,next,t,...guard,p.id,p.id,b.baseRevision,b.mutationId,GARDEN_PRICE,...crossArea.params);
 ({v,e}=await readState());
 if(e&&v&&(e.mutation_id===b.mutationId||v.revision===b.baseRevision))return owned(v,e,result.meta.changes>0&&e.mutation_id===b.mutationId?GARDEN_PRICE:0);
 if(e||v?.revision!==b.baseRevision)return stale(v);
 error(409,'The cloud garden purchase precondition changed. No coins were charged.','GARDEN_SAVE_CONFLICT');
}
