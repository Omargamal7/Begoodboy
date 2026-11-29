#!/usr/bin/env python3
"""Verify original school files or restore parts from a legacy checkout."""
from pathlib import Path
import argparse, hashlib, json, os, tempfile

def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
    return h.hexdigest()

def restore(root, check_only=False, strict=False):
    root=root.resolve()
    index = root/'docs/provenance/large-originals.json'
    if not index.is_file():
        index = root/'sources/large-originals.json'
    manifest=json.loads(index.read_text())
    verified, restored, missing, errors = [], [], [], []
    required_missing = []
    for item in manifest['files']:
        target=(root/item['path']).resolve()
        if not target.is_relative_to(root):
            errors.append(('Invalid destination', item['path']))
            print('ERROR invalid destination:', item['path'])
            continue
        if target.exists():
            if target.stat().st_size==item['bytes'] and digest(target)==item['sha256']:
                print('Verified existing:',item['path'])
                verified.append(item['path'])
            else:
                errors.append(('Checksum/size mismatch', item['path']))
                print('ERROR mismatch:', item['path'])
            continue
        if not item.get("parts"):
            print('Missing original (no split parts):', item['path'])
            if item.get('availability') != 'absent-at-audited-baseline':
                required_missing.append(item['path'])
            missing.append(item['path'])
            continue
        if check_only:
            print('Missing original (split parts listed):', item['path'])
            required_missing.append(item['path'])
            missing.append(item['path'])
            continue
        target.parent.mkdir(parents=True,exist_ok=True)
        temp=None
        try:
            with tempfile.NamedTemporaryFile(dir=target.parent,delete=False) as out:
                temp=Path(out.name)
                for part in item['parts']:
                    src=(root/part['path']).resolve()
                    if not src.is_relative_to(root):raise ValueError('Invalid part path')
                    if src.stat().st_size!=part['bytes'] or digest(src)!=part['sha256']:
                        raise ValueError('Corrupt part: '+part['path'])
                    with src.open('rb') as f:
                        for block in iter(lambda:f.read(1024*1024),b''):out.write(block)
            if temp.stat().st_size!=item['bytes'] or digest(temp)!=item['sha256']:
                raise ValueError('Original checksum mismatch: '+item['path'])
            os.replace(temp,target)
            print('Restored and verified:',item['path'])
            restored.append(item['path'])
        except Exception as exc:
            errors.append((str(exc), item['path']))
            print('ERROR restoring:', item['path'], exc)
        finally:
            if temp is not None and temp.exists():temp.unlink()
    total = len(manifest['files'])
    print(f'Summary ({total} entries): verified={len(verified)}, restored={len(restored)}, missing={len(missing)}, errors={len(errors)}')
    if errors or required_missing or (strict and missing):
        raise SystemExit(1)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[2])
    parser.add_argument('--check',action='store_true',help='Audit existing files without writing/restoring')
    parser.add_argument('--strict',action='store_true',help='Exit 1 if any manifest entry is missing')
    args=parser.parse_args()
    restore(args.root, check_only=args.check, strict=args.strict)
