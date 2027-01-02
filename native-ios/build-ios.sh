#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(uname -s)" != Darwin ]]; then
  echo 'La compilación iOS de Tauri v2 necesita macOS y Xcode.' >&2; exit 1
fi
command -v xcodebuild >/dev/null
command -v rustup >/dev/null
rustup target add aarch64-apple-ios
npm ci
npm run build
if [[ ! -d src-tauri/gen/apple ]]; then npm run tauri -- ios init --ci; fi
npm run tauri -- ios build --ci --target aarch64 --no-sign
mkdir -p out
IPA="$(find src-tauri/gen/apple -type f -name '*.ipa' -print | head -1)"
[[ -n "$IPA" ]] || { echo 'No se generó IPA'; exit 1; }
python3 package-icon.py "$IPA" out/Noise-Tauri-4.6.5.ipa web/assets/icons/icon-512.png
python3 - <<'PY'
import zipfile, plistlib
p='out/Noise-Tauri-4.6.5.ipa'
with zipfile.ZipFile(p) as z:
 names=z.namelist()
 name=next(n for n in names if n.startswith('Payload/') and n.count('/')==2 and n.endswith('.app/Info.plist'))
 info=plistlib.loads(z.read(name))
 exe=name.removesuffix('Info.plist')+info['CFBundleExecutable']
 assert exe in names
 assert 'audio' in info.get('UIBackgroundModes',[])
 assert z.read(exe)[:4] in (b'\xcf\xfa\xed\xfe',b'\xca\xfe\xba\xbe'), 'No es ejecutable Mach-O válido'
 print('IPA validado estructuralmente:', info['CFBundleIdentifier'], info['CFBundleShortVersionString'])
PY
