import {readZooSave,checkZooSave,zooAction,reservedZooMutation} from './nile-zoo.mjs';
import {readBlockGardenSave,checkBlockGardenSave,blockGardenExpand} from './nile-blockgarden.mjs';
import {readGardenSave,checkGardenSave,gardenExpand} from './nile-garden.mjs';
import {readRearSave,checkRearSave,rearExpand} from './nile-rear.mjs';
import {readLeftSave,checkLeftSave,leftExpand} from './nile-left.mjs';
import {examAction,examEnrollment} from './exam-bonus.mjs';
import {rewardReceipt,validateReceipt} from './study-rewards.mjs';
// Canonical Nile City origin ONLY. No cookie, parent session, or third-party
// origin can authenticate here. The existing family profile verifier is shared.
export const NILE_ORIGIN='https://nilecity.pages.dev';
export const NILE_MAX_BYTES=512*1024;
export const NILE_BODY_BYTES=NILE_MAX_BYTES+4096;
export const nileCors={
  'Access-Control-Allow-Origin':NILE_ORIGIN,
  'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers':'Authorization, Content-Type',
  'Access-Control-Max-Age':'600',
  'Cross-Origin-Resource-Policy':'cross-origin',
  'Vary':'Origin'
};
const tokenRx=/^[a-f0-9]{64}$/;
const idRx=/^[A-Za-z0-9_-]{8,96}$/;
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const kinds=['lesson','game','clubhouse'];
function cleanEvent(e,fail){
  if(!plain(e)||typeof e.id!=='string'||!idRx.test(e.id)||!kinds.includes(e.kind)||
    typeof e.action!=='string'||!/^[a-z][a-z0-9-]{0,47}$/.test(e.action)||
    typeof e.code!=='string'||!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/.test(e.code)||
    typeof e.label!=='string'||!e.label.trim()||e.label.length>120||/[\u0000-\u001f\u007f]/.test(e.label))fail(400,'Invalid Nile City activity.');
  const scored=e.correct!==undefined||e.total!==undefined;
  if(scored&&(!Number.isInteger(e.correct)||!Number.isInteger(e.total)||e.correct<0||e.total<e.correct||e.total>10000))fail(400,'Invalid Nile City score.');
  return {id:e.id,kind:e.kind,action:e.action,code:e.code,label:e.label.trim(),correct:scored?e.correct:null,total:scored?e.total:null};
}
export async function nileDashboard(db,id,day){
  try{
    const ready=await db.first("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name IN ('family_nile_events','family_nile_saves')");
    if(ready?.n!==2)return {available:false};
    const [summary,recent,save]=await Promise.all([
      db.all('SELECT kind,COUNT(*) AS total,SUM(CASE WHEN day=? THEN 1 ELSE 0 END) AS today FROM family_nile_events WHERE profile_id=? GROUP BY kind',day,id),
      db.all('SELECT kind,action,code,label,correct,total,recorded_at FROM family_nile_events WHERE profile_id=? ORDER BY recorded_at DESC,event_id DESC LIMIT 12',id),
      db.first('SELECT revision,updated_at FROM family_nile_saves WHERE profile_id=?',id)
    ]);
    const today={lesson:0,game:0,clubhouse:0},totals={...today};
    for(const row of summary)if(kinds.includes(row.kind)){today[row.kind]=row.today;totals[row.kind]=row.total;}
    return {available:true,today,totals,recent:recent.map(r=>({kind:r.kind,action:r.action,code:r.code,label:r.label,correct:r.correct,total:r.total,recordedAt:r.recorded_at})),save:save?{revision:save.revision,updatedAt:save.updated_at}:null};
  }catch{
    // Old Study Hub dashboard remains useful before the additive migration.
    return {available:false};
  }
}
export async function nileRevoke(db,id){
  // Missing additive table during a staged deployment means there were no Nile
  // sessions to revoke. All existing migrations and Study Hub auth stay usable.
  const ready=await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_nile_sessions'");
  return ready?[db.stmt('DELETE FROM family_nile_sessions WHERE profile_id=?',id)]:[];
}
export async function handleNile({req,url,route,site,db,t,ip,env,rate,salt,canonical,authenticate,registerFriend,profilePublic,random,digest,jsonBody,respond,error,own,isoDay,sign,equal}) {
  const method=req.method,action=route.slice('nile/'.length);
  if(method==='GET'&&action==='challenge'){
    await rate('challenge:'+ip,90);const n=canonical(url.searchParams.get('name'));
    return respond({salt:await salt(site,n),iterations:600000,version:1});
  }
  async function newSession(p){
    if(!p||p.grade!==site||!['child','friend'].includes(p.role))error(401,'Name or password is incorrect.');
    const token=random(),expires=t+7*86400,hash=await digest(token);
    // Password changes revoke sessions transactionally. The conditional insert
    // also closes the race if login verification preceded a password reset.
    const result=await db.batch([
      db.stmt('DELETE FROM family_nile_sessions WHERE expires<=?',t),
      db.stmt('DELETE FROM family_rate WHERE expires<=?',t),
      db.stmt('INSERT INTO family_nile_sessions(digest,profile_id,site,expires) SELECT ?,id,grade,? FROM family_profiles WHERE id=? AND grade=? AND verifier=? AND role IN (\'child\',\'friend\')',hash,expires,p.id,site,p.verifier)
    ]);
    if(result.at(-1)?.meta?.changes!==1)error(401,'Name or password is incorrect.');
    return respond({profile:profilePublic(p),token,expires});
  }
  if(method==='POST'&&(action==='login'||action==='register')){
    // Don't create a friend profile before the Nile schema is ready.
    if(!await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_nile_sessions'"))error(503,'Nile City cloud saves are temporarily unavailable. Local play still works.');
    const b=await jsonBody(req);
    const p=action==='login'?await authenticate(b):await registerFriend(b);
    return newSession(p);
  }
  // Only a Nile bearer token can authenticate here; ignore any Cookie header.
  const header=req.headers.get('Authorization')||'',token=header.startsWith('Bearer ')?header.slice(7):'';
  if(!tokenRx.test(token))error(401,'Sign in to continue.');
  const hash=await digest(token);
  const p=await db.first('SELECT p.*,s.expires AS session_expires FROM family_nile_sessions s JOIN family_profiles p ON p.id=s.profile_id WHERE s.digest=? AND s.site=? AND s.expires>? AND p.grade=? AND p.role IN (\'child\',\'friend\')',hash,site,t,site);
  if(!p)error(401,'Sign in to continue.');
  if(method==='GET'&&action==='exam/enrollment')return respond(await examEnrollment({db,env,p,site,profile:url.searchParams.get('profile'),error,t}));
  if(method==='POST'&&['exam/answer','exam/claim','exam/status'].includes(action))return respond(await examAction({db,env,p,b:await jsonBody(req),action:action.split('/').at(-1),channel:'nile',sessionHash:hash,site,t,error,sign,rate,receipt:rewardReceipt}));
  if(method==='GET'&&action==='me')return respond({profile:profilePublic(p),expires:p.session_expires});
  if(method==='POST'&&action==='logout'){
    const b=await jsonBody(req);own(p,b.profile);
    await db.run('DELETE FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=?',hash,p.id,site);
    return respond({ok:true});
  }
  if(method==='GET'&&action==='rewards'){
    own(p,url.searchParams.get('profile'));const receipt=await rewardReceipt(db,p,sign);return respond({available:!!receipt,receipt});
  }
  if(method==='POST'&&action==='rewards/validate'){
    const b=await jsonBody(req);own(p,b.profile);
    if(!Object.hasOwn(b,'receipt'))error(400,'Missing study reward receipt.');
    const total=await validateReceipt(db,p,b.receipt,sign,equal,error);
    const existing=await db.first("SELECT COALESCE(json_extract(data,'$.all.house.studyCredits.total'),0) AS applied FROM family_nile_saves WHERE profile_id=?",p.id);
    if(total<(existing?.applied??0))error(409,'This backup predates the cloud Study Hub coin history. Your current progress was kept.');
    return respond({ok:true,total});
  }
  if(method==='GET'&&action==='save'){
    own(p,url.searchParams.get('profile'));
    await readGardenSave({db,p,site,hash,t,error});
    await readRearSave({db,p,site,hash,t,error});
    await readLeftSave({db,p,site,hash,t,error});
    await readBlockGardenSave({db,p,site,hash,t,error});
    return respond(await readZooSave({db,p,site,hash,t,error}));
  }
  if((method==='GET'&&action==='zoo/status')||(method==='POST'&&['zoo/start','zoo/open','zoo/collect'].includes(action))){
    const b=method==='GET'?{profile:url.searchParams.get('profile')}:await jsonBody(req);own(p,b.profile);
    if(action==='zoo/collect'||action==='zoo/open'){
      await readGardenSave({db,p,site,hash,t,error});await readRearSave({db,p,site,hash,t,error});await readLeftSave({db,p,site,hash,t,error});await readBlockGardenSave({db,p,site,hash,t,error});
    }
    return await zooAction({db,p,b,action:action.split('/')[1],site,hash,t,isoDay,rate,random,error,respond,sign,equal,validateReceipt});
  }
  if(method==='POST'&&['garden-expand','rear-expand','left-expand','blockgarden-expand'].includes(action)){
    const b=await jsonBody(req);own(p,b.profile);
    if(reservedZooMutation(b.mutationId))error(400,'Reserved Zoo reward mutation identifier.');
    const area=action.split('-')[0];
    // Each independently owned room still shares the same accepted cloud save.
    // Reject reusing an earlier mutation ID across entitlement types.
    const crossArea={sql:'',params:[]};
    for(const other of ['garden','rear','left','blockgarden'].filter(v=>v!==area)){
      // The names are derived only from this fixed allowlist, never the request.
      const table='family_nile_'+other+'_entitlements';
      if(await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name=?",table)){
        const prior=other==='blockgarden'?await db.first("SELECT mutation_id FROM "+table+" WHERE profile_id=? AND mutation_id=?",p.id,b.mutationId):await db.first("SELECT mutation_id FROM "+table+" WHERE profile_id=?",p.id);
        if(prior?.mutation_id===b.mutationId)error(409,'This expansion mutation identifier is already in use.',area.toUpperCase()+'_SAVE_CONFLICT');
        // Repeat the guard inside the conditional INSERT, not merely before
        // other awaits. A competing purchase and later ordinary save could
        // otherwise reuse this ID while advancing to the requested revision.
        crossArea.sql+=" AND NOT EXISTS(SELECT 1 FROM "+table+" WHERE profile_id=? AND mutation_id=?)";
        crossArea.params.push(p.id,b.mutationId);
      }else{
        // The garden-only schema is supported. Referencing an absent table
        // would fail SQL preparation; instead refuse the write if an additive
        // migration creates that table before this statement runs.
        crossArea.sql+=" AND NOT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name=?)";
        crossArea.params.push(table);
      }
    }
    await readGardenSave({db,p,site,hash,t,error});
    await readRearSave({db,p,site,hash,t,error});
    await readLeftSave({db,p,site,hash,t,error});
    await readBlockGardenSave({db,p,site,hash,t,error});
    await readZooSave({db,p,site,hash,t,error});
    const handlers={garden:gardenExpand,rear:rearExpand,left:leftExpand,blockgarden:blockGardenExpand};
    return await handlers[area]({db,p,b,site,hash,t,rate,sign,equal,validateReceipt,error,respond,crossArea});
  }
  if(method==='POST'&&action==='save'){
    const b=await jsonBody(req,NILE_BODY_BYTES);own(p,b.profile);
    const data=b.data;
    if(!Number.isSafeInteger(b.baseRevision)||b.baseRevision<0||b.baseRevision>=Number.MAX_SAFE_INTEGER||
       typeof b.mutationId!=='string'||!idRx.test(b.mutationId)||reservedZooMutation(b.mutationId)||!plain(data)||data.version!==1||
       !Object.hasOwn(data,'core')||(data.core!==null&&!plain(data.core))||!plain(data.all)||
       Object.keys(data).length!==3)error(400,'Invalid Nile City save.');
    const gardenConflict=await checkGardenSave({db,p,b,respond,error});if(gardenConflict)return gardenConflict;
    const rearConflict=await checkRearSave({db,p,b,respond,error});if(rearConflict)return rearConflict;
    const leftConflict=await checkLeftSave({db,p,b,respond,error});if(leftConflict)return leftConflict;
    const blockConflict=await checkBlockGardenSave({db,p,b,respond,error});if(blockConflict)return blockConflict;
    const zooConflict=await checkZooSave({db,p,b,respond,error});if(zooConflict)return zooConflict;
    const applied=await validateReceipt(db,p,data.all?.house?.studyCredits,sign,equal,error);
    const encoded=JSON.stringify(data);
    if(new TextEncoder().encode(encoded).byteLength>NILE_MAX_BYTES)error(413,'Nile City save exceeds 512 KiB. Keep or export your local save.');
    await rate('nile-save:'+p.id,120,60);
    // One conditional statement performs the optimistic concurrency check in
    // SQLite itself; no read-then-blind replacement, and no cross-account row.
    // Guard mutation against a session revoked after its initial lookup.
    const live="EXISTS (SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)";
    const guard=[hash,p.id,site,t];
    const next=b.baseRevision+1;
    let result;
    try{result=b.baseRevision===0
      ? await db.run('INSERT OR IGNORE INTO family_nile_saves(profile_id,revision,data,mutation_id,updated_at) SELECT ?,1,?,?,? WHERE '+live,p.id,encoded,b.mutationId,t,...guard)
      : await db.run("UPDATE family_nile_saves SET revision=?,data=?,mutation_id=?,updated_at=? WHERE profile_id=? AND revision=? AND mutation_id<>? AND COALESCE(json_extract(data,'$.all.house.studyCredits.total'),0)<=? AND "+live,next,encoded,b.mutationId,t,p.id,b.baseRevision,b.mutationId,applied,...guard);;}catch(e){
      const conflict=await checkGardenSave({db,p,b,respond,error});if(conflict)return conflict;
      const rearConflict=await checkRearSave({db,p,b,respond,error});if(rearConflict)return rearConflict;
      const leftConflict=await checkLeftSave({db,p,b,respond,error});if(leftConflict)return leftConflict;
      const blockConflict=await checkBlockGardenSave({db,p,b,respond,error});if(blockConflict)return blockConflict;
      const zooConflict=await checkZooSave({db,p,b,respond,error});if(zooConflict)return zooConflict;throw e;
    }
    if(result.meta.changes===1)return respond({ok:true,revision:next,updatedAt:t});
    const active=await db.first('SELECT digest FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?',...guard);
    if(!active)error(401,'Sign in to continue.');
    const v=await db.first('SELECT revision,data,mutation_id,updated_at FROM family_nile_saves WHERE profile_id=?',p.id);
    // Same exact mutation retry receives the original result, including time.
    if(v&&v.revision===next&&v.mutation_id===b.mutationId&&v.data===encoded)return respond({ok:true,revision:v.revision,updatedAt:v.updated_at});
    return respond({error:'This Nile City profile has a newer save. Keep your local copy and choose how to resolve the conflict.',revision:v?.revision||0,updatedAt:v?.updated_at??null},409);
  }
  if(method==='POST'&&action==='events'){
    const b=await jsonBody(req);own(p,b.profile);
    if(!Array.isArray(b.events)||b.events.length>20)error(400,'Invalid Nile City activity batch.');
    const events=b.events.map(e=>cleanEvent(e,error));
    // Friends get their own cloud saves, not family-monitoring telemetry.
    if(p.role!=='child')return respond({ok:true,accepted:0,tracked:false});
    await rate('nile-events:'+p.id,60,60);
    const day=isoDay(t),q=events.map(e=>db.stmt('INSERT OR IGNORE INTO family_nile_events(profile_id,event_id,kind,action,code,label,correct,total,recorded_at,day) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)',p.id,e.id,e.kind,e.action,e.code,e.label,e.correct,e.total,t,day,hash,p.id,site,t));
    if(q.length){
      await db.batch(q);
      if(!await db.first('SELECT digest FROM family_nile_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?',hash,p.id,site,t))error(401,'Sign in to continue.');
    }
    return respond({ok:true,accepted:q.length,tracked:true});
  }
  error(404,'Not found.');
}
