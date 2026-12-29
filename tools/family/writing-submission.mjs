// Private one-active-submission workflow. Never awards coins or records rubric approval.
export const WRITING_MAX_BYTES=450*1024, WRITING_MAX_B64=614400, WRITING_MAX_PAGES=3;
export const WRITING_BODY_LIMIT=WRITING_MAX_B64*WRITING_MAX_PAGES+1024;
const idPattern=/^[a-f0-9]{32}$/;
const fields='id,status,submitted_at AS submittedAt,reviewed_at AS reviewedAt,feedback,page_count AS pageCount';
const visible=row=>row?{...row,hasPhoto:true}:null;
const validId=x=>typeof x==='string'&&idPattern.test(x);
// Browser canvas exports JPEG; bounded structural marker/scan screening, not entropy decode.
// No original file metadata is requested, and no HTML/SVG/PDF is served.
export function validWritingJpeg(s){
 if(typeof s!=='string'||s.length<16||s.length>WRITING_MAX_B64||s.length%4||/[^A-Za-z0-9+/=]/.test(s))return false;
 const pad=s.endsWith('==')?2:s.endsWith('=')?1:0;
 if(s.length/4*3-pad>WRITING_MAX_BYTES||s.indexOf('=')!==(pad?s.length-pad:-1))return false;
 let h;
 try{
  h=atob(s);
  const tail=atob(s.slice(-8));
  if(btoa(tail)!==s.slice(-8)||tail.charCodeAt(tail.length-2)!==255||tail.charCodeAt(tail.length-1)!==217)return false;
 }catch{return false;}
 if(h.charCodeAt(0)!==255||h.charCodeAt(1)!==216)return false;
 let i=2,frame=false,scan=false,components=0;
 while(i<h.length){
  if(h.charCodeAt(i++)!==255)return false;
  while(h.charCodeAt(i)===255)i++;
  const m=h.charCodeAt(i++);
  if(m===0xd9)return frame&&scan&&i===h.length;
  if(m===0xd8||m===0||m===1||(m>=0xd0&&m<=0xd7))return false;
  const l=h.charCodeAt(i)*256+h.charCodeAt(i+1);
  if(!Number.isFinite(l)||l<2||i+l>h.length)return false;
  if(m===0xc0||m===0xc1||m===0xc2){
   const height=h.charCodeAt(i+3)*256+h.charCodeAt(i+4),width=h.charCodeAt(i+5)*256+h.charCodeAt(i+6);
   components=h.charCodeAt(i+7);
   if(frame||h.charCodeAt(i+2)!==8||components<1||components>4||l!==8+3*components||width<1||height<1||width>4096||height>4096)return false;
   frame=true;
  }
  if(m===0xda){
   const n=h.charCodeAt(i+2);
   if(!frame||n<1||n>components||l!==6+2*n)return false;
   i+=l;
   // Native search skips stuffed entropy bytes and restart markers in one pass.
   const nextMarker=/\xff+(?=[^\xff\x00\xd0-\xd7])/g;nextMarker.lastIndex=i;
   const next=nextMarker.exec(h);
   if(!next||next.index<=i)return false;
   let k=i,entropy=false;
   while(k<next.index){
    if(h.charCodeAt(k++)!==255){entropy=true;break;}
    while(h.charCodeAt(k)===255)k++;
    const b=h.charCodeAt(k++);
    if(b===0){entropy=true;break;}
    if(b<0xd0||b>0xd7)return false;
   }
   if(!entropy)return false;
   scan=true;i=next.index;
  }else i+=l;
 }
 return false;
}
const validText=x=>typeof x==='string'&&x.trim().length>=1&&x.length<=4000&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(x);
const sqlState='SELECT '+fields+" FROM family_writing_submissions WHERE profile_id='child-5'";
export async function writingAction({req,url,route,p,site,db,t,rate,ip,error,jsonBody,response,sessionHash}){
 const isParent=route.startsWith('parent/');
 if(isParent?site!==0||p.role!=='parent'||p.id!=='parent':site!==5||p.role!=='child'||p.id!=='child-5')error(403,'This private writing task is not assigned to this profile.');
 const action=route.split('/').at(-1);
 const activeGuard="EXISTS(SELECT 1 FROM family_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?)";
 const guardArgs=[sessionHash,p.id,site,t];
 const state=async()=>({submission:visible(await db.first(sqlState+' AND '+activeGuard,...guardArgs))});
 if(req.method==='GET'&&action==='status')return response(await state());
 if(req.method==='GET'&&action==='photo'){
  const id=url.searchParams.get('id'),page=Number(url.searchParams.get('page')||'1');
  if(!validId(id)||!Number.isInteger(page)||page<1||page>WRITING_MAX_PAGES)error(400,'Invalid photo.');
  await rate('writing-photo:'+p.id+':'+ip,60,600);
  const row=await db.first("SELECT f.jpeg_base64 FROM family_writing_photos f JOIN family_writing_submissions w ON w.id=f.submission_id WHERE w.profile_id='child-5' AND w.id=? AND f.page=? AND "+activeGuard,id,page,...guardArgs);
  if(!row)error(404,'This photo is no longer available.');
  const decoded=atob(row.jpeg_base64),data=new Uint8Array(decoded.length);for(let i=0;i<decoded.length;i++)data[i]=decoded.charCodeAt(i);
  return new Response(data,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; sandbox"}});
 }
 if(req.method==='POST'&&action==='submit'&&!isParent){
  await rate('writing-submit:'+p.id+':'+ip,10,3600);
  const b=await jsonBody(req,WRITING_BODY_LIMIT);
  if(!validId(b.requestId)||!(b.expectedPreviousId===null||validId(b.expectedPreviousId))||!Array.isArray(b.photos)||b.photos.length<1||b.photos.length>WRITING_MAX_PAGES||Object.keys(b).some(k=>!['requestId','expectedPreviousId','photos'].includes(k)))error(400,'Choose one to three JPEG photos.');
  if(b.photos.some(x=>typeof x==='string'&&x.length>WRITING_MAX_B64))error(413,'Each photo must be 450 KB or smaller.');
  if(!b.photos.every(validWritingJpeg))error(400,'Choose clear JPEG photos, no larger than 4096 pixels.');
  const current=(await state()).submission;
  if(current?.id===b.requestId)return response({submission:current});
  if(current?.status==='pending')error(409,'Your previous writing is still waiting for review.');
  if((current?.id??null)!==b.expectedPreviousId)error(409,'Writing was updated. Refresh before submitting again.');
  if(await db.first('SELECT id FROM family_writing_requests WHERE id=?',b.requestId))error(409,'This submission was already replaced. Refresh before submitting again.');
  if((await db.first("SELECT COUNT(*) AS n FROM family_writing_requests WHERE profile_id='child-5'")).n>=256)error(429,'Writing submission limit reached. Ask your parent.');
  try{
   // NOT NULL fails the whole D1 batch if predecessor or live session changed.
   // Unique permanent bounded replay ids prevent an old retry from recreating a retired id.
   const predecessor="((? IS NULL AND NOT EXISTS(SELECT 1 FROM family_writing_submissions WHERE profile_id='child-5')) OR EXISTS(SELECT 1 FROM family_writing_submissions WHERE profile_id='child-5' AND id=? AND status='reviewed'))";
   const statements=[db.stmt("INSERT INTO family_writing_requests(id,profile_id,submitted_at) VALUES(?,CASE WHEN "+predecessor+" AND "+activeGuard+" THEN 'child-5' ELSE NULL END,?)",b.requestId,b.expectedPreviousId,b.expectedPreviousId,...guardArgs,t),
   db.stmt("DELETE FROM family_writing_photos WHERE submission_id=? AND EXISTS(SELECT 1 FROM family_writing_submissions WHERE id=? AND profile_id='child-5' AND status='reviewed')",b.expectedPreviousId,b.expectedPreviousId),
   db.stmt("DELETE FROM family_writing_submissions WHERE id=? AND profile_id='child-5' AND status='reviewed'",b.expectedPreviousId),
   db.stmt("INSERT INTO family_writing_submissions(id,profile_id,status,submitted_at,page_count) VALUES(?,'child-5','pending',?,?)",b.requestId,t,b.photos.length)];
   for(let i=0;i<b.photos.length;i++)statements.push(db.stmt('INSERT INTO family_writing_photos(submission_id,page,jpeg_base64) VALUES(?,?,?)',b.requestId,i+1,b.photos[i]));
   await db.batch(statements);
  }catch{
   const actual=(await state()).submission;
   if(actual?.id===b.requestId)return response({submission:actual});
   if(actual?.status==='pending'||(actual?.id??null)!==b.expectedPreviousId||await db.first('SELECT id FROM family_writing_requests WHERE id=?',b.requestId))error(409,'Writing was updated. Refresh before submitting again.');
   if((await db.first("SELECT COUNT(*) AS n FROM family_writing_requests WHERE profile_id='child-5'")).n>=256)error(429,'Writing submission limit reached. Ask your parent.');
   if(!await db.first('SELECT digest FROM family_sessions WHERE digest=? AND profile_id=? AND site=? AND expires>?',...guardArgs))error(401,'Sign in to continue.');
   throw Error('writing submission failed');
  }
  return response(await state());
 }
 if(req.method==='POST'&&action==='review'&&isParent){
  const b=await jsonBody(req);
  if(!validId(b.id)||!validText(b.feedback)||Object.keys(b).some(k=>!['id','feedback'].includes(k)))error(400,'Enter feedback for this submission (up to 4,000 characters).');
  await rate('writing-review:'+p.id+':'+ip,20,3600);
  const r=await db.run("UPDATE family_writing_submissions SET status='reviewed',reviewed_at=?,feedback=? WHERE id=? AND profile_id='child-5' AND status='pending' AND "+activeGuard,t,b.feedback.trim(),b.id,...guardArgs);
  if(r.meta.changes!==1)error(409,'This submission is no longer pending.');
  return response(await state());
 }
 error(404,'Not found.');
}
