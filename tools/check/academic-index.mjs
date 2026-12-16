// Cross-check authoring metadata against actual source files, finite page ranges, and now.json.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const text=read('docs/text/manifest.json'), scopes=read('docs/indexes/overrides.json'), now=read('docs/indexes/now.json');
const skipWorktree=new Set(
  execFileSync('git',['ls-files','-v','-z'],{encoding:'utf8',maxBuffer:32*1024*1024})
    .split('\0').filter(line=>line.startsWith('S ')).map(line=>line.slice(2))
);
const fileExists=p=>fs.existsSync(p)||skipWorktree.has(p);
const isoDate=/^\d{4}-\d{2}-\d{2}$/;
for(const grade of ['grade-5','grade-6']){
  if(!Array.isArray(scopes[grade]) || !scopes[grade].length) throw Error('Missing overrides for '+grade);
  for(const a of scopes[grade]){
    if(!isoDate.test(a.date || '')) throw Error('Invalid assessment date for '+grade+' '+a.subject);
    if(!fileExists(a.noticeRef)||!fileExists(a.scheduleRef)) throw Error('Missing notice '+a.subject);
    if(!a.scopeSummary || !a.scopeSummary.trim()) throw Error('Missing scope for '+a.subject);
    for(const c of a.sources || []){
      if(!Array.isArray(c.pdfPages)||c.pdfPages.length!==2||!Array.isArray(c.printedPages)||c.printedPages.length!==2)
        throw Error('Invalid page tuple '+c.source);
      const [lo,hi]=c.pdfPages, [printedStart,printedEnd]=c.printedPages;
      if(!fileExists(c.source)||!text[c.source]||![lo,hi,printedStart,printedEnd].every(Number.isInteger)||
         lo<1||hi<lo||hi>text[c.source].pages.length||printedStart<1||printedEnd-printedStart!==hi-lo||c.verifiedBy!=='image')
        throw Error('Invalid page mapping '+c.source);
    }
  }
  const gNow = now.grades?.[grade];
  if(!gNow || !Array.isArray(gNow.upcomingAssessments)) throw Error('Invalid now.json grade '+grade);
  for(const u of gNow.upcomingAssessments){
    for(const c of u.sources || []){
      if(!Array.isArray(c.pdfPages) || c.pdfPages.some(v => !Number.isInteger(v)))
        throw Error('Null or non-integer pdfPages in now.json for '+grade+' '+u.subject);
    }
  }
}
const guide=read('docs/design/grade-6-checklist.json');
const lines=fs.readFileSync(guide.source,'utf8').split('\n');
for(const c of guide.criteria)if(lines[c.sourceLine-1]!==c.number+'. '+c.criterion)throw Error('Checklist drift: '+c.number);
console.log('Verified scope source paths, page range bounds, now.json consistency and '+guide.criteria.length+' teaching checklist entries');
