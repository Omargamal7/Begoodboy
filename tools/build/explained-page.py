#!/usr/bin/env python3
"""Build an offline "explained" revision page from a content JSON.

Usage: python3 -I tools/build/explained-page.py tools/source/explained/<name>.json [--check]

The JSON format is described in tools/source/explained/README.md.
The page is one self-contained HTML file: tabs (one per section), learn cards
with user-started read-aloud, and one-question-at-a-time MCQ / True-False
practice that records the first attempt. No network, no external files.
"""
import base64
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

ALLOWED_INLINE = re.compile(
    r'&lt;(/?)(b|i|q|small|span)((?: (?:(?:lang|dir)=&quot;[a-zA-Z-]+&quot;|class=&quot;quran&quot;))*)&gt;')


def inline(text):
    """Escape plain text, then allow a few harmless inline tags back."""
    s = html.escape(str(text), quote=True)

    def put_back(m):
        attrs = m.group(3).replace('&quot;', '"')
        return f'<{m.group(1)}{m.group(2)}{attrs}>'
    return ALLOWED_INLINE.sub(put_back, s)


BLOCK_BAD = re.compile(r'<\s*(script|iframe|object|embed|link|meta|style|img|a)\b', re.I)
EVENT_ATTR = re.compile(r'\son[a-z]+\s*=', re.I)
# The reviewed Grade 6 essay model links to its exact original school PDF
# page. Permit this single literal link, not arbitrary anchors or attributes.
APPROVED_ESSAY_SOURCE_LINK = '<a href="../B06-grade-6-writing-booklet-first-term-2026-2027.pdf#page=34">Original writing booklet · printed p. 32, PDF p. 34</a>'


def block(text):
    s = str(text or '')
    if BLOCK_BAD.search(s.replace(APPROVED_ESSAY_SOURCE_LINK, '')) or EVENT_ATTR.search(s):
        raise SystemExit(f'disallowed markup in block html: {s[:120]!r}')
    return s


QURAN_FONT = ROOT / 'tools/build/fonts/amiri-quran-arabic.woff2'
QURAN_CSS = (
    '@font-face{font-family:"Amiri Quran";src:url(data:font/woff2;base64,%s) format("woff2");font-display:block}\n'
    '.quran[lang=ar]{font-family:"Amiri Quran","Noto Naskh Arabic",serif;font-size:1.7rem;line-height:2.15;font-weight:400;direction:rtl;unicode-bidi:isolate}\n'
    '.verses{list-style:none;margin:0;padding:0!important}\n'
    '.verses li{display:grid;grid-template-columns:2.3rem minmax(0,1fr);gap:.1rem .7rem;padding:.55rem 0;border-top:1px solid var(--line)}\n'
    '.verses li:first-child{border-top:0}\n'
    '.verses li>b{grid-row:1/3;align-self:center;display:grid;place-items:center;width:2.3rem;height:2.3rem;border-radius:50%%;background:var(--ex);color:var(--accent)}\n'
    '.verses .quran{text-align:right}\n'
    '.verses li>span:last-child{line-height:1.5}\n'
    '.qtext small,.opts small,.feedback .why small{display:block;font-weight:400;color:var(--muted);font-size:.92em;margin-top:.2rem}\n'
    '.qtext>.quran,.feedback .why .quran{display:block;text-align:right}\n'
    '.opts .quran{display:inline-block;line-height:1.9}.opts button:has(.quran){direction:rtl}\n'
    '.feedback>b .quran{font-size:1.5rem}\n')


def quran_style():
    """Styles and the embedded Quran font, only for pages with "quran": true."""
    return QURAN_CSS % base64.b64encode(QURAN_FONT.read_bytes()).decode()


FORBIDDEN_OPTION = re.compile(r'\b(all|none) of the (above|previous)\b', re.I)
TF_WARN = re.compile(r"\b(not|no|never|always|all|none|cannot|can't|isn't|aren't|doesn't|don't)\b", re.I)


