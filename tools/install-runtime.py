"""Install a verified local copy of the exact runtime used in this prototype.

This source release does not redistribute third-party runtime/model binaries.
Obtain the exact assets from an authorized source; see THIRD-PARTY.md.
The input directory may contain the unpatched or the exact patched bundle.
Do not supply unrelated model archives or modified code.
"""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
manifest = json.loads((root / 'tools/runtime-sha256.json').read_text())
original = manifest.pop('unpatched_index_sha256')
bundle = 'index-AqiXVqzE.js'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('asset_directory', type=Path)
args = parser.parse_args()
src = args.asset_directory.resolve()
dest = root / 'dist/paddle'
dest.mkdir(parents=True, exist_ok=True)

def digest(path):
    if not path.is_file():
        raise SystemExit(f'Missing required asset: {path.name}')
    return hashlib.sha256(path.read_bytes()).hexdigest()

# Verify all files before changing the existing local runtime.
patch_needed = False
for name, expected in manifest.items():
    actual = digest(src / name)
    if name == bundle and actual == original:
        patch_needed = True
    elif actual != expected:
        raise SystemExit(f'Digest mismatch: {name}. Refusing to install a different runtime.')
if src != dest.resolve():
    for name in manifest:
        shutil.copyfile(src / name, dest / name)
if patch_needed:
    subprocess.run([sys.executable, 'tools/patch-paddle.py'], cwd=root, check=True)
for name, expected in manifest.items():
    if digest(dest / name) != expected:
        raise SystemExit(f'Installed asset failed verification: {name}')
print('Exact prototype runtime verified.')
