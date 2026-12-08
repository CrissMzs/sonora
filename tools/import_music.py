#!/usr/bin/env python3
"""Encode a folder of legally owned audio to AAC; generate a catalog and cover art when available."""
import argparse, hashlib, json, subprocess
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('input',type=Path);p.add_argument('output',type=Path);p.add_argument('--r2',action='store_true',help='generate private R2 object references');p.add_argument('--qualities',default='96,128');a=p.parse_args()
qualities=[int(x) for x in a.qualities.split(',')];assert all(q in (48,96,128,256) for q in qualities)
a.output.mkdir(parents=True,exist_ok=True);(a.output/'music').mkdir(exist_ok=True);(a.output/'covers').mkdir(exist_ok=True)
rows=[]
for f in sorted(a.input.rglob('*')):
 if f.suffix.lower() not in {'.mp3','.flac','.wav','.m4a','.ogg','.opus','.aac','.alac'} or not f.is_file():continue
 try:
  meta=json.loads(subprocess.check_output(['ffprobe','-v','quiet','-print_format','json','-show_format',str(f)]))['format'];tags={k.lower():v for k,v in meta.get('tags',{}).items()};id=hashlib.sha256(str(f.relative_to(a.input)).encode()).hexdigest()[:20];sources={}
  for q in qualities:
   rel=f'music/{id}-{q}.m4a';subprocess.run(['ffmpeg','-v','error','-y','-i',str(f),'-map','0:a:0','-vn','-map_metadata','-1','-c:a','aac','-b:a',f'{q}k','-movflags','+faststart',str(a.output/rel)],check=True);sources[str(q)]=('r2:' if a.r2 else '')+rel
  cover=f'covers/{id}.jpg';r=subprocess.run(['ffmpeg','-v','error','-y','-i',str(f),'-map','0:v:0','-frames:v','1','-vf','scale=512:512:force_original_aspect_ratio=decrease',str(a.output/cover)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
  if r.returncode or not (a.output/cover).exists():cover=''
  rows.append(dict(id=id,title=tags.get('title',f.stem),artist=tags.get('artist','Desconocido'),album=tags.get('album','Sencillos'),duration=round(float(meta.get('duration',0))),cover=cover,color='#44533d',sources=sources));print('OK',f.name,flush=True)
 except (ValueError,KeyError,subprocess.CalledProcessError) as e:print('ERROR',f.name,e,flush=True)
(a.output/'catalog.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8');print(len(rows),'canciones')