def check(data):
    problems, warnings = [], []
    src_ids = {s['id'] for s in data['sources']}
    for s in data['sources']:
        if not (ROOT / s['path']).exists():
            problems.append(f"source path missing: {s['path']}")
    seen = set()
    tab_ids = set()
    for t in data['tabs']:
        if t['id'] in tab_ids:
            problems.append(f"duplicate tab id {t['id']}")
        tab_ids.add(t['id'])
        if not t['learn']:
            problems.append(f"tab {t['id']} has no learn cards")
        for ci, c in enumerate(t['learn']):
            if not c.get('src'):
                problems.append(f"{t['id']} card {ci} has no src")
            for s in c.get('src', []):
                if s['s'] not in src_ids:
                    problems.append(f"{t['id']} card {ci}: unknown source {s['s']}")
        for q in t['quiz']:
            qid = q['id']
            if qid in seen:
                problems.append(f'duplicate quiz id {qid}')
            seen.add(qid)
            if not q.get('src'):
                problems.append(f'{qid}: no src')
            for s in q.get('src', []):
                if s['s'] not in src_ids:
                    problems.append(f"{qid}: unknown source {s['s']}")
            if q['type'] == 'mcq':
                opts = q.get('options') or []
                if not 2 <= len(opts) <= 4:
                    problems.append(f'{qid}: {len(opts)} options')
                if len({str(o).strip().lower() for o in opts}) != len(opts):
                    problems.append(f'{qid}: repeated option')
                if not isinstance(q['answer'], int) or not 0 <= q['answer'] < len(opts):
                    problems.append(f'{qid}: answer index invalid')
                for o in opts:
                    if FORBIDDEN_OPTION.search(str(o)):
                        problems.append(f'{qid}: forbidden option {o!r}')
            elif q['type'] == 'tf':
                if not isinstance(q['answer'], bool):
                    problems.append(f'{qid}: tf answer must be true/false')
                plain = re.sub(r'<[^>]+>', '', q['q'])
                if TF_WARN.search(plain):
                    warnings.append(f'{qid}: true/false wording has a negative or absolute word: {plain[:80]!r}')
            else:
                problems.append(f"{qid}: type {q['type']!r} not allowed")
            card = q.get('card')
            if card is not None and not 0 <= card < len(t['learn']):
                problems.append(f'{qid}: card index {card} out of range')
            if q.get('key') not in ('school', 'book'):
                problems.append(f'{qid}: key must be school or book')
    return problems, warnings


def src_text(srcs, sources):
    by_id = {s['id']: s for s in sources}
    parts = []
    for s in srcs:
        label = by_id[s['s']]['label']
        bits = []
        if s.get('printed') is not None:
            bits.append(f"p. {s['printed']}")
        if s.get('pdf') is not None:
            bits.append(f"PDF page {s['pdf']}")
        parts.append(label + (' · ' + ', '.join(bits) if bits else ''))
    return '; '.join(parts)


QUIZ_INTRO = ('<p>There are %d practice questions in all. Every question is choose-the-answer or true/false. '
              'Your first answer to each question is saved on this device, so you can stop and come back.</p>')
SAVED = ('<h3>Saved answers</h3>\n<p><button type="button" id="resetall"%s>'
         'Clear all saved answers on this page</button></p>')


