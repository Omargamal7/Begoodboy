// Run from any directory. --date YYYY-MM-DD selects the Cairo reporting day.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const read = p => fs.readFileSync(p,'utf8');
const git = (...args) => execFileSync('git', args, {encoding:'utf8',maxBuffer:32*1024*1024});
const json = value => JSON.stringify(value,null,2)+'\n';
const files = git('ls-files','-co','--exclude-standard','-z').split('\0').filter(p=>p && fs.existsSync(p));
let asOf = new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
if (process.argv.includes('--date')) {
  const val = process.argv[process.argv.indexOf('--date') + 1];
  if (!val || !/^\d{4}-\d{2}-\d{2}$/.test(val) || new Date(val + 'T12:00:00Z').toISOString().slice(0, 10) !== val) {
    throw Error('Invalid --date value (expected YYYY-MM-DD): ' + val);
  }
  asOf = val;
}
const sunday = new Date(asOf+'T12:00:00Z');
sunday.setUTCDate(sunday.getUTCDate()-sunday.getUTCDay());
const now = {asOf,weekStart:sunday.toISOString().slice(0,10),grades:{}};
const overrides=JSON.parse(read('docs/indexes/overrides.json'));
// noticeLineRange counts lines of noticeTextRef (the extracted notice in docs/text/). Every label in
// noticeRowLabels must start a line inside the range, so a shifted or mistyped range fails the build.
for(const [grade,list] of Object.entries(overrides)) for(const a of list){
  if(a.noticeLineRange==null) continue;
  const where=grade+' '+a.date+' '+a.subject+': ';
  if(!a.noticeTextRef || !fs.existsSync(a.noticeTextRef)) throw Error(where+'noticeLineRange needs an existing noticeTextRef');
  const [from,to]=a.noticeLineRange, lines=read(a.noticeTextRef).split('\n');
  if(!Number.isInteger(from) || !Number.isInteger(to) || from<1 || to<from || to>lines.length) throw Error(where+'noticeLineRange '+JSON.stringify(a.noticeLineRange)+' is outside '+a.noticeTextRef);
  if(!Array.isArray(a.noticeRowLabels) || !a.noticeRowLabels.length) throw Error(where+'noticeLineRange needs noticeRowLabels');
  const slice=lines.slice(from-1,to);
  for(const label of a.noticeRowLabels){
    if(!slice.some(l=>l.trimStart().startsWith(label))) throw Error(where+'row "'+label+'" is not inside lines '+from+'-'+to+' of '+a.noticeTextRef);
  }
}
const books=files.filter(p=>/^grade-[56]\/[^/]+\/sources\//.test(p)).sort();
const pages=files.filter(p=>/^grade-[56]\/.*\.html$/.test(p)).sort();
const catalog={learnerPages:pages,engineLessons:files.filter(p=>p.startsWith('app/lessons/') && p.endsWith('.js')).sort()};
function write(p,text){
  if(fs.existsSync(p) && read(p)===text) return;
  if(process.argv.includes('--check')) { console.error('Stale '+p); process.exitCode=1; }
  else fs.writeFileSync(p,text);
}
for(const grade of ['grade-5','grade-6']){
  const feedPath=grade+'/updates.json', raw=read(feedPath), feed=JSON.parse(raw);
  // Normalise to UTC 'Z' form: git prints +00:00 or Z for %cI depending on version, which made --check machine-dependent.
  const latestFeed=new Date(feed.syncedAt || git('log','-1','--format=%cI','--',feedPath).trim()).toISOString().replace('.000Z','Z');
  const toNote = note => ({
    title: note.title,
    date: note.publishedAt,
    dateSource: 'publishedAt',
    subject: /ICT/i.test(note.title) ? 'computer' : /A-Level|English/i.test(note.description || '') ? 'english' : 'general',
    fullText: note.description,
    docTextPath: feedPath,
    docTextLine: raw.slice(0, raw.indexOf('"description":', raw.indexOf('"' + note.id + '"'))).split('\n').length
  });
  const newestDatedAnnouncement = [...feed.announcements].filter(n => n.publishedAt).sort((a,b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).map(toNote)[0] || null;
  const candidates = feed.announcements.filter(note => /exam|test|quiz|assessment|revision|اختبار|امتحان|مراجعة/i.test(note.title + ' ' + note.description)).map(toNote);
  const newestAnnouncement = candidates.sort((a,b) => Date.parse(b.date) - Date.parse(a.date))[0] || null;
  const observed = new Map();
  let epoch;
  for(const line of git('blame','--line-porcelain','HEAD','--',feedPath).split('\n')){
    if(line.startsWith('committer-time ')) epoch=Number(line.slice(15))*1000;
    const match=line.match(/^\t\s*"id": "(\d+)"/);
    if(match && Number.isFinite(epoch)) observed.set(match[1],new Date(epoch).toISOString());
  }
  const courseNotes=feed.courses.flatMap(course=>course.items.filter(i=>i.type!=='FOLDER').map(item=>{
    const date=item.createdAt || item.publishedAt || item.firstSeenAt || observed.get(item.id);
    const doc=item.docPath && fs.existsSync(item.docPath) ? item.docPath : null;
    return {title:item.title,subject:course.title,date,dateSource:item.createdAt?'createdAt':item.publishedAt?'publishedAt':item.firstSeenAt?'firstSeenAt':'first observed in Git',
      docTextPath:doc || feedPath,docTextLine:doc?1:raw.slice(0,raw.indexOf('"'+item.id+'"')).split('\n').length,
      needsManualSourceUpload:!doc && item.mimeType==='application/pdf',needsVerification:!doc || /arabic|religion/i.test(course.title),hasExtraction:!!doc};
  })).filter(n=>n.date).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)||Number(b.hasExtraction)-Number(a.hasExtraction));
  const digest=read('latest-summary.md').split('\n');
  const recent=digest.flatMap((line,i)=>{
    if(!line.startsWith('- **'+grade.toUpperCase()+' · ') || line.includes('· Announcement**'))return [];
    const ref=line.match(/\[PDF\]\(([^)]+)\)/)?.[1];
    return [{title:line.split('** — ')[1]?.split(' ([PDF]')[0],course:line.split(' · ')[1]?.split('**')[0],
      docTextPath:ref||'latest-summary.md',docTextLine:ref?1:i+1,needsVerification:true}];
  });
  const scheduled=[...overrides[grade]];
  const pendingNotices=[];
  const reviewedDates=overrides[grade].map(a=>a.reviewedThrough).filter(d=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const coveredThrough=reviewedDates.at(-1) || asOf;
  for(const note of feed.announcements){
    if(!note.publishedAt || note.publishedAt.slice(0,10)<=coveredThrough ||
       !/exam|assessment|test|quiz|اختبار|امتحان/i.test(note.title+' '+note.description))continue;
    const date=note.assessmentDate || note.description?.match(/\b(20\d\d-\d{2}-\d{2})\b/)?.[1];
    const subject=note.subject || (/\bICT\b/i.test(note.title)?'computer':null);
    const notice={noticeRef:feedPath,noticeId:note.id,title:note.title,scopeSummary:note.description,needsVerification:true};
    if(date && subject && !scheduled.some(a=>a.date===date && a.subject===subject))scheduled.push({...notice,date,subject});
    else pendingNotices.push(notice);
  }
  const upcoming=scheduled.sort((a,b)=>a.date.localeCompare(b.date)).filter(a=>(a.endDate||a.date)>=asOf).map(a=>{
    const assessmentId=a.date+'-'+a.subject, folder=grade+'/'+a.subject;
    const relatedPages=pages.filter(p=>p.startsWith(folder+'/'));
    return {...a,assessmentId,relatedPageCount:relatedPages.length,relatedPages:relatedPages.length<=8?relatedPages:'See docs/indexes/catalog.json',
      sourceCatalog:'docs/indexes/sources.json',
      existingAssessmentPages:pages.filter(p=>p.startsWith(folder+'/assessments/'+a.date)),
      missingDeliverables:[pages.some(p=>p.startsWith(folder+'/assessments/'+a.date))
        ? 'Partial coverage exists ('+pages.filter(p=>p.startsWith(folder+'/assessments/'+a.date)).join(', ')+'); complete scope revision still missing after original notice verification'
        : 'Complete scope revision after original notice verification'],recommendedRecipe:'docs/authoring/pipeline.md',
      recommendedInitCmd:'node tools/build/study-pack.mjs --init '+grade+' '+a.subject+' '+a.date+' monthly-review',
      recommendedBuilderCmd:'node tools/build/study-pack.mjs tools/source/revision/'+grade+'-'+a.subject+'-'+a.date+'-monthly-review.json',
      recommendedCheckCmd:'node tools/check/pack.mjs '+folder+'/assessments/'+a.date+'-monthly-review.html',recommendedTemplate:'scope-revision'};
  });
  now.grades[grade]={lastFeedChange:latestFeed,staleWarning:Date.parse(asOf+'T10:00:00Z')-Date.parse(latestFeed)>48*3600000,
    newestNote:newestAnnouncement?.subject!=='general' && newestAnnouncement ? newestAnnouncement : courseNotes[0]||newestAnnouncement,
    selectionRule:'Newest subject-specific dated academic announcement, otherwise newest observed course batch. Tied course items are listed together. Literal newest feed announcement is in newestDatedAnnouncement.',
    newestDatedAnnouncement,
    newestDatedAcademicAnnouncement:newestAnnouncement,
    pendingAssessmentNotices:pendingNotices,
    datingLimitation:'Legacy course items lack publication times. Digest order does not establish publication order.',
    upcomingAssessments:upcoming,
    newestObservedCourseNotes:courseNotes.filter(n=>n.date===courseNotes[0]?.date),
    recentCourseNotes:recent};
}
write('docs/indexes/catalog.json',json(catalog));
const manifestPath='docs/text/manifest.json';
const manifest=fs.existsSync(manifestPath)?JSON.parse(read(manifestPath)):{};
write('docs/indexes/sources.json',json(books.map(source=>{
  const entry=manifest[source];
  return entry?{source,textPath:entry.textPath,quality:entry.quality,pageMap:entry.pageMap}:{source};
})));
write('docs/indexes/now.json',json(now));
const marker='<!-- AUTO:NOW -->',end='<!-- END AUTO:NOW -->';
let readme=read('README.md');
const summary=[marker,'## School updates for '+asOf,'',...Object.entries(now.grades).map(([g,v])=>{
 const day=v.upcomingAssessments[0]?.date;
 return '- **'+g+'** · '+(day?day+' · '+v.upcomingAssessments.filter(a=>a.date===day).map(a=>a.subject).join(', '):'No upcoming assessment in the verified schedule')+'.';
}),'','[Assessment evidence](docs/indexes/now.json) · [Lesson catalog](docs/indexes/catalog.json) · [School sources](docs/indexes/sources.json)',end].join('\n');
if(readme.includes(marker))readme=readme.slice(0,readme.indexOf(marker))+summary+readme.slice(readme.indexOf(end)+end.length);
else readme=readme.replace(/^## Active Week[^]*?(?=## Clickable Repository Index)/m,summary+'\n\n');
write('README.md',readme);
if (process.argv.includes('--fail-if-stale')) {
  const staleGrades = Object.entries(now.grades).filter(([,v]) => v.staleWarning).map(([g,v]) => g + ' (lastFeedChange=' + v.lastFeedChange + ')');
  if (staleGrades.length) {
    console.error('Stale school feed (>48h): ' + staleGrades.join(', '));
    process.exitCode = 1;
  }
}
