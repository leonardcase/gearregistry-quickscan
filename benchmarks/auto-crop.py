import cv2, numpy as np, onnxruntime as ort, yaml, pyclipper, json, time, math
from pathlib import Path
from PIL import Image
cv2.setNumThreads(1)
base=Path('models')
def model(name):
 path=base/f'PP-OCRv6_tiny_{name}_onnx_infer'
 opts=ort.SessionOptions(); opts.intra_op_num_threads=1;opts.inter_op_num_threads=1
 return ort.InferenceSession(str(path/'inference.onnx'),sess_options=opts,providers=['CPUExecutionProvider']),yaml.safe_load((path/'inference.yml').read_text())
det,dconf=model('det');rec,rconf=model('rec')
chars=['']+rconf['PostProcess']['character_dict']+[' ']
print('Inputs',det.get_inputs()[0].shape,rec.get_inputs()[0].shape,'dict',len(chars),flush=True)
def infer(s, x):return s.run(None,{s.get_inputs()[0].name:x})[0]
def order(pts):
 pts=np.array(pts,dtype=np.float32); x=pts[np.argsort(pts[:,0])]; l=x[:2][np.argsort(x[:2,1])];r=x[2:][np.argsort(x[2:,1])];return np.array([l[0],r[0],r[1],l[1]])
def cropbox(im,box):
 box=order(box);w=max(np.linalg.norm(box[1]-box[0]),np.linalg.norm(box[2]-box[3]));h=max(np.linalg.norm(box[3]-box[0]),np.linalg.norm(box[2]-box[1]));w,h=max(1,int(w)),max(1,int(h))
 p=cv2.getPerspectiveTransform(box,np.float32([[0,0],[w,0],[w,h],[0,h]]))
 c=cv2.warpPerspective(im,p,(w,h),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
 if h/w>=1.5:c=np.rot90(c)
 return c
def recognize(im):
 h,w=im.shape[:2]; target=48; rw=max(1,int(math.ceil(target*w/h))); width=max(320,rw)
 if width>3200:width=3200
 rw=min(rw,width)
 resized=cv2.resize(im,(rw,target),interpolation=cv2.INTER_LINEAR).astype(np.float32)/255
 inp=np.zeros((target,width,3),np.float32);inp[:,:rw]=(resized-.5)/.5
 y=infer(rec,inp.transpose(2,0,1)[None])[0]
 idx=np.argmax(y,axis=-1);p=np.max(y,axis=-1)
 prev=-1; out=[];scores=[]
 for i,v in enumerate(idx):
  if v!=0 and v!=prev and v<len(chars):out.append(chars[v]);scores.append(float(p[i]))
  prev=v
 return ''.join(out),float(np.mean(scores)) if scores else 0
def boxes(im,ratio):
 h,w=im.shape[:2];scale=min(1,1280/max(h,w)); dh=max(32,round(h*scale/32)*32);dw=max(32,round(w*scale/32)*32)
 resized=cv2.resize(im,(dw,dh)).astype(np.float32)/255.
 inp=((resized-np.array([.485,.456,.406],np.float32))/np.array([.229,.224,.225],np.float32)).transpose(2,0,1)[None]
 prob=infer(det,inp)[0,0];ph,pw=prob.shape
 mask=np.uint8(prob>.2)*255
 contours,_=cv2.findContours(mask,cv2.RETR_LIST,cv2.CHAIN_APPROX_SIMPLE)
 result=[]
 for con in contours[:3000]:
  rect=cv2.minAreaRect(con); p=cv2.boxPoints(rect)
  if min(rect[1])<3:continue
  x,y,bw,bh=cv2.boundingRect(p.astype(np.int32));x0=max(x,0);y0=max(y,0);x1=min(x+bw,pw);y1=min(y+bh,ph)
  if x1<=x0 or y1<=y0:continue
  mk=np.zeros((y1-y0,x1-x0),np.uint8);cv2.fillPoly(mk,[np.int32(p-[x0,y0])],1)
  if cv2.mean(prob[y0:y1,x0:x1],mk)[0]<.4:continue
  distance=cv2.contourArea(p)*ratio/max(cv2.arcLength(p,True),1)
  off=pyclipper.PyclipperOffset();off.AddPath(np.int32(p*100).tolist(),pyclipper.JT_ROUND,pyclipper.ET_CLOSEDPOLYGON)
  paths=off.Execute(distance*100)
  if not paths:continue
  exp=cv2.minAreaRect(np.float32(max(paths,key=len))/100)
  if min(exp[1])<5:continue
  bp=cv2.boxPoints(exp);bp[:,0]=np.clip(bp[:,0]*w/pw,0,w-1);bp[:,1]=np.clip(bp[:,1]*h/ph,0,h-1)
  result.append(bp)
 return sorted(result,key=lambda x:(min(x[:,1]),min(x[:,0])))
def read(im,ratio):
 out=[]
 for b in boxes(im,ratio):
  text,score=recognize(cropbox(im,b))
  if score>=.3:out.append({'text':text,'score':score})
 return out
files=json.loads(Path('dist/manifest.json').read_text())
with open('box-results.jsonl','w') as outf:
 for f in files:
  im=cv2.imread('dist/'+f['image']); h,w=im.shape[:2]
  for ratio in [1.4,1.8]:
   items=[]; st=time.perf_counter()
   for b in boxes(im,ratio):
    crop=cropbox(im,b); t,s=recognize(crop)
    # Orientation ambiguity: compare opposite direction only on vertical or uncertain boxes.
    vertical=(max(b[:,1])-min(b[:,1]))>1.35*(max(b[:,0])-min(b[:,0]))
    alt=None
    if vertical or s<.78:
     t2,s2=recognize(np.rot90(crop,2)); alt={'text':t2,'score':s2}
    items.append({'poly':b.tolist(),'text':t,'score':s,'vertical':bool(vertical),'alt':alt})
   row={'id':f['id'],'name':f['name'],'truth':f['truth'],'w':w,'h':h,'ratio':ratio,'items':items,'ms':round(1000*(time.perf_counter()-st))}
   outf.write(json.dumps(row,ensure_ascii=False)+'\n');outf.flush()
   print(f['name'],ratio,len(items),row['ms'],flush=True)
