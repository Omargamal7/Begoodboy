"""Validate local learner navigation and documentation links with the Python standard library."""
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


def validate(root, files):
    learners = {p for p in files if p.suffix == '.html' and p.parts[0] in ('grade-5', 'grade-6')}
    pages = learners | {Path('index.html')}
    manuals = {p for p in files if p.suffix == '.md' and (
        len(p.parts) == 1 or p.parts[0] == 'docs' and p.parts[1] not in ('text', 'provenance')
    )}
    docs = {p: read_document(root / p) for p in pages | manuals}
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


if __name__ == '__main__':
    listing = subprocess.check_output(['git', 'ls-files', '-co', '--exclude-standard', '-z'], cwd=ROOT)
    files = {Path(p) for p in listing.decode().split('\0') if p and (ROOT / p).is_file()}
    errors, pages, manuals = validate(ROOT, files)
    print(f'Checked {pages} learner pages and {manuals} manuals. {len(errors)} link errors.')
    for error in errors:
        print(error)
    sys.exit(bool(errors))
