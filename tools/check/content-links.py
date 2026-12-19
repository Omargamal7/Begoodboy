"""Validate local learner navigation and documentation links with the Python standard library."""
import argparse
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, unquote
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        for key in ('id', 'name') if tag == 'a' else ('id',):
            if attrs.get(key):
                self.ids.add(attrs[key])
        for key in ('href', 'src'):
            ref = attrs.get(key)
            if ref and not ref.startswith('data:'):
                self.links.append((ref, tag == 'a' and key == 'href'))


def read_document(file):
    doc = Document()
    text = file.read_text(encoding='utf-8')
    if file.suffix == '.html':
        doc.feed(text)
        return doc
    # Example code may contain placeholders or templates, never navigable links.
    text = re.sub(r'(?ms)^ {0,3}(`{3,}|~{3,})[^\n]*\n.*?^ {0,3}\1\s*$', '', text)
    text = re.sub(r'`[^`\n]*`', '', text)
    for match in re.finditer(r'\[[^\]\n]+\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)', text):
        doc.links.append((match[1] or match[2], False))
    for heading in re.findall(r'^#{1,6}\s+(.+?)\s*#*$', text, re.M):
        slug = re.sub(r'[^\w -]', '', heading.lower()).replace(' ', '-')
        candidate = slug
        counter = 0
        while candidate in doc.ids:
            counter += 1
            candidate = f'{slug}-{counter}'
        doc.ids.add(candidate)
    return doc


def collect_documents(root, files):
    learners = {p for p in files if p.suffix == '.html' and p.parts[0] in ('grade-5', 'grade-6')}
    pages = learners | {Path('index.html')}
    manuals = {p for p in files if p.suffix == '.md' and (
        len(p.parts) == 1 or p.parts[0] == 'docs' and p.parts[1] not in ('text', 'provenance')
    )}
    docs = {p: read_document(root / p) for p in pages | manuals}
    return docs, pages, learners, manuals


def validate(root, documents):
    docs, pages, learners, manuals = documents
    edges = {p: set() for p in pages}
    errors = []
    for p, doc in docs.items():
        for ref, navigable in doc.links:
            url = urlsplit(ref)
            if url.scheme or url.netloc:
                continue
            name = unquote(url.path)
            target = (root / p.parent / name).resolve() if name else root / p
            if not target.is_relative_to(root) or not target.exists():
                errors.append(f'{p}: missing local target {ref}')
                continue
            if target.is_dir() and (target / 'index.html').exists():
                target /= 'index.html'
            dest = target.relative_to(root)
            if url.fragment and target.suffix in ('.html', '.md'):
                if dest not in docs:
                    # Targets outside the authoring manuals are read only for cited anchors.
                    ids = read_document(target).ids
                else:
                    ids = docs[dest].ids
                if unquote(url.fragment) not in ids:
                    errors.append(f'{p}: missing anchor {ref}')
            if p in pages and navigable and dest in pages:
                edges[p].add(dest)
    reachable = set()
    todo = [Path('index.html')]
    while todo:
        current = todo.pop()
        if current not in reachable:
            reachable.add(current)
            todo.extend(edges[current] - reachable)
    errors.extend(f'{p}: unreachable from index.html' for p in learners - reachable)
    return sorted(set(errors)), len(learners), len(manuals)


def materialize_referenced_pdfs(root, docs):
    # Only restore tracked files Git explicitly omitted. A broken link must
    # still fail validation, and a locally deleted file must stay deleted.
    raw = subprocess.check_output(['git', 'ls-files', '-v', '-z'], cwd=root)
    omitted = {Path(row[2:]) for row in raw.decode().split('\0') if row.startswith('S ')}
    candidates = set()
    for p, doc in docs.items():
        for ref, _ in doc.links:
            url = urlsplit(ref)
            if not url.scheme and not url.netloc and url.path:
                candidates.add((root / p.parent / unquote(url.path)).resolve())

    # Pack builders stat their configured canonical sources independently of
    # the output HTML, which may not yet contain a link to a newly added source.
    for config in (root / 'tools/source/revision').glob('*.json'):
        spec = json.loads(config.read_text(encoding='utf-8'))
        by_key = spec.get('sources')
        refs = list(by_key.values()) if isinstance(by_key, dict) else []
        refs.append(spec.get('source'))
        candidates.update((root / ref).resolve() for ref in refs if isinstance(ref, str))

    needed = []
    for path in candidates:
        if path.is_relative_to(root) and not path.exists():
            rel = path.relative_to(root)
            parts = rel.parts
            if (parts and parts[0] in ('grade-5', 'grade-6')
                    and ((len(parts) >= 4 and parts[2] in ('sources', 'toddle'))
                         or (len(parts) == 3 and re.match(r'[BMAWR]\d{2,3}-', parts[2])))
                    and rel.suffix.lower() == '.pdf'
                    and rel in omitted):
                needed.append(rel.as_posix())
    if needed:
        subprocess.run(['git', '--literal-pathspecs', 'checkout', '--ignore-skip-worktree-bits',
                        'HEAD', '--', *sorted(needed)], cwd=root, check=True)
    print(f'Materialized {len(needed)} referenced source PDFs.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--materialize-referenced-pdfs', action='store_true',
                        help='Restore only referenced PDFs omitted by sparse checkout')
    args = parser.parse_args()
    listing = subprocess.check_output(['git', 'ls-files', '-co', '--exclude-standard', '-z'], cwd=ROOT)
    files = {Path(p) for p in listing.decode().split('\0') if p and (ROOT / p).is_file()}
    documents = collect_documents(ROOT, files)
    if args.materialize_referenced_pdfs:
        materialize_referenced_pdfs(ROOT, documents[0])
    errors, pages, manuals = validate(ROOT, documents)
    print(f'Checked {pages} learner pages and {manuals} manuals. {len(errors)} link errors.')
    for error in errors:
        print(error)
    sys.exit(bool(errors))
