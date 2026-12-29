import {bonusReady} from './exam-bonus.mjs';
// A deterministic grant is tied to the first accepted scored question for a profile.
// The catalogue is served by the deployment's own trusted ASSETS binding, never a supplied URL.
export const rewardReady=async db=>!!(await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_study_rewards'"));
// Keep the base award and its explicit per-row multiplier separate. Old rows
// have multiplier 1; all new accepted first attempts receive the current policy.
export const scaledRewardReady=async db=>(await db.all('PRAGMA table_info("family_study_rewards")')).some(c=>c.name==='multiplier');
export async function activeRewardMultiplier(db){
 if(!await scaledRewardReady(db)||!await db.first("SELECT name FROM sqlite_master WHERE type='table' AND name='family_study_reward_policy'"))return null;
 if(!await db.first("SELECT name FROM sqlite_master WHERE type='trigger' AND name='family_study_reward_rate_guard'"))return null;
 const row=await db.first('SELECT multiplier FROM family_study_reward_policy WHERE singleton=1');
 return [1,20].includes(row?.multiplier)?row.multiplier:null;
}
export async function studyRewardPolicy(db){const m=await activeRewardMultiplier(db);return m?{firstAttempt:3*m,correctBonus:2*m}:null;}
export async function rewardCatalog(env,url,error){
 try{
  const r=await env.ASSETS.fetch(new URL('/app/family/reward-catalog.json',url.origin));
  if(!r.ok)throw Error(); const d=await r.json();
  if(d.version!==1||!d.scored||typeof d.scored!=='object'||Array.isArray(d.scored))throw Error();
  return d.scored;
 }catch{error(503,'Study reward catalogue unavailable. Your answers remain saved locally; retry when online.');}
}
export function rewardValue(c,s,multiplier){
 if(![1,20].includes(multiplier))return null;
 const section=Object.hasOwn(c,s.path)?c[s.path]:null;
 const q=section&&Object.hasOwn(section,s.question)?section[s.question]:null;
 if(!Array.isArray(q)||q.length!==2||!Number.isInteger(q[0])||q[0]<2||q[0]>100||!Number.isInteger(q[1])||q[1]<0||q[1]>=q[0]||s.choice<0||s.choice>=q[0])return null;
 return {coins:3+(s.choice===q[1]?2:0),multiplier,correct:s.choice===q[1]};
}
export async function rewardReceipt(db,p,sign){
 if(!await rewardReady(db))return null;
 // During a staged migration, old receipts remain readable and valid. Only
 // new reward writes wait for the multiplier column. No existing earned coin
 // or signed proof is changed by the migration.
 const sum=await scaledRewardReady(db)?'coins*multiplier':'coins';
 const row=await db.first('SELECT COALESCE(SUM('+sum+'),0) AS total FROM family_study_rewards WHERE profile_id=?',p.id);
 const bonus=await bonusReady(db)?await db.first('SELECT COALESCE(SUM(coins),0) AS total FROM family_exam_bonuses WHERE profile_id=?',p.id):{total:0};
 const total=row.total+bonus.total;
 return {profile:p.id,grade:p.grade,total,proof:await sign('study-reward-v1:'+p.id+':'+p.grade+':'+total)};
}
export async function validateReceipt(db,p,marker,sign,equal,error){
 if(marker===undefined)return 0;
 if(!marker||typeof marker!=='object'||Array.isArray(marker)||Object.keys(marker).length!==4||marker.profile!==p.id||marker.grade!==p.grade||!Number.isSafeInteger(marker.total)||marker.total<0||marker.total>=1e9||typeof marker.proof!=='string'||!(/^[a-f0-9]{64}$/).test(marker.proof))error(400,'This study reward receipt belongs to a different profile or is damaged.');
 if(!equal(marker.proof,await sign('study-reward-v1:'+p.id+':'+p.grade+':'+marker.total)))error(400,'Invalid study reward receipt.');
 const current=await rewardReceipt(db,p,sign);
 if(!current||marker.total>current.total)error(409,'Study coin history needs reconciliation. Your local save was kept.');
 return marker.total;
}
