#!/usr/bin/env python3
"""Trộn tiếng cho phim quay từ mô phỏng: dùng đúng nhật ký phát tiếng của game (window.__noelAudioLog) + đúng tệp nhạc / tiếng động trong assets/noel-audio.
mix.py audio.json thư_mục_wav (ride-*.wav, ride-sfx.wav/json) ra.wav [from to]   — trục thời gian: roof | city | land nối liền"""
import sys,os,json,wave,numpy as np
from scipy.signal import lfilter
log,D,out=json.load(open(sys.argv[1])),sys.argv[2],sys.argv[3]; SR=44100; LR,LC,LL=21.2,float(os.environ.get('CITY',169.8)),float(os.environ.get('LAND',11.9)); T=LR+LC+LL+3.4
def rd(f): w=wave.open(f); return (np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).T/32768).astype('f4')
sfx=rd(f'{D}/ride-sfx.wav'); M=json.load(open(f'{D}/ride-sfx.json')); n=int(T*SR); fx=np.zeros((2,n),'f4'); mu=np.zeros((2,n),'f4'); base={'roof':0,'city':LR,'land':LR+LC}
segs=[(e[1],e[2],e[3]) for e in log if e[0]=='m']; end=[e[1] for e in log if e[0]=='x']
def g(c): # đồng hồ mô phỏng → trục phim
    s=[q for q in segs if q[0]<=c+1e-6]; 
    if not s: return None
    c0,k,t0=s[-1]; return base[k]+t0+(c-c0)
duck=np.ones(n,'f4')
for e in log:
    if e[0]!='p': continue
    t=g(e[1]); 
    if t is None or t<0: continue
    a,d=M['clips'][e[2]]; x=sfx[:,int(a*SR):int((a+d)*SR)]; r=e[5]
    if abs(r-1)>1e-3: k=np.arange(0,x.shape[1]-1,r); x=np.stack([np.interp(k,np.arange(x.shape[1]),c) for c in x])
    i=int(t*SR); x=x[:,:max(0,n-i)]; th=(e[4]+1)*np.pi/4; fx[0,i:i+x.shape[1]]+=x[0]*e[3]*np.cos(th)*1.414; fx[1,i:i+x.shape[1]]+=x[1]*e[3]*np.sin(th)*1.414
    if e[2][:3] in ('res','bel','sta','lan'): dd=.3 if e[2]=='land' else .22; j=min(n,i+int(dd/.55*SR)); duck[i:j]=np.minimum(duck[i:j],1-dd+np.arange(j-i)/SR*.55)
L=[(g(e[1]),e[2]) for e in log if e[0]=='l' and g(e[1]) is not None]; tt=np.array([l[0] for l in L]); grid=np.arange(n)/SR
for k in M['loops']:
    v=np.interp(grid,tt,[l[1].get(k,0) for l in L],right=0); a=np.exp(-1/(.12*SR)); v=lfilter([1-a],[1,-a],v); s,d=M['clips'][k]; x=sfx[:,int(s*SR):int((s+d)*SR)]; idx=np.arange(n)%x.shape[1]; fx+=x[:,idx]*v
e=np.abs(fx).max(0); a=np.exp(-1/(.16*SR)); e=np.maximum(e,lfilter([1-a],[1,-a],e)); fx*=np.where(e>.316,(np.maximum(e,1e-6)/.316)**(1/6-1),1); fx*=.8
EB=LR+150.05; base2={'roof':0,'city':LR,'end':EB}
for k in base2:
    x=rd(f'{D}/ride-{k}.wav'); i=int(base2[k]*SR); x=x[:,:n-i]; nx={'roof':LR}.get(k)
    if nx: j=int((nx-base2[k])*SR); f=np.ones(x.shape[1]); m=min(len(f)-j,int(1.6*SR)); f[j:j+m]=np.linspace(1,0,m)**2; f[j+m:]=0; x=x*f
    mu[:,i:i+x.shape[1]]+=x
y=mu*duck*.45*1.25+fx; fo=int(1.2*SR); y[:,-fo:]*=np.linspace(1,0,fo)**2; y*=float(os.environ['GAIN']) if 'GAIN' in os.environ else min(1.6,.89/np.abs(y).max())
if len(sys.argv)>5: y=y[:,int(float(sys.argv[4])*SR):int(float(sys.argv[5])*SR)]
w=wave.open(out,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y.T,-1,1)*32767).astype('<i2').tobytes()); w.close()
rm=lambda z:round(20*np.log10(np.sqrt((z**2).mean())+1e-9),1); print('nhạc',rm(mu*duck*.5625),'· tiếng động',rm(fx),'· tổng',rm(y),'dB · đỉnh',round(float(np.abs(y).max()),3))
