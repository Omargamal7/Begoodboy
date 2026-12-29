(() => {
'use strict';
// Scoped to the authenticated family child's canonical Grade 5 origin.
// No upload, local progress/reward writes or private UI for friends/guests/G6.
if(location.origin!=='https://g5a.pages.dev')return;
const direct=/\/app\/family\/writing-submission(?:\.html)?\/?$/.test(location.pathname),root='/api/family/',url='/app/family/writing-submission',studio='/grade-5/english/packs/narrative-repair-studio?theme=dark';
const E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const B=(text,fn,cls='writing-action')=>{const e=E('button',text,cls);e.type='button';e.addEventListener('click',fn);return e;};
const A=(text,href,cls='writing-action')=>{const e=E('a',text,cls);e.href=href;return e;};
const append=(parent,...el)=>{parent.append(...el);return parent;};
const assigned=p=>p&&p.id==='child-5'&&p.role==='child'&&p.grade===5;
let submission=null,pages=[],requestId=null,requestPreviousId=null,busy=false,processing=false,consent=false,active=false,polling=null,signature=null;
let panel,statusMessage,previewList,submit,consentBox,cameraInput,galleryInput;
const maxBytes=450*1024,maxPages=3,maxInput=24*1024*1024;
async function api(route,body){
 const opts={credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'}};
 if(body!==undefined){opts.method='POST';opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(body);}
 let r,data;try{r=await fetch(root+route,opts);data=await r.json();}catch{throw Error('Connection unavailable. No new upload was confirmed; refresh or retry when online.');}
 if(!r.ok)throw Object.assign(Error(typeof data.error==='string'?data.error:'Private review is unavailable.'),{status:r.status});
 return data;
}
function validSubmission(s){
 if(s===null)return true;
 return s&&typeof s.id==='string'&&s.id.length>0&&s.id.length<=128&&['pending','reviewed'].includes(s.status)&&Number.isInteger(s.pageCount)&&s.pageCount>=1&&s.pageCount<=maxPages&&s.hasPhoto===true&&(s.status==='pending'||typeof s.feedback==='string');
}
const getStatus=async()=>{const data=await api('writing/status');if(!Object.hasOwn(data,'submission')||!validSubmission(data.submission))throw Error('Could not read submission status. Please refresh.');return data.submission;};
function clearPages(){pages.forEach(p=>URL.revokeObjectURL(p.url));pages=[];requestId=null;requestPreviousId=null;consent=false;}
function revokePage(p){if(p)URL.revokeObjectURL(p.url);}
function setMessage(text,error=false){if(statusMessage){statusMessage.textContent=text;statusMessage.className='writing-submit-feedback '+(error?'writing-error':'writing-good');}}
function dateText(value){const n=Number(value),d=new Date(Number.isFinite(n)?(n<1e12?n*1000:n):value);return Number.isFinite(+d)?new Intl.DateTimeFormat('en-GB',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Cairo'}).format(d):'';}
function info(s){
 if(!s)return {state:'new',title:'Urgent writing assignment',text:'Complete the Narrative Repair Studio, then write your own four-paragraph story on paper. Photograph every handwritten page and submit it for private feedback.',label:'Open writing assignment'};
 if(s.status==='pending')return {state:'pending',title:'Writing submitted — waiting for Dot',text:'Your pages were received. Your review is pending. Do not submit again while waiting.',label:'Check review status'};
 return {state:'reviewed',title:'Writing feedback ready — revise and resubmit',text:'Read the review comments, correct your own narrative and send clear photos of the revised pages.',label:'Read feedback and correct'};
}
function updateBanner(){
 const spec=info(submission);let card=document.getElementById('private-writing-assignment');
 if(!card){card=E('section',undefined,'writing-assignment');card.id='private-writing-assignment';card.setAttribute('aria-live','polite');document.body.prepend(card);}
 card.dataset.status=spec.state;card.replaceChildren(E('p','ASSIGNED • ENGLISH PAPER 2','writing-urgent'),E('h2',spec.title),E('p',spec.text),A(spec.label,url,'writing-action primary'));
}
function preserveOrder(){requestId=null;requestPreviousId=null;consent=false;if(consentBox)consentBox.checked=false;updateControls();}
function updateControls(){
 const blocked=busy||processing||!active||submission?.status==='pending';
 if(cameraInput)cameraInput.disabled=blocked||pages.length>=maxPages;
 if(galleryInput)galleryInput.disabled=blocked||pages.length>=maxPages;
 if(consentBox)consentBox.disabled=blocked||pages.length===0;
 if(submit)submit.disabled=blocked||pages.length===0||!consent;
 if(previewList)previewList.querySelectorAll('button').forEach(b=>b.disabled=blocked||b.dataset.edge==='true');
}
function preview(){
 if(!previewList)return;
 previewList.replaceChildren();
 pages.forEach((p,i)=>{
  const block=E('div',undefined,'writing-photo'),img=E('img');img.src=p.url;img.alt='Your selected writing page '+(i+1);
  const row=E('div',undefined,'writing-actions'),up=B('Move earlier',()=>move(i,-1)),down=B('Move later',()=>move(i,1)),del=B('Remove page',()=>{if(busy||processing)return;revokePage(pages.splice(i,1)[0]);preserveOrder();preview();});
  up.dataset.edge=String(i===0);down.dataset.edge=String(i===pages.length-1);
  row.append(up,down,del);block.append(E('strong','Page '+(i+1)),img,E('p',p.width+' × '+p.height+' pixels · '+Math.ceil(p.blob.size/1024)+' KB','writing-photo-status'),row);previewList.append(block);
 });
 const label=document.getElementById('writing-page-count');if(label)label.textContent=pages.length+' of 3 pages selected';
 updateControls();
}
function move(i,offset){if(busy||processing)return;const j=i+offset;if(j<0||j>=pages.length)return;[pages[i],pages[j]]=[pages[j],pages[i]];preserveOrder();preview();}
function canvasBlob(c,quality){return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(Error('Could not prepare a JPEG.')), 'image/jpeg',quality));}
async function decode(file){
 if(file.size===0||file.size>maxInput)throw Error('Choose an image under 24 MB. A clear camera photo works best.');
 if(file.type&&!file.type.startsWith('image/'))throw Error('Choose a photo, not a document or video.');
 try{return await createImageBitmap(file,{imageOrientation:'from-image'});}catch{
  const obj=URL.createObjectURL(file);try{const img=new Image();img.src=obj;await img.decode();return img;}catch{throw Error('This image could not be opened. Take a new JPEG photo.');}finally{URL.revokeObjectURL(obj);}
 }
}
async function compress(file){
 const image=await decode(file);
 try{
  const w=image.width,h=image.height;
  if(!w||!h||w*h>60e6)throw Error('Photo is too large to process safely. Retake it using normal camera quality.');
  const c=document.createElement('canvas'),ctx=c.getContext('2d');if(!ctx)throw Error('Could not prepare a photo on this device.');
  let scale=Math.min(1,1600/Math.max(w,h));
  for(let pass=0;pass<5;pass++){
   c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(image,0,0,c.width,c.height);
   for(const q of [.88,.78,.68,.56,.46]){const blob=await canvasBlob(c,q);if(blob.type==='image/jpeg'&&blob.size<=maxBytes)return {blob,width:c.width,height:c.height,url:URL.createObjectURL(blob)};}
   scale*=.8;
  }
  throw Error('This photo is too large. Retake one clear, well-lit page at a time.');
 }finally{image.close?.();}
}
async function addFiles(input){
 if(!active||busy||processing||submission?.status==='pending')return;
 const files=Array.from(input.files||[]);input.value='';if(!files.length)return;
 if(files.length>maxPages-pages.length){setMessage('Select up to 3 pages in total. Remove a page first if necessary.',true);return;}
 processing=true;updateControls();setMessage('Preparing clear, smaller photos…');
 try{for(const file of files){const prepared=await compress(file);if(!active){revokePage(prepared);break;}pages.push(prepared);}preserveOrder();preview();setMessage('Preview every page and check the order before sending.');}
 catch(e){preserveOrder();preview();setMessage(e.message||'Photo could not be prepared.',true);}
 finally{processing=false;updateControls();}
}
function base64(blob){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(',')[1]);r.onerror=()=>rej(Error('Could not read the selected photo.'));r.readAsDataURL(blob);});}
function randomId(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');}
async function send(){
 if(busy||processing||!active||!consent||pages.length===0||submission?.status==='pending')return;
 busy=true;updateControls();setMessage('Uploading your selected pages securely…');
 try{
  if(!requestId){requestId=randomId();requestPreviousId=submission?.id??null;}
  const id=requestId,expectedPreviousId=requestPreviousId,photos=await Promise.all(pages.map(p=>base64(p.blob)));
  if(!active||photos.some(v=>!v||v.length>614400))throw Error('Photo size exceeds the upload limit.');
  const data=await api('writing/submit',{photos,requestId:id,expectedPreviousId});
  if(!data||!validSubmission(data.submission)||data.submission===null)throw Error('Upload not confirmed. Retry without selecting new photos.');
  submission=data.submission;clearPages();signature=currentSig();renderDirect();setMessage('Submitted successfully. Waiting for Dot to review your writing.');
 }catch(e){
  setMessage((e.message||'Upload not confirmed.')+' You can retry the same selected pages; do not assume they were received.',true);
  if(e.status===409){try{const actual=await getStatus();submission=actual;clearPages();signature=currentSig();renderDirect();setMessage(actual?.status==='pending'?'A submission is already pending. The received pages are shown below.':'The previous submission changed. Read the latest status and choose your revised pages again.');}catch{}}
 }finally{busy=false;updateControls();}
}
function fileControl(text,capture,multiple){
 const label=E('label',undefined,'writing-file-label'),input=E('input');input.type='file';input.accept='image/*';input.className='writing-file-input';input.setAttribute('aria-label',text);
 if(capture)input.setAttribute('capture','environment');if(multiple)input.multiple=true;
 input.addEventListener('change',()=>addFiles(input));const span=E('span',text,'writing-action');label.append(input,span);return {label,input};
}
function submittedPhotos(s){
 const box=E('div',undefined,'writing-page-list');
 for(let i=1;i<=s.pageCount;i++){
  const img=E('img');img.src=root+'writing/photo?id='+encodeURIComponent(s.id)+'&page='+i;img.alt='Submitted handwritten page '+i;img.loading='lazy';img.referrerPolicy='no-referrer';
  const card=E('div',undefined,'writing-photo');card.append(E('strong','Submitted page '+i),img);box.append(card);
 }
 return box;
}
function renderDirect(){
 panel=document.getElementById('writing-submission');if(!panel)return;
 panel.hidden=false;panel.replaceChildren();
 const spec=info(submission),head=E('div',undefined,'writing-status-box');
 head.append(E('p',submission?'PRIVATE REVIEW':'URGENT • ASSIGNED WRITING','writing-urgent'),E('h2',spec.title),E('p',spec.text));
 if(submission){const date=dateText(submission.submittedAt);if(date)head.append(E('p','Submitted '+date+' · '+submission.pageCount+' page'+(submission.pageCount===1?'':'s'),'writing-status-note'));}
 panel.append(head);
 statusMessage=E('p',undefined,'writing-submit-feedback');statusMessage.setAttribute('role','status');panel.append(statusMessage);
 if(submission?.status==='reviewed'){
  const reviewed=dateText(submission.reviewedAt);if(reviewed)panel.append(E('p','Feedback received '+reviewed,'writing-status-note'));
  const box=E('div',undefined,'writing-feedback');box.append(E('h2','Review comments'),E('div',submission.feedback));panel.append(box,E('p','Correct the parts mentioned in the review, then send a photo of each revised page. Keep your original work.'));
 }
 if(submission)panel.append(E('h2','Your submitted pages'),submittedPhotos(submission));
 if(submission?.status==='pending'){
  panel.append(B('Refresh review status',refresh),E('p','Your photos are waiting for review. Only send a revised version after feedback is ready.','writing-status-note'));cameraInput=null;galleryInput=null;previewList=null;submit=null;consentBox=null;return;
 }
 panel.append(A('Open Narrative Repair Studio',studio),E('div','Write the story in your own words on paper. Use good light, fill the camera frame with the page, make every line readable, and photograph only your work. Add 1–3 pages in reading order.','writing-instructions'));
 const controls=E('div',undefined,'writing-actions'),cam=fileControl('Take page photo',true,false),gal=fileControl('Choose saved photos',false,true);cameraInput=cam.input;galleryInput=gal.input;controls.append(cam.label,gal.label);panel.append(controls);
 const count=E('p','0 of 3 pages selected','writing-photo-status');count.id='writing-page-count';panel.append(count);
 previewList=E('div',undefined,'writing-page-list');panel.append(previewList);
 const consentLabel=E('label',undefined,'writing-check');consentBox=E('input');consentBox.type='checkbox';consentBox.checked=consent;consentLabel.append(consentBox,E('span','These are photos of my own handwritten story, in order. They are clear and contain no unrelated people or information. Send them privately for review.'));
 consentBox.onchange=()=>{consent=consentBox.checked;updateControls();};panel.append(consentLabel);
 submit=B(submission?'Submit revised writing':'Submit writing for review',send,'writing-action primary');panel.append(submit,E('p','Your photos and review are private. Submission does not give a school mark, automatically earn coins, or confirm your parent’s writing rubric.','writing-status-note'));preview();
}
function currentSig(){return submission?submission.id+'|'+submission.status+'|'+submission.reviewedAt:'none';}
async function refresh(){
 if(!active||busy||processing)return;
 try{
  const actual=await getStatus(),next=actual?actual.id+'|'+actual.status+'|'+actual.reviewedAt:'none';
  if(signature!==next){clearPages();submission=actual;signature=next;direct?renderDirect():updateBanner();}
  if(direct&&submission?.status==='pending')setMessage('Submitted. Still waiting for review.');
 }catch(e){if(e.status===401||e.status===403){unauthorized();return;}if(direct)setMessage('Could not refresh review status. Please try again.',true);}
}
function unauthorized(){
 active=false;clearPages();clearInterval(polling);document.getElementById('private-writing-assignment')?.remove();
 if(direct){const section=document.getElementById('writing-submission');if(section){section.replaceChildren();section.hidden=true;}document.getElementById('writing-access').textContent='Sign in to the assigned family profile from the Study Hub. This is a private review page.';}
}
async function initialize(){
 try{
  const me=await api('me');if(!assigned(me.profile)){unauthorized();return;}
  submission=await getStatus();active=true;signature=currentSig();
  if(direct){document.getElementById('writing-access').textContent='Private writing assignment • signed-in family profile';renderDirect();}
  else updateBanner();
  polling=setInterval(()=>{if(document.visibilityState==='visible')refresh();},30000);
 }catch(e){if(e.status===401||e.status===403){unauthorized();return;}if(direct)document.getElementById('writing-access').textContent='Private review is temporarily unavailable. Return to the Study Hub or refresh to try again.';}
}
addEventListener('DOMContentLoaded',initialize);
addEventListener('pageshow',e=>{if(e.persisted){unauthorized();initialize();}});
addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&active)refresh();});
addEventListener('pagehide',()=>{clearInterval(polling);clearPages();});
})();
