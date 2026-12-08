from pathlib import Path
import json, subprocess, tempfile, wave
import numpy as np
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parents[1]
items=[('afterglow','Afterglow','Lumen','Nocturnal','#dc875c','#513b4d',108,[48,55,57,53]),('low-tide','Low Tide','Mar Abierto','Horizonte','#438a8e','#163e56',88,[45,52,53,50]),('green-room','Green Room','Lumen','Nocturnal','#9cb66c','#344a36',120,[50,57,55,53]),('blue-hour','Blue Hour','Nébula','Órbita','#777fca','#27304f',94,[53,60,57,55]),('orbit','Orbit','Nébula','Órbita','#e4b95c','#633f3f',116,[48,55,53,58]),('soft-focus','Soft Focus','Mar Abierto','Horizonte','#c49ab1','#4b4567',80,[45,53,50,52])]
svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="115" fill="#111313"/><rect x="84" y="84" width="344" height="344" rx="104" fill="#d9fa83"/><g stroke="#172016" stroke-width="21" stroke-linecap="round"><path d="M172 225v62M214 197v118M256 168v176M298 197v118M340 225v62"/></g></svg>'
(root/'assets/icons/icon.svg').write_text(svg)
for size in (192,512):
 im=Image.new('RGB',(size,size),'#111313');d=ImageDraw.Draw(im);s=size/512;d.rounded_rectangle(tuple(int(x*s) for x in (84,84,428,428)),radius=int(104*s),fill='#d9fa83')
 for x,y1,y2 in [(172,225,287),(214,197,315),(256,168,344),(298,197,315),(340,225,287)]:d.rounded_rectangle(tuple(int(x*s) for x in (x-10,y1-10,x+10,y2+10)),radius=int(10*s),fill='#172016')
 im.save(root/f'assets/icons/icon-{size}.png')
rows=[];sr=44100
for i,(slug,title,artist,album,c1,c2,bpm,chords) in enumerate(items):
 rings=''.join(f'<circle cx="{120+i*31}" cy="{260-i*23}" r="{j}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.5"/>' for j in range(36,290,22))
 shape=f'<ellipse cx="200" cy="200" rx="{145-i*9}" ry="{65+i*12}" transform="rotate({-38+i*19} 200 200)" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="20"/>'
 cover=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="{c1}"/><stop offset="1" stop-color="{c2}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/>{rings}{shape}<text x="23" y="34" fill="#fff" font-family="Arial,sans-serif" font-size="10" letter-spacing="4">SONORA / 0{i+1}</text><text x="23" y="360" fill="#fff" font-family="Arial,sans-serif" font-weight="700" font-size="32">{title}</text><text x="25" y="380" fill="#fff" font-family="Arial,sans-serif" font-size="11" letter-spacing="2">{artist.upper()}</text></svg>'
 (root/f'assets/covers/{slug}.svg').write_text(cover)
 beat=60/bpm;duration=beat*32;n=int(sr*duration);mix=np.zeros(n);rng=np.random.default_rng(i+5)
 def add(start,signal):
  k=int(start*sr);length=min(len(signal),n-k)
  if length>0:mix[k:k+length]+=signal[:length]
 def tone(note,dur,amp):
  t=np.arange(int(sr*dur))/sr;f=440*2**((note-69)/12);env=np.minimum(1,t/.025)*np.minimum(1,(dur-t)/.12)*np.exp(-t/(dur*1.6));return amp*env*(np.sin(2*np.pi*f*t)+.2*np.sin(4*np.pi*f*t))
 for b in range(32):
  rootnote=chords[(b//4)%4];start=b*beat
  if b%4==0:
   for note in [rootnote,rootnote+7,rootnote+12,rootnote+15]:add(start,tone(note,beat*3.95,.036))
  add(start,tone(rootnote-12,beat*.78,.13));t=np.arange(int(.19*sr))/sr;add(start,.20*np.sin(2*np.pi*(51*t+45*(1-np.exp(-t*32))/32))*np.exp(-t*20));
  for j in range(2):
   note=rootnote+[12,19,15,24,19,15,22,19][(b*2+j+i)%8];add(start+j*beat/2,tone(note,beat*.4,.05));t=np.arange(int(.055*sr))/sr;add(start+j*beat/2,rng.normal(0,.014,len(t))*np.exp(-t*65))
  if b%4 in (1,3):
   t=np.arange(int(.12*sr))/sr;add(start,rng.normal(0,.045,len(t))*np.exp(-t*36))
 mix*=np.minimum(1,np.arange(n)/sr/.4)*np.minimum(1,(n-np.arange(n))/sr/1.5);mix=np.clip(mix,-.9,.9);stereo=np.column_stack((mix,np.roll(mix,17)*.98));stereo[:20]=0
 with tempfile.TemporaryDirectory() as tmp:
  wav=Path(tmp)/'demo.wav'
  with wave.open(str(wav),'wb') as w:w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((stereo*32767).astype('<i2').tobytes())
  sources={}
  for q in [48,96,128,256]:
   rel=f'assets/audio/{slug}-{q}.m4a';subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-c:a','aac','-b:a',f'{q}k','-movflags','+faststart',str(root/rel)],check=True);sources[str(q)]=rel
 rows.append(dict(id=slug,title=title,artist=artist,album=album,duration=round(duration),cover=f'assets/covers/{slug}.svg',color=c2,tags=['demo','instrumental','electrónica'],sources=sources))
(root/'data/catalog.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2))
