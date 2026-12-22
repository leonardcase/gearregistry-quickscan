import json, math
from pathlib import Path
from collections import Counter
def geometry(i):
 p=i['poly']
 edges=[]
 for a,b in zip(p,p[1:]+p[:1]):
  dx=b[0]-a[0];dy=b[1]-a[1]
  edges.append((math.hypot(dx,dy),math.degrees(math.atan2(dy,dx))%180))
 long,angle=max(edges);short=min(edges)[0]
 return (sum(v[0] for v in p)/4,sum(v[1] for v in p)/4,long,short,angle)
def adiff(a,b):return abs((a-b+90)%180-90)
def is_neighbor(a,b):
 ax,ay,al,ash,aa=a;bx,by,bl,bsh,ba=b
 if al/max(ash,.1)<1.5 or bl/max(bsh,.1)<1.5 or adiff(aa,ba)>6:return False
 rad=math.radians(aa)
 dx,dy=bx-ax,by-ay
 parallel=abs(dx*math.cos(rad)+dy*math.sin(rad))
 perp=abs(-dx*math.sin(rad)+dy*math.cos(rad))
 return parallel <= .5*(al+bl)+75 and perp<=max(65,min(130,2.2*max(ash,bsh))) and math.hypot(dx,dy)<260
def vote(i):
 alt=i.get('alt')
 if not alt:return None
 if max(len(i['text']),len(alt['text']))<5:return None
 if alt['score']>=.85 and alt['score']-i['score']>=.18:return 1
 if i['score']>=.85 and i['score']-alt['score']>=.18:return -1
 return None
def choose(items):
 gs=[geometry(i) for i in items]; changes=[]; out=[]
 for j,i in enumerate(items):
  alt=i.get('alt')
  base=bool(alt and alt['score']>i['score']+.05)
  selected=base
  votes=[(k+1,vote(other)) for k,other in enumerate(items) if k!=j and is_neighbor(gs[j],gs[k]) and vote(other)]
  if alt and alt['score']>=.6 and i['score']-alt['score']<=.35:
   positive=[k for k,v in votes if v==1];negative=[k for k,v in votes if v==-1]
   if len(positive)>=2 and not negative:
    selected=True
  if selected!=base:changes.append({'box':j+1,'old':i['text'],'new':alt['text'],'score':i['score'],'alt_score':alt['score'],'votes':votes})
  out.append(alt['text'] if selected else i['text'])
 return out,changes
def norm(s):return ''.join(s.upper().split())
rows=[json.loads(l) for l in open('box-results.jsonl' if Path('box-results.jsonl').exists() else 'results/box-results.jsonl')]
tot=Counter()
for r in rows:
 out,changes=choose(r['items'])
 original=[i['alt']['text'] if i.get('alt') and i['alt']['score']>i['score']+.05 else i['text'] for i in r['items']]
 if r['truth']:
  before=any(norm(r['truth']) in norm(v) for v in original);after=any(norm(r['truth']) in norm(v) for v in out)
  tot[(r['ratio'],'before')]+=before;tot[(r['ratio'],'after')]+=after
  if before!=after:print('SERIAL CHANGE',r['name'],before,after)
 if changes:print(r['name'],r['ratio'],json.dumps(changes,ensure_ascii=False))
print('raw serial presence',tot)
# report groups of genuinely non-cardinal, nearby parallel boxes (not dial radial letters)
for r in rows:
 if r['ratio']!=1.8:continue
 gs=[geometry(i) for i in r['items']]
 candidates=[j for j,g in enumerate(gs) if g[2]/max(g[3],.1)>2 and abs((g[4]+45)%90-45)>4 and r['items'][j]['score']>.4]
 pairs=[(a+1,b+1) for a in candidates for b in candidates if b>a and is_neighbor(gs[a],gs[b])]
 if pairs:print('SKEW',r['name'],pairs,[(j+1,round(gs[j][4],1)) for j in candidates])
