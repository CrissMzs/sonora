"""Add standard, unoptimised PNGs plus legacy plist keys to an unsigned IPA."""
import pathlib, plistlib, subprocess, sys, tempfile, zipfile

src, dst, source_icon = map(pathlib.Path, sys.argv[1:])
with tempfile.TemporaryDirectory() as tmp:
    root = pathlib.Path(tmp)
    icons = {}
    for stem, base in [('NoiseIcon', 60), ('NoisePadIcon', 76)]:
        for scale in (1, 2, 3):
            name = stem + (f'@{scale}x' if scale > 1 else '') + '.png'
            path = root / name
            subprocess.run(['sips','-s','format','png','-z',str(base*scale),str(base*scale),str(source_icon),'--out',str(path)],check=True,stdout=subprocess.DEVNULL)
            icons[name] = path.read_bytes()
    # These two filenames are used by LiveContainer's own icon cache reader.
    icons['LCAppIconLight.png'] = source_icon.read_bytes()
    icons['LCAppIconDark.png'] = source_icon.read_bytes()
    with zipfile.ZipFile(src) as original, zipfile.ZipFile(dst,'w',compression=zipfile.ZIP_DEFLATED) as out:
        name=next(n for n in original.namelist() if n.startswith('Payload/') and n.count('/')==2 and n.endswith('.app/Info.plist'))
        app=name.removesuffix('Info.plist')
        info=plistlib.loads(original.read(name))
        info['CFBundleIconFile']='NoiseIcon.png'
        info['CFBundleIconFiles']=['NoiseIcon']
        info['CFBundleIcons']={'CFBundlePrimaryIcon':{'CFBundleIconFiles':['NoiseIcon'],'UIPrerenderedIcon':False}}
        info['CFBundleIcons~ipad']={'CFBundlePrimaryIcon':{'CFBundleIconFiles':['NoiseIcon','NoisePadIcon'],'UIPrerenderedIcon':False}}
        info.pop('CFBundleIconName',None)
        for entry in original.infolist():
            if entry.filename==name:
                out.writestr(entry,plistlib.dumps(info,fmt=plistlib.FMT_BINARY))
            elif entry.filename not in {app+k for k in icons}:
                out.writestr(entry,original.read(entry))
        for path,data in icons.items():
            assert data[:8]==b'\x89PNG\r\n\x1a\n'
            out.writestr(app+path,data)
