from pathlib import Path
exec(Path('native.py').read_text().split("files=json.loads")[0])
exec(Path('orientation-experiment.py').read_text().split("rows=[json.loads")[0])
r=next(json.loads(l) for l in open('box-results.jsonl' if Path('box-results.jsonl').exists() else 'results/box-results.jsonl') if json.loads(l)['id']==9 and json.loads(l)['ratio']==1.8)
items=r['items']; gs=[geometry(i) for i in items]
# Seed nearby groups with strong evidence of quarter-turn text; do not include
# the isolated nonparallel voltage dial characters. Connect neighboring seeds.
seeds=[j for j,i in enumerate(items) if i['vertical'] and vote(i)==1]
remaining=set(seeds);groups=[]
while remaining:
 group=[remaining.pop()]
 for a in group:
  for b in list(remaining):
   if is_neighbor(gs[a],gs[b]):
    remaining.remove(b);group.append(b)
 groups.append(group)
photo=cv2.imread('dist/images/09.jpg')
results=[]
for group in groups:
 if len(group)<2:continue
 p=np.array([p for j in group for p in items[j]['poly']])
 x,y=p.min(axis=0);xx,yy=p.max(axis=0)
 # Add nearby aligned low-confidence/short/unknown boxes so text context is not clipped.
 for j,g in enumerate(gs):
  if j in group:continue
  cx,cy,long,short,ang=g
  if x-130<cx<xx+130 and y-100<cy<yy+100 and (adiff(ang,90)<12 or long/max(short,.1)<1.7):
   poly=np.array(items[j]['poly']);qx,qy=poly.min(axis=0);qxx,qyy=poly.max(axis=0)
   x=min(x,qx);y=min(y,qy);xx=max(xx,qxx);yy=max(yy,qyy)
 h,w=photo.shape[:2]
 margin=26
 x,y,xx,yy=max(0,int(x)-margin),max(0,int(y)-margin),min(w,int(xx)+margin),min(h,int(yy)+margin)
 print('GROUP', [j+1 for j in group],(x,y,xx,yy),flush=True)
 for direction in [-1,1]:
  crop=np.rot90(photo[y:yy,x:xx],direction)
  for scale in [1,1.5,2]:
   img=cv2.resize(crop,None,fx=scale,fy=scale,interpolation=cv2.INTER_CUBIC) if scale!=1 else crop
   for ratio in [1.4,1.8]:
    t=time.perf_counter();out=read(img,ratio);ms=round((time.perf_counter()-t)*1000)
    print('region',direction,scale,ratio,ms,[(i['text'],round(i['score'],3)) for i in out],flush=True)
    results.append(dict(group=[j+1 for j in group],rect=[x,y,xx,yy],direction=direction,scale=scale,ratio=ratio,ms=ms,items=out))
Path('rotated-region-results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