def build(data):
    sources = data['sources']
    tabs = []
    for t in data['tabs']:
        cards = []
        for c in t['learn']:
            cards.append({
                'h': inline(c['h']),
                'html': block(c['html']),
                'example': block(c.get('example', '')),
                'src': html.escape(src_text(c['src'], sources)),
            })
        quiz = []
        for q in t['quiz']:
            item = {
                'id': q['id'], 'type': q['type'], 'q': inline(q['q']),
                'why': inline(q.get('why', '')), 'card': q.get('card'),
                'src': html.escape(src_text(q['src'], sources)),
                'key': q['key'],
            }
            if q['type'] == 'mcq':
                item['options'] = [inline(o) for o in q['options']]
                item['answer'] = q['answer']
            else:
                item['options'] = ['True', 'False']
                item['answer'] = 0 if q['answer'] else 1
            quiz.append(item)
        tabs.append({'id': t['id'], 'title': inline(t['title']), 'cards': cards, 'quiz': quiz})
    page = {
        'key': 'begoodboy:explained:' + data['outPath'],
        'lang': data.get('speechLang') or {'en': 'en-GB', 'de': 'de-DE', 'ar': 'ar-EG'}.get(data['lang'], 'en-GB'),
        'tabs': tabs,
    }
    total_q = sum(len(t['quiz']) for t in tabs)
    parts_list = ''.join(
        f'<li><b>{t["title"]}</b>: {len(t["cards"])} explanation cards, {len(t["quiz"])} practice questions</li>'
        if total_q else f'<li><b>{t["title"]}</b></li>'
        for t in tabs)
    sources_list = ''.join(
        f'<li><b>{html.escape(s["label"])}</b>: <code>{html.escape(s["path"])}</code></li>' for s in sources)
    related = ''
    if data.get('related'):
        related = '<h3>Other pages for this subject</h3><ul>' + ''.join(
            f'<li><a href="{html.escape(r["href"])}">{html.escape(r["label"])}</a></li>'
            for r in data['related']) + '</ul>'
    big = data.get('profile') == 'murad'
    meta = {'title': data['title'], 'date': data.get('date', ''), 'itemCount': total_q,
            'scope': re.sub(r'<[^>]+>', '', data['exam'])[:110], 'keywords': ['explained', 'revision']}
    if data.get('examDate'):
        meta['assessment'] = data['examDate']
    meta_attr = html.escape(json.dumps(meta, ensure_ascii=False), quote=True)
    tpl = (ROOT / 'tools/build/explained-page.template.html').read_text()
    out = (tpl
           .replace('%%LANG%%', html.escape(data['lang']))
           .replace('%%META%%', meta_attr)
           .replace('%%TITLE%%', html.escape(data['title']))
           .replace('%%BODYCLASS%%', 'big' if big else '')
           .replace('%%EXAM%%', inline(data['exam']))
           .replace('%%INTRO%%', block(data['intro']))
           .replace('%%PARTS%%', parts_list)
           .replace('%%QUIZINTRO%%', QUIZ_INTRO % total_q if total_q else '')
           # A page with no scored practice has no saved answers; the script still needs the button.
           .replace('%%SAVED%%', SAVED % '' if total_q else (SAVED % ' hidden').split('\n')[1])
           .replace('%%NOTES%%', block(data.get('parentNotes', '')))
           .replace('%%SOURCES%%', sources_list)
           .replace('%%RELATED%%', related)
           .replace('%%EXTRASTYLE%%', quran_style() if data.get('quran') else '')
           .replace('%%SPEECHSKIP%%', ',.quran' if data.get('quran') else '')
           .replace('%%DATA%%', json.dumps(page, ensure_ascii=False).replace('</', '<\\/')))
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    only_check = '--check' in sys.argv
    status = 0
    for path in args:
        data = json.loads(Path(path).read_text())
        problems, warnings = check(data)
        for w in warnings:
            print(f'{path}: warning: {w}')
        if problems:
            for p in problems:
                print(f'{path}: PROBLEM: {p}')
            status = 1
            continue
        if only_check:
            print(f'{path}: ok')
            continue
        out = ROOT / data['outPath']
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(build(data))
        n = sum(len(t['quiz']) for t in data['tabs'])
        c = sum(len(t['learn']) for t in data['tabs'])
        print(f'{path}: wrote {data["outPath"]} ({len(data["tabs"])} tabs, {c} cards, {n} questions)')
    sys.exit(status)


if __name__ == '__main__':
    main()
