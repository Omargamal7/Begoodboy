// Run from any directory. --date YYYY-MM-DD selects the Cairo reporting day.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
const read = p => fs.readFileSync(p,'utf8');
const git = (...args) => execFileSync('git', args, {encoding:'utf8',maxBuffer:32*1024*1024});
const json = value => JSON.stringify(value,null,2)+'\n';
// Source archives are omitted from CI checkouts. Check committed paths without fetching blobs.
const sourcePaths = new Set(git('ls-tree','-r','-z','--name-only','HEAD').split('\0').filter(p => /^grade-[56]\/(?:[^/]+\/)*sources\//.test(p) || /^grade-[56]\/[^/]+\/toddle\//.test(p) || /^grade-[56]\/[^/]+\/[BMAWR]\d{2,3}-[^/]+$/.test(p)));
const pathExists = p => sourcePaths.has(p) || fs.existsSync(p);
const files = git('ls-files','-co','--exclude-standard','-z').split('\0').filter(p=>p && pathExists(p));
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
const ocrPolicyPath='docs/text/ocr-policy.json';
const deferred=fs.existsSync(ocrPolicyPath)?JSON.parse(read(ocrPolicyPath)).deferredSources||{}:{};
const manifestPath='docs/text/manifest.json';
const manifest=fs.existsSync(manifestPath)?JSON.parse(read(manifestPath)):{};
// Extracted Markdown beside a source is textPath metadata, not an original.
// Reserve the sidecar suffixes even before a sidecar appears in the manifest;
// ordinary authored Markdown under sources/ is still an original.
// A school file sits under sources/ or toddle/, or directly in the subject folder with a
// B/M/A/W/R + number prefix (B01-book.pdf, R03-worksheet.docx).
const sourceDir=/^grade-[56]\/[^/]+\/(?:sources\/|toddle\/|[BMAWR]\d{2,3}-[^/]+$)/;
const transcriptPaths=new Set(Object.values(manifest).map(entry=>entry?.textPath).filter(Boolean));
const isSourceSidecar = p => sourceDir.test(p) && (
  transcriptPaths.has(p) || /\.(?:pdf|docx?|pptx|jpe?g|png|webp)\.md$/i.test(p)
);
const books=files.filter(p=>sourceDir.test(p) && !isSourceSidecar(p)).sort();
const pages=files.filter(p=>/^grade-[56]\/.*\.html$/.test(p) && !sourceDir.test(p)).sort();
const catalog={learnerPages:pages,engineLessons:files.filter(p=>p.startsWith('app/lessons/') && p.endsWith('.js')).sort()};
function write(p,text){
  if(fs.existsSync(p) && read(p)===text) return;
  if(process.argv.includes('--check')) { console.error('Stale '+p); process.exitCode=1; }
  else fs.writeFileSync(p,text);
}
const firstSeenPath='docs/indexes/first-seen-cache.json';
const firstSeenCache=fs.existsSync(firstSeenPath)?JSON.parse(read(firstSeenPath)):{};
const asOfDow=new Date(asOf+'T12:00:00Z').getUTCDay();
const staleThresholdHours=(asOfDow===5 || asOfDow===6 || asOfDow===0)?78:48;
function inferAnnouncementSubject(note){
  if(note.subject && note.subject!=='general') return note.subject;
  const hay=(note.title||'')+' '+(note.description||'');
  if(/\bICT\b|computer/i.test(hay)) return 'computer';
  if(/A[- ]?Level|O[- ]?Level|English/i.test(hay)) return 'english';
  if(/\bmath/i.test(hay)) return 'mathematics';
  if(/\bscience\b/i.test(hay)) return 'science';
  if(/social\s+studies|دراسات/i.test(hay)) return 'social-studies';
  if(/religion|التربية الدينية|دين/i.test(hay)) return 'religion';
  if(/arabic|عرب/i.test(hay)) return 'arabic';
  if(/german|deutsch/i.test(hay)) return 'german';
  return note.subject || 'general';
}
for(const grade of ['grade-5','grade-6']){
  const feedPath=grade+'/updates.json', raw=read(feedPath), feed=JSON.parse(raw);
  // Normalise to UTC 'Z' form: git prints +00:00 or Z for %cI depending on version, which made --check machine-dependent.
  const latestFeed=new Date(feed.syncedAt || git('log','-1','--format=%cI','--',feedPath).trim()).toISOString().replace('.000Z','Z');
  const toNote = note => {
    const idPos = raw.indexOf('"' + note.id + '"');
    const descPos = idPos >= 0 ? raw.indexOf('"description":', idPos) : -1;
    return {
      title: note.title,
      date: note.publishedAt,
      dateSource: 'publishedAt',
      subject: inferAnnouncementSubject(note),
      fullText: note.description,
      docTextPath: feedPath,
      docTextLine: descPos >= 0 ? raw.slice(0, descPos).split('\n').length : 1
    };
  };
  const newestDatedAnnouncement = [...feed.announcements].filter(n => n.publishedAt).sort((a,b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt)).map(toNote)[0] || null;
  const candidates = feed.announcements.filter(note => /exam|test|quiz|assessment|revision|اختبار|امتحان|مراجعة/i.test((note.title || '') + ' ' + (note.description || ''))).map(toNote);
  const newestAnnouncement = candidates.sort((a,b) => Date.parse(b.date) - Date.parse(a.date))[0] || null;
  let observed = null;
  const getObserved = () => {
    if (observed) return observed;
    observed = new Map();
    let epoch;
    for(const line of git('blame','--line-porcelain','HEAD','--',feedPath).split('\n')){
      if(line.startsWith('committer-time ')) epoch=Number(line.slice(15))*1000;
      const match=line.match(/^\t\s*"id": "(\d+)"/);
      if(match && Number.isFinite(epoch)) observed.set(match[1],new Date(epoch).toISOString());
    }
    return observed;
  };
  const skippedLarge=[];
  for(const ann of feed.announcements){
    for(const att of ann.attachments || []){
      if(att.pdfStatus==='skipped_large'){
        skippedLarge.push({source:'announcement',subject:inferAnnouncementSubject(ann),title:att.name||ann.title||att.id,publishedAt:ann.publishedAt||null,needsManualSourceUpload:true,manualSourceUploadReason:'Exceeds 15 MB auto-archive limit (skipped_large)'});
      }
    }
  }
  const courseNotes=feed.courses.flatMap(course=>course.items.filter(i=>i.type!=='FOLDER').map(item=>{
    const date=item.createdAt || item.publishedAt || item.firstSeenAt || firstSeenCache[grade]?.[item.id] || getObserved().get(item.id);
    const sourcePath=item.sourcePath && !isSourceSidecar(item.sourcePath) && pathExists(item.sourcePath) ? item.sourcePath : null;
    const legacyDoc=item.docPath && pathExists(item.docPath) ? item.docPath : null;
    const manifestEntry=sourcePath ? manifest[sourcePath] : null;
    const extractedText=manifestEntry?.textPath && pathExists(manifestEntry.textPath) ? manifestEntry.textPath : null;
    const doc=extractedText || legacyDoc;
    const hasSource=!!(sourcePath || legacyDoc);
    const isSkippedLarge=item.pdfStatus==='skipped_large';
    if(isSkippedLarge){
      skippedLarge.push({source:'course-plan',course:course.title,title:item.title||item.fileName||item.id,date:date||null,needsManualSourceUpload:true,manualSourceUploadReason:'Exceeds 15 MB auto-archive limit (skipped_large)'});
    }
    const idPos=raw.indexOf('"'+item.id+'"');
    const out={
      title:item.title,
      subject:course.title,
      date,
      dateSource:item.createdAt?'createdAt':item.publishedAt?'publishedAt':item.firstSeenAt?'firstSeenAt':'first observed in Git',
      ...(sourcePath?{sourcePath}:{}),
      docTextPath:doc || feedPath,
      docTextLine:doc?1:(idPos>=0?raw.slice(0,idPos).split('\n').length:1),
      needsManualSourceUpload:isSkippedLarge || (!hasSource && item.mimeType==='application/pdf'),
      ...(isSkippedLarge?{manualSourceUploadReason:'Exceeds 15 MB auto-archive limit (skipped_large); upload manually to sources/.'}:{}),
      needsVerification:!doc || (manifestEntry && manifestEntry.quality!=='ok') || /arabic|religion/i.test(course.title),
      hasExtraction:!!doc
    };
    return out;
  })).filter(n=>n.date).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)||Number(b.hasExtraction)-Number(a.hasExtraction));
  const recent=courseNotes.slice(0,10).map(n=>({
    title:n.title,
    course:n.subject,
    date:n.date,
    ...(n.sourcePath?{sourcePath:n.sourcePath}:{}),
    docTextPath:n.docTextPath,
    docTextLine:n.docTextLine,
    hasExtraction:n.hasExtraction,
    needsManualSourceUpload:n.needsManualSourceUpload,
    needsVerification:n.needsVerification
  }));
  const scheduled=[...overrides[grade]];
  const pendingNotices=[];
  const reviewedDates=overrides[grade].map(a=>a.reviewedThrough).filter(d=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const coveredThrough=reviewedDates.at(-1) || asOf;
  for(const note of feed.announcements){
    if(!note.publishedAt || note.publishedAt.slice(0,10)<=coveredThrough ||
       !/exam|assessment|test|quiz|اختبار|امتحان/i.test((note.title||'')+' '+(note.description||'')))continue;
    const date=note.assessmentDate || note.description?.match(/\b(20\d\d-\d{2}-\d{2})\b/)?.[1];
    const subject=inferAnnouncementSubject(note);
    const resolvedSubject=subject==='general'?null:subject;
    const notice={noticeRef:feedPath,noticeId:note.id,title:note.title,scopeSummary:note.description,needsVerification:true};
    if(date && resolvedSubject && !scheduled.some(a=>a.date===date && a.subject===resolvedSubject))scheduled.push({...notice,date,subject:resolvedSubject});
    else pendingNotices.push(notice);
  }
  const upcoming=scheduled.sort((a,b)=>a.date.localeCompare(b.date)).filter(a=>(a.endDate||a.date)>=asOf).map(a=>{
    const assessmentId=a.date+'-'+a.subject, folder=grade+'/'+a.subject;
    const relatedPages=pages.filter(p=>p.startsWith(folder+'/'));
    const existingAssessmentPages=pages.filter(p=>p.startsWith(folder+'/assessments/'+a.date));
    const missingDeliverables = a.coverageStatus === 'complete'
      ? []
      : [existingAssessmentPages.length
          ? 'Partial coverage exists ('+existingAssessmentPages.join(', ')+'); complete scope revision still missing after original notice verification'
          : 'Complete scope revision after original notice verification'];
    return {...a,assessmentId,relatedPageCount:relatedPages.length,relatedPages:relatedPages.length<=8?relatedPages:'See docs/indexes/catalog.json',
      sourceCatalog:'docs/indexes/sources.json',
      existingAssessmentPages,
      missingDeliverables,recommendedRecipe:'docs/authoring/pipeline.md',
      recommendedInitCmd:'node tools/build/study-pack.mjs --init '+grade+' '+a.subject+' '+a.date+' monthly-review',
      recommendedBuilderCmd:'node tools/build/study-pack.mjs tools/source/revision/'+grade+'-'+a.subject+'-'+a.date+'-monthly-review.json',
      recommendedCheckCmd:'node tools/check/pack.mjs '+folder+'/assessments/'+a.date+'-monthly-review.html',recommendedTemplate:'scope-revision'};
  });
  now.grades[grade]={lastFeedChange:latestFeed,staleWarning:Date.parse(asOf+'T10:00:00Z')-Date.parse(latestFeed)>staleThresholdHours*3600000,
    newestNote:newestAnnouncement?.subject!=='general' && newestAnnouncement ? newestAnnouncement : courseNotes[0]||newestAnnouncement,
    selectionRule:'Newest subject-specific dated academic announcement, otherwise newest observed course batch. Tied course items are listed together. Literal newest feed announcement is in newestDatedAnnouncement.',
    newestDatedAnnouncement,
    newestDatedAcademicAnnouncement:newestAnnouncement,
    pendingAssessmentNotices:pendingNotices,
    skippedLargeAttachments:skippedLarge,
    datingLimitation:'Legacy course items lack publication times. Digest order does not establish publication order.',
    upcomingAssessments:upcoming,
    newestObservedCourseNotes:courseNotes.filter(n=>n.date===courseNotes[0]?.date),
    recentCourseNotes:recent};
}
write('docs/indexes/catalog.json',json(catalog));
write('docs/indexes/sources.json',json(books.map(source=>{
  const entry=manifest[source];
  const row=entry?{source,textPath:entry.textPath,quality:entry.quality,pageMap:entry.pageMap}:{source};
  return Object.hasOwn(deferred,source)?{...row,ocrDisposition:"deferred",ocrDeferralReason:deferred[source]}:row;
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

// Auto-inject 100%-offline ACTIVE-EXAMS and GRADE-SHELVES regions into index.html (zero runtime fetch()).
const escHtml=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const SUBJECT_META={
  mathematics:{en:'Mathematics',ar:'الرياضيات',kw:'mathematics math'},
  arabic:{en:'Arabic',ar:'اللغة العربية',kw:'arabic اللغة العربية'},
  english:{en:'English',ar:'AL & OL',kw:'english al ol o-level'},
  science:{en:'Science',ar:'العلوم',kw:'science العلوم'},
  'social-studies':{en:'Social Studies',ar:'الدراسات الاجتماعية',kw:'social studies الدراسات الاجتماعية'},
  computer:{en:'ICT & Computer',ar:'تكنولوجيا المعلومات',kw:'ict computer'},
  german:{en:'German',ar:'Deutsch',kw:'german deutsch'},
  religion:{en:'Religion',ar:'التربية الدينية',kw:'religion التربية الدينية islamic'},
  'professional-skills':{en:'Professional Skills',ar:'المهارات المهنية',kw:'professional skills agricultural field المجال الزراعي'},
  revision:{en:'Cross-Subject Drills',ar:'مراجعات مجمعة',kw:'revision quick drill'},
};
const SUBJECT_ORDER=['mathematics','arabic','english','science','social-studies','computer','german','religion','professional-skills','revision'];
const ARCHIVE_IN_DRAWER=new Set([
  'grade-5/english/packs/class/october-arabic-help.html',
  'grade-6/english/packs/class/october-arabic-help.html',
  'grade-5/german/packs/class/october-arabic-help.html',
]);
const pageInfoCache=new Map();
function readPageInfo(relPath){
  if(pageInfoCache.has(relPath)) return pageInfoCache.get(relPath);
  const htmlText=read(relPath);
  let meta=null;
  const metaMatch=htmlText.match(/<meta\s+name="pack-meta"\s+content="([^"]+)"/i);
  if(metaMatch){
    try{
      meta=JSON.parse(metaMatch[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>'));
    }catch{}
  }
  const titleMatch=htmlText.match(/<title>([^<]+)<\/title>/i);
  const decodeEntities=t=>t.replace(/&(amp|lt|gt|quot|#39);/g,(m,e)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"}[e]));
  let rawTitle=(meta?.title || (titleMatch?titleMatch[1]:path.basename(relPath,'.html'))).replace(/\s+/g,' ').trim();
  for(let i=0;i<3 && /&(amp|lt|gt|quot|#39);/.test(rawTitle);i++) rawTitle=decodeEntities(rawTitle);
  const metaDate=meta?.date||meta?.assessment||meta?.taughtThrough;
  const dateMatch=relPath.match(/(20\d\d-\d{2}-\d{2})/) || (metaDate? [null,metaDate] : null);
  const date=dateMatch?dateMatch[1]:'';
  const info={
    rel:relPath,
    grade:relPath.split('/')[0],
    subject:relPath.split('/')[1],
    title:rawTitle,
    date,
    isAssessment:relPath.includes('/assessments/'),
    itemCount:meta?.itemCount || null,
    scope:meta?.scope || '',
    keywords:Array.isArray(meta?.keywords)?meta.keywords:[],
  };
  pageInfoCache.set(relPath,info);
  return info;
}
function formatShortDate(iso){
  if(!iso) return '';
  const d=new Date(iso+'T12:00:00Z');
  if(Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(d);
}
function pagePill(info){
  if(info.date) return formatShortDate(info.date);
  if(/october/i.test(info.rel)) return 'Oct';
  if(/unit1/i.test(info.rel)) return 'Unit 1';
  if(/english-term1\/index\.html$/.test(info.rel)) return 'Term 1';
  if(/science-skills\.html$/.test(info.rel)) return 'Guide';
  if(/chapter-0?(\d+)/i.test(info.rel)) return 'Ch. '+info.rel.match(/chapter-0?(\d+)/i)[1];
  return 'Pack';
}

const indexPath='index.html';
if(fs.existsSync(indexPath)){
  let idxHtml=read(indexPath);
  const exStart='<!-- AUTO:ACTIVE-EXAMS -->', exEnd='<!-- END AUTO:ACTIVE-EXAMS -->';
  const shStart='<!-- AUTO:GRADE-SHELVES -->', shEnd='<!-- END AUTO:GRADE-SHELVES -->';

  if(idxHtml.includes(exStart) && idxHtml.includes(exEnd)){
    const activeTiles=[];
    for(const grade of ['grade-5','grade-6']){
      const cls=grade==='grade-5'?'g5':'g6';
      const gLabel=grade==='grade-5'?'Grade 5':'Grade 6';
      for(const u of now.grades[grade].upcomingAssessments){
        const sm=SUBJECT_META[u.subject]||{en:u.subject,ar:'',kw:u.subject};
        const dateLabel=u.endDate && u.endDate!==u.date ? `Week of ${formatShortDate(u.date)}` : formatShortDate(u.date);
        const dayName=u.endDate && u.endDate!==u.date ? '' : new Intl.DateTimeFormat('en-GB',{weekday:'long',timeZone:'UTC'}).format(new Date(u.date+'T12:00:00Z'));
        const listed=(Array.isArray(u.pages)?u.pages:[]).filter(p=>pages.includes(p));
        const targetPages=[...new Set([...listed,...u.existingAssessmentPages])];
        const label=u.examLabel||sm.en;
        const search=[gLabel,u.subject,sm.kw,u.date,label,u.scopeSummary||'',...targetPages.map(h=>readPageInfo(h).title)].join(' ').toLowerCase();
        let links=targetPages.length
          ? `        <span class="exam-links">\n`+targetPages.map((href,i)=>{
              const info=readPageInfo(href);
              const qBadge=info.itemCount?` · ${info.itemCount} questions`:'';
              return `          <a class="exam-link${i===0?' first':''}" href="${escHtml(href)}"><span dir="auto">${escHtml(info.title)}</span><small>${escHtml(qBadge.replace(/^ · /,''))}</small></a>`;
            }).join('\n')+`\n        </span>\n`
          : `        <span class="exam-sub"><b>Revision page not made yet.</b></span>\n`;
        // A dated, paper-specific route supplement. The normal pack links remain
        // intact for resume/quick practice; this disappears with the assessment.
        if(u.date==='2026-12-30' && u.subject==='english' && ((grade==='grade-5' && label==='English A Level Paper 2') || (grade==='grade-6' && label==='English A Level Paper 1'))){
          const pack=grade+'/english/packs/';
          const school=(file,page='')=>'https://github.com/Omargamal7/Begoodboy/blob/main/'+file.split('/').map(encodeURIComponent).join('/')+page;
          const source5='grade-5/english/toddle/';
          const source6='grade-6/english/toddle/model-answers/Annotated Gr. 6 Wonders Nonfiction Booklet 2026-2027 First Term_554649.pdf';
          const resources=grade==='grade-5' ? [
            [pack+'mid-year-explained.html?tab=fiction','Start here · 1. Fiction reading','Explained'],
            [pack+'mid-year-explained.html?tab=vocabulary','2 · Vocabulary','Explained'],
            [pack+'mid-year-explained.html?tab=writing','3 · Narrative writing','Explained'],
            [pack+'mid-year-reading-vocabulary.html?paper=2','Fiction and vocabulary practice','Paper 2 only'],
            [pack+'vocabulary-final-revision.html','Vocabulary final revision','60 questions'],
            [pack+'narrative-repair-studio.html','Narrative Repair Studio','8 correction stages'],
            [school(source5+'worksheets/Grade 5 Vocabulary Revision Sheet (1)_374471.pdf'),'School vocabulary revision sheet','School PDF'],
            [school(source5+'model-answers/Grade 5 Vocabulary Revision Sheet (1)- Model Answers_990762.pdf'),'Vocabulary revision model answers','School PDF'],
            [school(source5+'model-answers/Gr. 5 Wonders Fiction Booklet 2026-2027 First Term Model Answer_893079.pdf'),'Fiction booklet model answers','School PDF'],
            [school('grade-5/english/B04-grade-5-writing-booklet-2026-2027-first-term.pdf'),'School writing booklet · narrative writing','School PDF']
          ] : [
            [pack+'mid-year-explained.html?tab=nonfiction','Start here · 1. Nonfiction reading','Explained'],
            [pack+'mid-year-explained.html?tab=grammar-tenses','2 · Grammar: tenses','Explained'],
            [pack+'mid-year-explained.html?tab=grammar-sentences','Grammar: sentences','Explained'],
            [pack+'mid-year-explained.html?tab=essay','3 · Argumentative writing','Explained'],
            [school(source6),'Full annotated nonfiction booklet','School PDF · 52 pages'],
            [pack+'paper-1-nonfiction-selection-2.html','Selection 2 and weather model exam','81 questions'],
            [school(source6,'#page=48'),'Model exam · PDF pages 48–52','School PDF'],
            [school('grade-6/english/toddle/grammar/Gr. 6 Grammar Revision- Extra Mid Year Revision_057932.pdf'),'School mid-year grammar revision','School PDF'],
            [school('grade-6/english/toddle/grammar/Gr. 6 Grammar Revision- Extra Mid Year Revision- Model Answers_167444.pdf'),'Grammar revision model answers','School PDF'],
            [school('grade-6/english/B06-grade-6-writing-booklet-first-term-2026-2027.pdf'),'School writing booklet · argumentative essay','School PDF']
          ];
          const resourceLinks=resources.map(([href,title,badge])=>`          <a class="exam-link" href="${escHtml(href.startsWith(pack)?href+(href.includes("?")?"&":"?")+"theme=dark":href)}"><span dir="auto">${escHtml(title)}</span><small>${escHtml(badge)}</small></a>`).join('\n');
          const checklist=pack+'exam-eve-paper-'+(grade==='grade-5'?'2':'1')+'.html';
          if(!pathExists(checklist))throw Error('Missing dated exam checklist '+checklist);
          links=`        <a class="exam-link exam-checklist-link" href="${escHtml(checklist)}"><span dir="auto">Open complete English exam checklist</span><small>Check off every study task</small></a>\n        <strong class="exam-sub">Study for this paper on 30 December</strong>\n        <span class="exam-links">\n${resourceLinks}\n        </span>\n`+links;
        }
        // Dated notice links for this exam (overrides.json "notice": one object, or a list in
        // the order to show). They reuse the checklist link, which the grade home lifts to the
        // front of the page, and they disappear with the exam.
        links=[].concat(u.notice||[]).map(n=>{
          if(!pages.includes(n.href))throw Error('Exam notice links a missing page '+n.href);
          return `        <a class="exam-link exam-checklist-link" href="${escHtml(n.href)}"><span dir="auto">${escHtml(n.title)}</span><small>${escHtml(n.label||'')}</small></a>\n`;
        }).join('')+links;
        activeTiles.push(
          `      <div class="exam-tile ${cls}" data-grade-item="${grade}" data-search="${escHtml(search)}">\n`+
          `        <span class="exam-tag">${escHtml(gLabel)} · ${escHtml(dayName?dayName+' ':'')}${escHtml(dateLabel)}${u.time?' · '+escHtml(u.time):''}</span>\n`+
          `        <span class="exam-title">${escHtml(label)}</span>\n`+
          `        <span class="exam-sub">${escHtml((u.scopeSummary||'').slice(0,200))}</span>\n`+
          links+
          `      </div>`
        );
      }
    }
    const activeBody=activeTiles.length
      ? `    <div class="exam-grid">\n${activeTiles.join('\n')}\n    </div>`
      : `    <p class="empty-msg">No exam dates announced yet. The subject shelves below have every revision page.</p>`;
    const examBlock=[
      exStart,
      `    <div class="section-head">`,
      `      <h2>Coming exams</h2>`,
      `      <span class="meta">Dates from the school's Toddle notices and exam schedule · updated ${escHtml(formatShortDate(asOf))}</span>`,
      `    </div>`,
      activeBody,
      `    ${exEnd}`
    ].join('\n');
    idxHtml=idxHtml.slice(0,idxHtml.indexOf(exStart))+examBlock+idxHtml.slice(idxHtml.indexOf(exEnd)+exEnd.length);
  }

  const rvStart='<!-- AUTO:TERM-REVISION -->', rvEnd='<!-- END AUTO:TERM-REVISION -->';
  if(idxHtml.includes(rvStart) && idxHtml.includes(rvEnd)){
    const hubCfg=fs.existsSync('docs/indexes/hub-config.json')?JSON.parse(read('docs/indexes/hub-config.json')):{};
    const since=hubCfg.revisionSince||'9999-12-31';
    const groups=[];
    for(const grade of ['grade-5','grade-6']){
      const cls=grade==='grade-5'?'g5':'g6';
      const gLabel=grade==='grade-5'?'Grade 5':'Grade 6';
      const recent=pages.filter(p=>p.startsWith(grade+'/') && !ARCHIVE_IN_DRAWER.has(p)).map(readPageInfo).filter(i=>i.date && i.date>=since);
      const bySubj=new Map();
      for(const i of recent){ if(!bySubj.has(i.subject)) bySubj.set(i.subject,[]); bySubj.get(i.subject).push(i); }
      const subjects=[...bySubj.keys()].sort((a,b)=>{const ia=SUBJECT_ORDER.indexOf(a), ib=SUBJECT_ORDER.indexOf(b);return (ia<0?99:ia)-(ib<0?99:ib)||a.localeCompare(b);});
      if(!subjects.length) continue;
      const rows=subjects.map(subj=>{
        const sm=SUBJECT_META[subj]||{en:subj,ar:'',kw:subj};
        const list=bySubj.get(subj).sort((a,b)=>b.date.localeCompare(a.date)||a.rel.localeCompare(b.rel));
        const sourceFor=i=>hubCfg.revisionSources?.[i.rel]||{kind:'unknown',label:'Source not yet classified'};
        const search=[gLabel,subj,sm.en,sm.ar,sm.kw,...list.map(i=>i.title)].join(' ').toLowerCase();
        return `        <div class="rev-row" data-grade-item="${grade}" data-search="${escHtml(search)}">\n`+
          `          <span class="rev-subj">${escHtml(sm.en)}</span>\n`+
          `          <span class="rev-links">\n`+[...list].sort((a,b)=>Number((hubCfg.revisionPriority||[]).includes(b.rel))-Number((hubCfg.revisionPriority||[]).includes(a.rel))).map(i=>`            <a class="rev-link" href="${escHtml(i.rel)}"><span dir="auto">${escHtml(i.title.replace(/\s*\((Primary|Grade) [56]\)\s*$/,''))}<span class="rev-provenance rev-source-${escHtml(sourceFor(i).kind)}">${escHtml(sourceFor(i).label)}</span></span><small>${escHtml(formatShortDate(i.date))}</small></a>`).join('\n')+`\n          </span>\n`+
          `        </div>`;
      });
      groups.push(`      <div class="rev-grade ${cls}" data-grade-section="${grade}">\n        <h3>${gLabel}</h3>\n${rows.join('\n')}\n      </div>`);
    }
    const rvBlock=[rvStart,
      `    <div class="section-head">`,
      `      <h2>${escHtml(hubCfg.revisionTitle||'Revision')}</h2>`,
      `      <span class="meta">School-issued sheets first where available · pages made since ${escHtml(formatShortDate(since))}</span>`,
      `    </div>`,
      groups.length?`    <div class="rev-grid">\n${groups.join('\n')}\n    </div>`:`    <p class="empty-msg">No revision pages yet.</p>`,
      `    ${rvEnd}`].join('\n');
    idxHtml=idxHtml.slice(0,idxHtml.indexOf(rvStart))+rvBlock+idxHtml.slice(idxHtml.indexOf(rvEnd)+rvEnd.length);
  }

  if(idxHtml.includes(shStart) && idxHtml.includes(shEnd)){
    const shelfSections=[];
    for(const grade of ['grade-5','grade-6']){
      const cls=grade==='grade-5'?'g5':'g6';
      const gLabel=grade==='grade-5'?'Grade 5':'Grade 6';
      const pLabel=grade==='grade-5'?'Primary 5':'Primary 6';
      const gradePages=pages.filter(p=>
        p.startsWith(grade+'/') &&
        !/^grade-[56]\/computer\/packs\/grade[56]-t\d+-l\d+\.html$/.test(p) &&
        !/^grade-5\/science\/packs\/english-term1\/(?:chapter|lesson)-/.test(p) &&
        !ARCHIVE_IN_DRAWER.has(p)
      );
      const bySubj=new Map();
      for(const p of gradePages){
        const s=p.split('/')[1];
        if(!bySubj.has(s)) bySubj.set(s,[]);
        bySubj.get(s).push(readPageInfo(p));
      }
      const subjects=[...bySubj.keys()].sort((a,b)=>{
        const ia=SUBJECT_ORDER.indexOf(a), ib=SUBJECT_ORDER.indexOf(b);
        return (ia<0?99:ia)-(ib<0?99:ib) || a.localeCompare(b);
      });
      const cards=[];
      for(const subj of subjects){
        const sm=SUBJECT_META[subj]||{en:subj,ar:'',kw:subj};
        const list=bySubj.get(subj).sort((a,b)=>
          (b.date||'').localeCompare(a.date||'') ||
          Number(b.isAssessment)-Number(a.isAssessment) ||
          a.rel.localeCompare(b.rel)
        );
        const primaryList=list.slice(0,5);
        const extraList=list.slice(5);
        const searchTerms=[gLabel,subj,sm.en,sm.ar,sm.kw,...list.flatMap(i=>[i.title,i.date,...i.keywords])].join(' ').toLowerCase();
        const linksHtml=primaryList.map((info,idx)=>{
          const itemCls=idx===0?`link-item primary-${cls}`:(info.isAssessment && info.date>=asOf?'link-item exam-hi':'link-item');
          return `          <a class="${itemCls}" href="${escHtml(info.rel)}"><span dir="auto">${escHtml(info.title)}</span><span class="pill">${escHtml(pagePill(info))}</span></a>`;
        }).join('\n');
        const extraHtml=extraList.length
          ? `\n        <details class="drawer">\n          <summary>More ${escHtml(sm.en)} Pages (${extraList.length})</summary>\n          <div class="compact-links">\n`+
            extraList.map(info=>`            <a class="chip-link" href="${escHtml(info.rel)}" dir="auto">${escHtml(info.title)}</a>`).join('\n')+
            `\n          </div>\n        </details>`
          : '';
        cards.push(
          `      <article class="subj-card" data-search="${escHtml(searchTerms)}">\n`+
          `        <h3>${escHtml(sm.en)}${sm.ar?` <span class="ar-sub">${escHtml(sm.ar)}</span>`:''}</h3>\n`+
          `        <div class="link-list">\n${linksHtml}\n        </div>${extraHtml}\n`+
          `      </article>`
        );
      }
      shelfSections.push(
        `  <section class="grade-shelf" data-grade-section="${grade}" aria-label="${gLabel} Shelf">\n`+
        `    <div class="grade-banner ${cls}">\n`+
        `      <span>${gLabel} · Subject Library</span>\n`+
        `      <small>${pLabel} · 2026–2027 Term 1</small>\n`+
        `    </div>\n`+
        `    <div class="subject-grid">\n${cards.join('\n')}\n    </div>\n`+
        `  </section>`
      );
    }
    const shelvesBlock=[shStart, ...shelfSections, '  '+shEnd].join('\n');
    idxHtml=idxHtml.slice(0,idxHtml.indexOf(shStart))+shelvesBlock+idxHtml.slice(idxHtml.indexOf(shEnd)+shEnd.length);
  }
  write(indexPath,idxHtml);
}

if (process.argv.includes('--fail-if-stale')) {
  const staleGrades = Object.entries(now.grades).filter(([,v]) => v.staleWarning).map(([g,v]) => g + ' (lastFeedChange=' + v.lastFeedChange + ')');
  if (staleGrades.length) {
    console.error('Stale school feed (>48h): ' + staleGrades.join(', '));
    process.exitCode = 1;
  }
}
