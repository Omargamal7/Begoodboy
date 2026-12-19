#!/usr/bin/env node
// Stages a lightweight GitHub Pages artifact (~42 MiB instead of the 1.36 GiB full repo)
// containing only index.html, app/, learner HTML pages, and lightweight pack/assessment assets.
// Excludes grade-*/**/sources/**, grade-*/<subject>/toddle/**, flat B/M/A/W/R-prefixed school files, docs/text/**, and tools/.
// Rewrites relative links pointing into sources/ to GitHub blob URLs in the staged copy only,
// leaving all relative links intact in Git for 100% offline file:// use.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(root);

const outArgIdx = process.argv.indexOf('--out');
const outDir = path.resolve(outArgIdx >= 0 ? process.argv[outArgIdx + 1] : '_site');
const repoSlug = process.env.GITHUB_REPOSITORY || 'Omargamal7/Begoodboy';
const blobBase = `https://github.com/${repoSlug}/blob/main/`;
const MAX_SITE_BYTES = 200 * 1024 * 1024; // Hard safety rail well below Pages' 1 GB cap

const tracked = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
})
  .split('\0')
  .filter(p => p && fs.existsSync(p));

function isWebFile(rel) {
  if (rel === 'index.html' || rel === '.nojekyll') return true;
  if (rel.startsWith('app/')) {
    return !/\.(pdf|zip|docx?|pptx?|mp4|m4a|mp3)$/i.test(rel);
  }
  if (/^grade-[56]\//.test(rel)) {
    if (rel.includes('/sources/')) return false;
    if (/^grade-[56]\/[^/]+\/toddle\//.test(rel)) return false;
    if (/^grade-[56]\/[^/]+\/[BMAWR]\d{2,3}-[^/]+$/.test(rel)) return false;
    if (rel.endsWith('.html')) return true;
    if (/^grade-[56]\/[^/]+\/(packs|assessments)\//.test(rel)) {
      return /\.(js|css|webp|png|svg|jpe?g|json)$/i.test(rel);
    }
  }
  return false;
}

function toGitHubBlobUrl(rawUrl, htmlDir) {
  if (/^(?:https?:|mailto:|tel:|data:|javascript:|#)/i.test(rawUrl)) return null;
  const hashIdx = rawUrl.indexOf('#');
  const urlPath = hashIdx >= 0 ? rawUrl.slice(0, hashIdx) : rawUrl;
  const fragment = hashIdx >= 0 ? rawUrl.slice(hashIdx) : '';
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    decoded = urlPath;
  }
  const resolved = path.posix.normalize(
    htmlDir === '.' ? decoded : path.posix.join(htmlDir, decoded)
  );
  if (!/^grade-[56]\/[^/]+\/(?:sources\/|toddle\/|[BMAWR]\d{2,3}-[^/]+$)/.test(resolved)) return null;
  const encoded = resolved.split('/').map(seg => encodeURIComponent(seg)).join('/');
  return `${blobBase}${encoded}${fragment}`;
}

function rewriteSourcesHref(htmlText, relHtmlPath) {
  const htmlDir = path.posix.dirname(relHtmlPath);
  return htmlText
    .replace(/href="([^"]+)"/g, (full, rawUrl) => {
      const rewritten = toGitHubBlobUrl(rawUrl, htmlDir);
      return rewritten ? `href="${rewritten}"` : full;
    })
    .replace(/("href"\s*:\s*")([^"]+)(")/g, (full, prefix, rawUrl, suffix) => {
      const rewritten = toGitHubBlobUrl(rawUrl, htmlDir);
      return rewritten ? `${prefix}${rewritten}${suffix}` : full;
    });
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

let count = 0;
let totalBytes = 0;
let rewrittenLinks = 0;

for (const rel of tracked.filter(isWebFile)) {
  const dest = path.join(outDir, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (rel.endsWith('.html')) {
    const orig = fs.readFileSync(rel, 'utf8');
    const updated = rewriteSourcesHref(orig, rel);
    if (updated !== orig) {
      const diffs = (updated.match(new RegExp(blobBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length -
                    (orig.match(new RegExp(blobBase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      rewrittenLinks += Math.max(0, diffs);
    }
    fs.writeFileSync(dest, updated, 'utf8');
    totalBytes += Buffer.byteLength(updated, 'utf8');
  } else {
    fs.copyFileSync(rel, dest);
    totalBytes += fs.statSync(dest).size;
  }
  count++;
}

fs.writeFileSync(path.join(outDir, '.nojekyll'), '');

const mib = (totalBytes / (1024 * 1024)).toFixed(2);
console.log(`Staged ${count} web files (${mib} MiB) into ${path.relative(root, outDir) || outDir}; rewrote ${rewrittenLinks} relative sources/ links to GitHub blob URLs.`);
if (totalBytes > MAX_SITE_BYTES) {
  console.error(`Staged Pages artifact (${mib} MiB) exceeds ${MAX_SITE_BYTES / (1024 * 1024)} MiB safety rail.`);
  process.exit(1);
}
