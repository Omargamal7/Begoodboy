// Separate block Garden from the My Home garden. Price is charged only by the
// immutable server ledger trigger; never trust a client-provided new balance.
const prices=[0,5000,8000,12000];
const priceSQL="CASE NEW.level WHEN 1 THEN 5000 WHEN 2 THEN 8000 WHEN 3 THEN 12000 END";
const countSQL="(SELECT COUNT(*) FROM family_nile_blockgarden_entitlements WHERE profile_id=p.id)";
const table='family_nile_blockgarden_entitlements';
const marker=d=>d?.all?.house?.blockGardenLevel;
const good=n=>n===undefined||(Number.isInteger(n)&&n>=0&&n<=3);
const present=db=>db.first("SELECT name FROM sqlite_master WHERE type='table' AND name=?",table);
const ready=async db=>(await db.first("SELECT COUNT(*) AS n FROM sqlite_master WHERE (type='table' AND name=?) OR (type='trigger' AND ((name IN ('family_nile_blockgarden_purchase_guard','family_nile_blockgarden_purchase_debit') AND instr(sql,?)>0) OR name IN ('family_nile_blockgarden_entitlement_immutable','family_nile_blockgarden_entitlement_no_delete','family_nile_blockgarden_save_insert_guard','family_nile_blockgarden_save_update_guard')))",table,priceSQL))?.n===7;
const unavailable=error=>error(503,'Block Garden entitlement requires reconciliation. Your save was kept.','BLOCKGARDEN_UNAVAILABLE');
const conflict=(respond,v)=>respond({error:'Block Garden expansion or save conflict. Keep your local copy and load the cloud save.',code:'BLOCKGARDEN_SAVE_CONFLICT',revision:v?.revision||0,updatedAt:v?.updated_at??null},409);
export async function readBlockGardenSave({db,p,site,hash,t,error}){
 const enabled=await ready(db);
 const row=await db.first("SELECT s.revision,s.data,s.updated_at,"+(enabled?countSQL:"0")+" AS tier FROM family_profiles p LEFT JOIN family_nile_saves s ON s.profile_id=p.id WHERE p.id=? AND EXISTS(SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)",p.id,hash,p.id,site,t);
 if(!row)error(401,'Sign in to continue.');
 const data=row.data===null?null:JSON.parse(row.data),n=marker(data);
 if(!good(n)||(n??0)!==row.tier||(!enabled&&await present(db)&&await db.first("SELECT 1 AS n FROM "+table+" WHERE profile_id=?",p.id)))unavailable(error);
 return row.revision===null?{revision:0,data:null,updatedAt:null}:{revision:row.revision,data,updatedAt:row.updated_at};
}
export async function checkBlockGardenSave({db,p,b,respond,error}){
 const n=marker(b.data);if(!good(n))error(400,'Invalid block Garden level.');
 const enabled=await ready(db),current=await db.first("SELECT revision,updated_at,data FROM family_nile_saves WHERE profile_id=?",p.id);
 const hasTable=enabled||await present(db);
 const ledger=hasTable?await db.first("SELECT COUNT(*) AS tier,MAX(CASE WHEN mutation_id=? THEN 1 ELSE 0 END) AS used FROM "+table+" WHERE profile_id=?",b.mutationId,p.id):{tier:0,used:0};
 const old=current?marker(JSON.parse(current.data)):undefined;
 if(!good(old)||(!enabled&&((old??0)>0||ledger.tier>0)))unavailable(error);
 if((n??0)!==ledger.tier||ledger.used)return conflict(respond,current);
 return null;
}
export async function blockGardenExpand({db,p,b,site,hash,t,rate,sign,equal,validateReceipt,error,respond,crossArea}){
 if(Object.keys(b).length!==5||!Object.hasOwn(b,'profile')||!Number.isSafeInteger(b.baseRevision)||b.baseRevision<0||b.baseRevision>=Number.MAX_SAFE_INTEGER||typeof b.mutationId!=='string'||!/^[A-Za-z0-9_-]{8,96}$/.test(b.mutationId)||!Number.isInteger(b.level)||b.level<1||b.level>3)error(400,'Invalid block Garden purchase.');
 const price=prices[b.level];if(b.expectedPrice!==price)error(409,'Block Garden price changed. Reload before buying.','BLOCKGARDEN_PRICE_CHANGED');
 if(!await ready(db))unavailable(error);
 await rate('nile-blockgarden:'+p.id,20,60);
 const live="EXISTS(SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)",guard=[hash,p.id,site,t];
 const state=async()=>{
  const v=await db.first("SELECT s.revision,s.data,s.mutation_id,s.updated_at,"+countSQL+" AS tier,(SELECT mutation_id FROM "+table+" WHERE profile_id=p.id AND level=?) AS purchase_id,(SELECT COUNT(*) FROM "+table+" WHERE profile_id=p.id AND mutation_id=?) AS used FROM family_profiles p LEFT JOIN family_nile_saves s ON s.profile_id=p.id WHERE p.id=? AND "+live,b.level,b.mutationId,p.id,...guard);
  if(!v)error(401,'Sign in to continue.');const data=v.data===null?null:JSON.parse(v.data);
  if(!good(marker(data))||(marker(data)??0)!==v.tier)unavailable(error);
  return {v,data};
 };
 const ack=(v,data,charged)=>respond({ok:true,revision:v.revision,data,updatedAt:v.updated_at,blockGardenLevel:v.tier,charged,alreadyPurchased:charged===0});
 let {v,data}=await state();
 if(v.used&&v.purchase_id!==b.mutationId)return conflict(respond,v);
 if(v.purchase_id&&(v.purchase_id===b.mutationId||v.revision===b.baseRevision))return ack(v,data,0);
 if(!v.revision)error(409,'Sync your existing garden first.','BLOCKGARDEN_SYNC_REQUIRED');
 if(v.revision!==b.baseRevision||v.mutation_id===b.mutationId||b.level!==v.tier+1)return conflict(respond,v);
 const coins=data?.all?.house?.coins;if(!Number.isSafeInteger(coins)||coins<0)error(409,'Sync your current balance first.','BLOCKGARDEN_SYNC_REQUIRED');
 if(coins<price)error(409,'Not enough synced coins.','BLOCKGARDEN_INSUFFICIENT_FUNDS');
 await validateReceipt(db,p,data?.all?.house?.studyCredits,sign,equal,error);
 const size=await db.first("SELECT length(CAST(json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-?,'$.all.house.blockGardenLevel',?) AS BLOB)) AS n FROM family_nile_saves WHERE profile_id=? AND revision=?",price,b.level,p.id,b.baseRevision);
 if(!size)return conflict(respond,(await state()).v);
 if(size.n>524288)error(413,'The expanded save exceeds 512 KiB.','BLOCKGARDEN_SAVE_TOO_LARGE');
 const result=await db.run("INSERT OR IGNORE INTO "+table+"(profile_id,level,mutation_id,base_revision,purchase_revision,purchased_at) SELECT ?,?,?,?,?,? WHERE "+live+" AND (SELECT COUNT(*) FROM "+table+" WHERE profile_id=?)=? AND NOT EXISTS(SELECT 1 FROM "+table+" WHERE profile_id=? AND mutation_id=?) AND EXISTS(SELECT 1 FROM family_nile_saves WHERE profile_id=? AND revision=? AND mutation_id<>? AND json_type(data,'$.all.house.coins')='integer' AND json_extract(data,'$.all.house.coins') BETWEEN ? AND 9007199254740991 AND COALESCE(json_extract(data,'$.all.house.blockGardenLevel'),0)=? AND length(CAST(json_set(data,'$.all.house.coins',json_extract(data,'$.all.house.coins')-?,'$.all.house.blockGardenLevel',?) AS BLOB))<=524288)"+crossArea.sql,p.id,b.level,b.mutationId,b.baseRevision,b.baseRevision+1,t,...guard,p.id,b.level-1,p.id,b.mutationId,p.id,b.baseRevision,b.mutationId,price,b.level-1,price,b.level,...crossArea.params);
 ({v,data}=await state());if(v.purchase_id&&(v.purchase_id===b.mutationId||v.revision===b.baseRevision))return ack(v,data,result.meta.changes>0&&v.purchase_id===b.mutationId?price:0);
 return conflict(respond,v);
}
