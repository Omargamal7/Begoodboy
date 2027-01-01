#!/usr/bin/env node
// Classifies changed git paths for ci-pipeline.yml into minimal browser/skills test scopes.
// Outputs GitHub Actions key=value lines (or JSON with --json).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const FULL_BOTH_PREFIXES = [
  'app/engine/',
  'app/activities/shared/',
  'tools/check/',
  '.claude/skills/playwright-skill/',
];

const FULL_BOTH_EXACT = new Set([
  '.github/workflows/ci-pipeline.yml',
  'tools/build/output.cjs',
  'tools/build/revision-sheet.template.html',
  'tools/build/revision-sheet.mjs',
  'tools/build/study-pack.mjs',
  'tools/build/engine-pack.mjs',
  'tools/build/english-class.js',
  'tools/build/english-revision.js',
  'tools/build/german-revision.js',
]);

const SKILLS_PREFIXES = ['.claude/', '.agents/'];
const SKILLS_EXACT = new Set([
  'tools/setup-skills.sh',
  'tools/sync-skills.mjs',
  '.github/workflows/ci-pipeline.yml',
]);

const G5_FULL_PREFIXES = ['app/lessons/grade-5/', 'app/assets/grade-5/'];
const G5_FULL_EXACT = new Set([
  'tools/build/social-studies-unit1.mjs',
]);

const G6_FULL_PREFIXES = [
  'app/lessons/grade-6/',
  'app/assets/grade-6/',
  'tools/grammar-blocks/',
  'tools/source/science/',
];
const G6_FULL_EXACT = new Set([
  'tools/build/science.js',
  'tools/source/science-author.js',
]);

// Explicit mappings are conservative: unknown, renamed or removed inputs use the
// full suite for their owning grade (or both if ownership is not known).
const DEDICATED = [
  ['climate-quiz', 'grade-5/social-studies/packs/climate-quest.html', 'tools/build/climate-quiz.js'],
  ['grade-5-coordinates', 'grade-5/social-studies/packs/egypt-coordinates.html', 'tools/build/grade-5-coordinates.js'],
  ['grade-5-science-ch2', 'grade-5/science/packs/chapter-02-assessment.html', 'tools/build/grade-5-science-ch2.js'],
  ['grammar-blocks', 'grade-6/english/assessments/2026-11-26-grammar-test/grammar-blocks.html'],
  ['digestion', 'grade-6/science/packs/digestion.html', 'tools/build/digestion.js'],
];
const REVISION = new Map(Object.entries({
  'grade-5-arabic-2026-11-29-grammar-poetry-sheet': 'grade-5/arabic/assessments/2026-11-29-grammar-poetry-sheet.html',
  'grade-5-arabic-2026-11-29-monthly-review': 'grade-5/arabic/assessments/2026-11-29-monthly-review.html',
  'grade-5-arabic-2026-11-29-school-revision-sheet': 'grade-5/arabic/assessments/2026-11-29-school-revision-sheet.html',
  'grade-5-arabic-unit3-lessons-2-3-review': 'grade-5/arabic/packs/unit3-lessons-2-3-review.html',
  'grade-5-computer-2026-12-06-monthly-review': 'grade-5/computer/assessments/2026-12-06-monthly-review.html',
  'grade-5-english-vocabulary-final-revision': 'grade-5/english/packs/vocabulary-final-revision.html',
  'grade-5-english-mid-year-reading-vocabulary': 'grade-5/english/packs/mid-year-reading-vocabulary.html',
  'grade-5-english-mid-year-grammar-revision': 'grade-5/english/packs/mid-year-grammar-revision.html',
  'grade-5-german-semester-revision-sheet': 'grade-5/german/packs/semester-revision-sheet.html',
  'grade-5-computer-term-1-final-revision': 'grade-5/computer/packs/term-1-final-revision.html',
  'grade-5-science-2026-12-02-monthly-review': 'grade-5/science/assessments/2026-12-02-monthly-review.html',
  'grade-5-religion-term-1-review': 'grade-5/religion/packs/term-1-review.html',
  'grade-6-religion-term-1-review': 'grade-6/religion/packs/term-1-review.html',
  'grade-5-arabic-term-1-review': 'grade-5/arabic/packs/term-1-review.html',
  'grade-5-mathematics-term-1-review': 'grade-5/mathematics/packs/term-1-review.html',
  'grade-6-mathematics-term-1-review': 'grade-6/mathematics/packs/term-1-review.html',
  'grade-5-science-term-1-review': 'grade-5/science/packs/term-1-review.html',
  'grade-5-science-question-bank': 'grade-5/science/assessments/2026-12-02-monthly-review.html',
  'grade-5-social-studies-2026-12-03-car-ride': 'grade-5/social-studies/assessments/2026-12-03-car-ride.html',
  'grade-5-social-studies-term-1-end-of-term-review': 'grade-5/social-studies/packs/term-1-end-of-term-review.html',
  'grade-6-computer-2026-12-06-monthly-review': 'grade-6/computer/assessments/2026-12-06-monthly-review.html',
  'grade-6-english-mid-year-grammar-revision': 'grade-6/english/packs/mid-year-grammar-revision.html',
  'grade-6-english-paper-1-nonfiction-selection-2': 'grade-6/english/packs/paper-1-nonfiction-selection-2.html',
  'grade-6-english-mid-year-nonfiction-reading': 'grade-6/english/packs/mid-year-nonfiction-reading.html',
  'grade-6-english-mid-year-fiction-reading': 'grade-6/english/packs/mid-year-fiction-reading.html',
  'grade-6-english-paper-2-model-exam-stories-poem': 'grade-6/english/packs/paper-2-model-exam-stories-poem.html',
  'grade-6-english-paper-2-vocabulary-for-writing': 'grade-6/english/packs/paper-2-vocabulary-for-writing.html',
  'grade-6-computer-term-1-final-revision': 'grade-6/computer/packs/term-1-final-revision.html',
  'grade-6-science-2026-12-02-monthly-review': 'grade-6/science/assessments/2026-12-02-monthly-review.html',
  'grade-6-science-term-1-review': 'grade-6/science/packs/term-1-review.html',
  'grade-6-science-question-bank': 'grade-6/science/assessments/2026-12-02-monthly-review.html',
  'grade6-kana': 'grade-6/arabic/assessments/2026-11-29-kana.html',
}));

