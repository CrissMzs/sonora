from pathlib import Path
import shutil, subprocess
base=Path(__file__).resolve().parent
root=base.parent
web=base/'web'
web.mkdir(exist_ok=True)
adapter=(web/'js/native-audio.js').read_bytes()
for name in ('assets','css','js','data','vendor'):
    shutil.copytree(root/name,web/name,dirs_exist_ok=True)
for name in ('index.html','404.html','manifest.json','service-worker.js'):
    shutil.copyfile(root/name,web/name)
(web/'js/native-audio.js').write_bytes(adapter)
for name in ('player','app','mix-editor','downloads'):
    subprocess.run(['patch','-p1','-i',str(base/f'patches/{name}.patch')],cwd=web,check=True)
subprocess.run(['patch','-p1','-i',str(base/'patches/cloud.patch')],cwd=web,check=True)
shutil.copyfile(base/'patches/release.js',web/'js/release.js')
