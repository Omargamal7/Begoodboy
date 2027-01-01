// Run with NODE_PATH pointing at Playwright, as for tools/check/pack.mjs.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {examManifestVersion} from '../family/exam-manifest-source.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'study-homes-'));
const builds = ['github','all','g5','g6'];
const base = name => 'https://' + name + '.pages.dev/';
const errors = [];
let browser;
try {
  for (const site of builds) {
    const out = path.join(dir, site);
    execFileSync(process.execPath, ['tools/build/stage-pages.mjs','--out',out,'--site',site],
      {env:{ ...process.env, G5_URL:base('g5'), G6_URL:base('g6') }});
    if (site === 'g5' || site === 'g6') {
      const foreign = site === 'g5' ? '6' : '5';
      assert.equal(fs.readdirSync(out, {recursive:true}).some(f =>
        new RegExp('(^|/)grade-?' + foreign + '(/|$)').test(f)), false);
      const version=examManifestVersion(JSON.parse(fs.readFileSync(new URL('../family/exam-manifest.json',import.meta.url),'utf8')));
      const marker=' data-exam-version="'+version+'"';
      const canonical=fs.readFileSync(path.join(out,'index.html'),'utf8');
      const fallback=fs.readFileSync(path.join(dir,'github',site+'.html'),'utf8');
      // Only canonical Cloudflare receives the proof digest; private writing
      // assets are intentionally exclusive to G5 canonical. All other grade
      // home bytes must remain identical to the public fallback.
      assert.equal(canonical.split(marker).length,2);
      assert(!fallback.includes('data-exam-version='));
      const writingTags='\n<link rel="stylesheet" href="app/family/writing-assignment.css">\n<script defer src="app/family/writing-assignment.js"></script>';
      assert(!fallback.includes(writingTags));
      if(site==='g5')assert.equal(canonical.split(writingTags).length,2);
      else assert(!canonical.includes(writingTags));
      assert.equal(canonical.replace(marker,'').replace(writingTags,''),fallback);
    }
  }
  browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  const ctx = await browser.newContext({hasTouch:true, isMobile:true, reducedMotion:'reduce'});
  let cleanExamRoutes = false;
  await ctx.route('**/*', async route => {
    const url = new URL(route.request().url());
    const host = builds.find(site => url.origin + '/' === base(site));
    let local = host && path.join(dir, host, decodeURIComponent(url.pathname.slice(1)) || 'index.html');
    // Cloudflare Pages canonicalizes these .html paths to clean URLs; serve
    // the exact staged artifact when the browser requests that canonical URL.
    if (cleanExamRoutes && host && /\/grade-[56]\/english\/packs\/(?:exam-eve-paper-[12]|mid-year-explained|mid-year-reading-vocabulary|mid-year-nonfiction-reading|mid-year-grammar-revision|paper-1-apply)$/.test(url.pathname)) local += '.html';
    if (!local || !fs.existsSync(local)) {
      errors.push(url.href);
      return route.abort();
    }
    await route.fulfill({path:local});
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', e => errors.push(e.message));
  const text = css => p.locator(css).innerText();
  const normalize = s => s.replace(/\s/g,' ');
  const paperTitle = (n,first) => 'English A Level Paper ' + (first ? (n === 5 ? 2 : 1) : (n === 5 ? 1 : 2));
  const paperTopics = {5:{1:['nonfiction','poetry','tenses','speech','sentences','revsheet'],2:['fiction','vocabulary','writing']},
                       6:{1:['nonfiction','grammar-tenses','grammar-sentences','essay'],2:['fiction','vocabulary','poetry']}};
  const tap = css => p.locator(css).first().tap();
  const checkWidth = async () => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), p.url());
  // The generated index deliberately drops elapsed exams. Test against the
  // current dated index and reconcile each active manual timetable entry,
  // rather than freezing the browser at a date the artifact no longer contains.
  const schedule = JSON.parse(fs.readFileSync('docs/indexes/now.json','utf8'));
  const overrides = JSON.parse(fs.readFileSync('docs/indexes/overrides.json','utf8'));
  const asOf = schedule.asOf;
  const clockAt = date => p.clock.setFixedTime(new Date(date+'T09:00:00Z'));
  const dayLabel = date => new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z')).replace(',','');
  const examLabel = a => a.examLabel || ({religion:'Religion',computer:'ICT & Computer',english:'English',german:'German',mathematics:'Mathematics',science:'Science',arabic:'Arabic','social-studies':'Social Studies','professional-skills':'Professional Skills'}[a.subject] || a.subject);
  const expected = n => {
    const grade = 'grade-'+n;
    const actual = schedule.grades[grade].upcomingAssessments;
    for (const a of overrides[grade].filter(a => (a.endDate||a.date)>=asOf)) {
      assert(actual.some(b=>b.date===a.date&&b.subject===a.subject&&b.examLabel===a.examLabel&&b.time===a.time), 'Active timetable entry absent: '+grade+' '+a.date+' '+a.subject);
    }
    return actual;
  };
  await clockAt(asOf);
  for (const [width,height] of [[320,620],[360,640],[412,915],[601,962],[962,601],[1366,768]]) {
    await p.setViewportSize({width,height});
    for (const n of [5,6]) {
      await p.goto(base('all'));
      await checkWidth();
      await tap('.grade-choose.g' + n);
      await p.waitForURL(base('g'+n));
      await checkWidth();
      assert.equal(await p.locator('.seg,.grade-choose,.grade-shelf:not([data-grade-section="grade-' + n + '"])').count(),0);
      assert.equal(await p.locator('.subject-jump').count(), n === 5 ? 9 : 8);
      assert.equal(await p.evaluate(() => Object.keys(window.LESSONS).every(k => k.startsWith('grade'+document.documentElement.dataset.site.slice(-1)))), true);
      const timetable=expected(n);
      const practice=JSON.parse(await p.locator('#practice-data').textContent());
      const first=timetable.find(a => a.pages?.[0] && Object.hasOwn(practice,a.pages[0]));
      const url=new URL(await p.locator('#quick-go').getAttribute('href'),base('g'+n));
      if(first){
        assert.equal(await text('#quick-title').then(normalize).then(v=>v.replace('O-Level','O Level')),examLabel(first).replace('O-Level','O Level'));
        assert((await text('#quick-due')).toLowerCase().includes(dayLabel(first.date).toLowerCase()), JSON.stringify({actual:await text('#quick-due'),expected:dayLabel(first.date),grade:n}));
        assert.equal(url.searchParams.get('theme'),first.date==='2026-12-30'?'dark':null);
        if (first.subject==='religion') assert.equal(url.pathname,'/grade-'+n+'/religion/packs/term-1-explained.html');
      }else{
        assert.match(await text('#quick-due'),/quick practice/i);
      }
      if(timetable.length && width <= 820 && (await p.locator('.schedule h2 button').getAttribute('aria-expanded'))==='false') await tap('.schedule h2 button');
      if(timetable.some(a=>a.pages?.length)) assert(await p.isVisible('.exam-tile .first'));
      const exams = await p.locator('.exam-tile').evaluateAll(tiles => tiles.map(t => [
        t.querySelector('.exam-title').textContent, t.querySelector('.exam-tag span:last-child').textContent]));
      assert.deepEqual(exams,timetable.map(a=>[examLabel(a),(a.endDate&&a.endDate!==a.date?'Week of '+new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(a.date+'T12:00:00Z')):dayLabel(a.date))+(a.time?' · '+a.time:'')]));
      if(width === 360){
        // Verify Religion's retirement from quick-start and correct English
        // paper selection at Jan 4; keep the original five-question filter check.
        if (timetable.some(a=>a.date==='2027-01-03'&&a.subject==='religion')) {
          await clockAt('2027-01-03'); await p.reload();
          assert.equal(await text('#quick-title').then(normalize),'Religion');
          assert.match(await text('#quick-due'), /Sunday 3 Jan/i);
          const links=await p.locator('.exam-tile').filter({has:p.locator('.exam-title',{hasText:/^Religion$/})}).locator('a.exam-link').evaluateAll(ls=>ls.map(a=>a.getAttribute('href')));
          assert.equal(links.length,n===5?2:3);
          assert(links.every(l=>l.startsWith('grade-'+n+'/religion/packs/')));
        }
        if (timetable.some(a=>a.date==='2027-01-04'&&a.subject==='english')) {
          await clockAt('2027-01-04');
          await p.reload();
          assert.equal(await text('#quick-title').then(normalize),paperTitle(n,false));
          assert.match(await text('#quick-due'), /Monday 4 Jan/i);
          const quick = new URL(await p.locator('#quick-go').getAttribute('href'), base('g'+n));
          const file=quick.pathname.slice(1), ids=quick.searchParams.get('quick');
          assert.equal(file,'grade-'+n+'/english/packs/mid-year-explained.html');
          const data=JSON.parse(fs.readFileSync(path.join(dir,'g'+n,file),'utf8').match(/var DATA=(.+);\r?\n/)[1]);
          const allowed=paperTopics[n][n===5?1:2];
          assert.equal(ids.split(',').length,5);
          assert(ids.split(',').every(id=>data.tabs.some(t=>allowed.includes(t.id)&&t.quiz.some(q=>q.id===id))));
        }
        if(n===5&&timetable.some(a=>a.date==='2027-01-05'&&a.subject==='german')){
          await clockAt('2027-01-05');
          await p.reload();
          assert.equal(await text('#quick-title').then(normalize),'German');
          assert.match(await text('#quick-due'), /Tuesday 5 Jan/i);
        }
        await clockAt(asOf);
        await p.reload();
      }
      await tap('#theme-toggle');
      await tap('[data-view="revision"]');
      await checkWidth();
      assert(await p.isVisible('.rev-link'));
      await p.fill('#hub-search','عربي');
      assert(await p.isVisible('.subj-card .page-row:visible'));
      await tap('#clear-search');
      await tap('#home');
      await tap('.subject-jump[data-subject="mathematics"]');
      await checkWidth();
      await tap('#back-subjects');
    }
  }
  await p.setViewportSize({width:360,height:640});
  await p.goto(base('github'));
  await tap('.parent-view-btn');
  await p.waitForURL(/parent/);
  assert.equal(await p.locator('.grade-shelf:visible').count(),2);
  await tap('#home');
  await p.waitForURL(base('github'));
  for (const n of [5,6]) {
    await p.goto(base('github')+'g'+n+'.html');
    await tap('#personalize');
    await p.fill('#nickname','Reader ' + n);
    await tap('dialog button[value=save]');
    await tap('.subject-jump[data-subject=english]');
    await tap('.subj-card:visible .bookmark');
    await p.reload();
    assert.equal(await text('#profile-title'),'Hello, Reader ' + n);
    await tap('[data-view=saved]');
    assert.equal(await p.locator('.saved-link').count(),1);
    assert.match(await p.locator('.saved-link').getAttribute('href'),new RegExp('^grade-'+n+'/'));
  }
  for (const n of [5,6]) {
    const url = base('github') + 'g' + n + '.html';
    await p.goto(url);
    await tap('[data-view=saved]');
    assert.equal(await p.locator('.saved-link').count(),1);
    await tap('#home');
    const count = await p.locator('#quick-pick option').count();
    for (let i=0; i<count; i++) {
      await p.selectOption('#quick-pick', String(i));
      const choice = await text('#quick-title');
      const file = await p.locator('#quick-go').getAttribute('href');
      const quick = new URL(file, base('github'));
      const rel=quick.pathname.slice(1), ids=quick.searchParams.get('quick');
      const html = fs.readFileSync(path.join(dir,'github',rel),'utf8');
      const data = JSON.parse(html.match(/var DATA=(.+);\r?\n/)[1]);
      const questions = ids.split(',').map(id => {
        const t = data.tabs.find(t => t.quiz.some(q => q.id===id));
        const paper=normalize(choice).match(/Paper ([12])$/)?.[1];
        if (paper) assert(paperTopics[n][paper].includes(t.id), 'Wrong paper question: '+id);
        return t.quiz.find(q => q.id===id);
      });
      assert.equal(questions.length,5);
      await tap('#quick-go');
      await p.waitForSelector('.practice .qtext:visible');
      await checkWidth();
      const answer = async idx => {
        await p.locator('.opts button').nth(idx).tap();
        await tap('.practice button.primary');
        assert(await p.isVisible('.feedback .why'));
      };
      const q = questions[0];
      const wrong = (q.answer+1)%q.options.length;
      await answer(wrong);
      await tap('.tolesson');
      assert(await p.isVisible('article .src'));
      await checkWidth();
      await tap('.qnav button:nth-child(2)');
      await answer(q.answer);
      assert(await p.isVisible('.feedback.ok'));
      const first = await p.evaluate(({key,id}) => JSON.parse(localStorage.getItem(key)).first[id],{key:data.key,id:q.id});
      if (!choice.includes('All parts')) assert.deepEqual(first,{c:wrong,ok:false});
      await tap('.qnav button:nth-child(3)');
      await tap('.pack-home');
      await p.waitForURL(url);
      await p.selectOption('#quick-pick',String(i));
      assert.match(await text('#quick-go'), /Resume · 2 of 5/);
      if (i===0 || choice.includes('Paper')) {
        await tap('#quick-go');
        for (const q of questions.slice(1)) {
          await answer(q.answer);
          await tap('.qnav button:nth-child(3)');
        }
        assert.equal(await text('#round-end'),'Practice complete');
        await tap('.pack-home');
        await p.waitForURL(url);
      }
    }
    console.log('Grade ' + n + ' passed ' + count + ' practice choices.');
  }
  await p.goto(base('g6')+'#grade6-science-t1-l1');
  await p.waitForSelector('#app #sit-1');
  await p.goto(base('g5')+'#grade6-science-t1-l1');
  assert(!await p.isVisible('#app #sit-1'));
  // The deployed child Pages redirect .html to extensionless paths.
  cleanExamRoutes = true;
  for (const n of [5,6]) {
    const checklist = base('g'+n)+'grade-'+n+'/english/packs/exam-eve-paper-'+(n===5?2:1);
    await p.goto(checklist);
    await p.waitForURL(checklist);
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.examTheme),'dark');
    assert.equal(await p.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(16, 25, 43)');
    await tap('#exam-theme-toggle');
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.examTheme),'light');
    const routeName = n===5?'mid-year-reading-vocabulary':'mid-year-nonfiction-reading';
    const link=p.locator('.task a[href*="'+routeName+'"]').first();
    await link.evaluate(a=>{const u=new URL(a.href);u.pathname=u.pathname.replace(/\.html$/,'');a.href=u.href;});
    const [opened] = await Promise.all([p.waitForEvent('popup'),link.tap()]);
    await opened.waitForURL(u=>u.pathname.endsWith('/'+routeName));
    assert.equal(new URL(opened.url()).searchParams.get('theme'),'light');
    assert.equal(await opened.evaluate(()=>document.documentElement.dataset.examTheme),'light');
    await opened.close();
    await p.goto(checklist+'?theme=dark');
    assert.equal(await p.evaluate(()=>document.documentElement.dataset.examTheme),'dark');
  }
  console.log('Both Cloudflare clean exam URLs default dark; light choice survives clean-link navigation.');
  assert.deepEqual(errors,[]);
  console.log('Four builds, six viewports, site separation, practice, recovery and binder routes passed.');
} finally {
  await browser?.close();
  fs.rmSync(dir,{recursive:true,force:true});
}