const NON_BROWSER_PREFIXES = [
  'docs/',
  'tools/toddle/',
  'tools/text/',
  'tools/index/',
  '.github/',
  '.claude/',
  '.agents/',
];
const NON_BROWSER_EXACT = new Set([
  'README.md',
  'AGENTS.md',
  'CLAUDE.md',
  'latest-summary.md',
  'tools/setup-skills.sh',
  'tools/sync-skills.mjs',
  'tools/build/stage-pages.mjs',
  'tools/build/dispatch-pages-if-site-changed.sh',
]);

// These are the companion file types shipped by stage-pages.mjs for learner packs.
const PACK_ASSET = /^grade-([56])\/[^/]+\/(packs|assessments)\/.*\.(js|css|webp|png|svg|jpe?g|json)$/i;
const hasPrefix = (p, prefixes) => prefixes.some((pre) => p.startsWith(pre));

export function classifyChanges(changedFiles, existsFn = (rel) => fs.existsSync(path.join(root, rel))) {
  if (!Array.isArray(changedFiles)) {
    return {
      browser: true,
      skills: true,
      grades: ['grade5', 'grade6', 'homepage'],
      grade5_mode: 'full',
      grade6_mode: 'full',
      grade5_pages: [],
      grade6_pages: [],
      grade5_suites: [],
      grade6_suites: [],
      homepage: true,
    };
  }

  let skills = false;
  let g5Full = false;
  let g6Full = false;
  const g5Pages = new Set();
  const g6Pages = new Set();
  const g5Suites = new Set();
  const g6Suites = new Set();
  let homepage = false;

  for (const raw of changedFiles) {
    const p = String(raw || '').replace(/^\.\//, '');
    if (!p) continue;

    if (SKILLS_EXACT.has(p) || hasPrefix(p, SKILLS_PREFIXES)) {
      skills = true;
    }

    if (p === '.github/workflows/ci-pipeline.yml' || p === 'tools/check/pack.mjs') homepage = true;
    if (FULL_BOTH_EXACT.has(p) || hasPrefix(p, FULL_BOTH_PREFIXES)) {
      g5Full = true;
      g6Full = true;
      continue;
    }
    if (G5_FULL_EXACT.has(p) || hasPrefix(p, G5_FULL_PREFIXES)) {
      g5Full = true;
      continue;
    }
    if (G6_FULL_EXACT.has(p) || hasPrefix(p, G6_FULL_PREFIXES)) {
      g6Full = true;
      continue;
    }
    if (p === 'index.html') {
      homepage = true;
      continue;
    }
    const dedicated = DEDICATED.find(([, pack, builder]) => p === pack || p === builder);
    if (dedicated && existsFn(dedicated[1])) {
      const [suite, pack] = dedicated;
      if (pack.startsWith('grade-5/')) {
        g5Suites.add(suite);
        g5Pages.add(pack);
      } else {
        g6Suites.add(suite);
        g6Pages.add(pack);
      }
      continue;
    }
    if (dedicated) {
      if (dedicated[1].startsWith('grade-5/')) g5Full = true;
      else g6Full = true;
      continue;
    }
    const revision = p.match(/^tools\/source\/revision\/([^/]+)\.json$/);
    const output = revision && REVISION.get(revision[1]);
    if (output && existsFn(p) && existsFn(output)) {
      (output.startsWith('grade-5/') ? g5Pages : g6Pages).add(output);
      continue;
    }
    if (p.startsWith('tools/source/')) {
      const low = p.toLowerCase();
      if (low.includes('grade-5') || low.includes('grade5')) g5Full = true;
      else if (low.includes('grade-6') || low.includes('grade6')) g6Full = true;
      else { g5Full = true; g6Full = true; }
      continue;
    }
    if (/^grade-5\/.*\.html$/.test(p)) {
      if (existsFn(p)) g5Pages.add(p);
      continue;
    }
    if (/^grade-6\/.*\.html$/.test(p)) {
      if (existsFn(p)) g6Pages.add(p);
      continue;
    }
    const assetGrade = p.match(PACK_ASSET)?.[1];
    if (assetGrade) {
      if (assetGrade === '5') g5Full = true;
      else g6Full = true;
      continue;
    }
    if (p.startsWith('grade-5/') || p.startsWith('grade-6/')) {
      // Non-HTML files under grade-5/grade-6 (updates.json, manifests, PDFs, notes) don't need Playwright.
      continue;
    }
    if (NON_BROWSER_EXACT.has(p) || hasPrefix(p, NON_BROWSER_PREFIXES)) {
      continue;
    }
    // Conservative fallback for any unrecognized path under app/ or tools/build/.
    if (p.startsWith('app/') || p.startsWith('tools/build/')) {
      g5Full = true;
      g6Full = true;
    }
  }

  const grade5_mode = g5Full ? 'full' : (g5Pages.size ? 'pages' : 'none');
  const grade6_mode = g6Full ? 'full' : (g6Pages.size ? 'pages' : 'none');
  const grades = [];
  if (grade5_mode !== 'none') grades.push('grade5');
  if (grade6_mode !== 'none') grades.push('grade6');
  // The full lesson job visits the homepage, but the lightweight smoke checks
  // both grades and navigation independently even on mixed changes.
  if (homepage) grades.push('homepage');

  return {
    browser: grades.length > 0,
    skills,
    grades,
    grade5_mode,
    grade6_mode,
    grade5_pages: grade5_mode === 'pages' ? [...g5Pages].sort() : [],
    grade6_pages: grade6_mode === 'pages' ? [...g6Pages].sort() : [],
    grade5_suites: grade5_mode === 'pages' ? [...g5Suites].sort() : [],
    grade6_suites: grade6_mode === 'pages' ? [...g6Suites].sort() : [],
    homepage,
  };
}

function getChangedFilesFromGit(eventName, baseSha) {
  const git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  try {
    if (eventName === 'push' && baseSha && !/^0+$/.test(baseSha)) {
      git(['cat-file', '-e', `${baseSha}^{commit}`]);
      const out = git(['diff', '--name-only', '--no-renames', '-z', baseSha, 'HEAD']);
      return out.split('\0').filter(Boolean);
    }
    if (eventName === 'pull_request') {
      git(['rev-parse', '--verify', 'HEAD^1']);
      const out = git(['diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD']);
      return out.split('\0').filter(Boolean);
    }
  } catch {
    return null;
  }
  return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const eventName = process.env.GITHUB_EVENT_NAME || '';
  const baseSha = process.env.BASE || '';
  const files = getChangedFilesFromGit(eventName, baseSha);
  const res = classifyChanges(files);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    const lines = [
      `browser=${res.browser}`,
      `skills=${res.skills}`,
      `grades=${JSON.stringify(res.grades)}`,
      `grade5_mode=${res.grade5_mode}`,
      `grade6_mode=${res.grade6_mode}`,
      `grade5_pages=${JSON.stringify(res.grade5_pages)}`,
      `grade6_pages=${JSON.stringify(res.grade6_pages)}`,
      `grade5_suites=${JSON.stringify(res.grade5_suites)}`,
      `grade6_suites=${JSON.stringify(res.grade6_suites)}`,
    ];
    if (process.env.GITHUB_OUTPUT) {
      fs.appendFileSync(process.env.GITHUB_OUTPUT, lines.join('\n') + '\n');
    }
    console.log(lines.join('\n'));
  }
}
