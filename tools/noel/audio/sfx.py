#!/usr/bin/env python3
"""TIẾNG ĐỘNG cho chuyến Noel Expanse — tổng hợp từ đầu (không lấy mẫu ngoài). Chạy: sfx.py <ra>  → ride-sfx.wav + ride-sfx.json {tên:[giây đầu, dài], loop}
Cú gõ mốc ở giây 0,020: trình duyệt nào giải mã AAC lệch đầu thì audio.js tự đo và bù."""
import sys,json,wave,numpy as np
from scipy.signal import butter,sosfilt,sosfiltfilt,lfilter
OUT=sys.argv[1]; SR=44100; R=np.random.default_rng(11); T=lambda d:np.arange(int(d*SR))/SR
bp=lambda a,lo,hi,o=2:sosfilt(butter(o,[lo,hi],'band',fs=SR,output='sos'),a); lp=lambda a,f,o=2:sosfilt(butter(o,f,'low',fs=SR,output='sos'),a); hp=lambda a,f,o=2:sosfilt(butter(o,f,'high',fs=SR,output='sos'),a)
nz=lambda n:R.normal(size=n); norm=lambda a,p=.9:a/np.abs(a).max()*p
def at(dst,a,t,g=1): i=int(t*SR); j=min(len(dst),i+len(a)); dst[i:j]+=a[:j-i]*g; return dst
def env(n,a,d,p=1): t=np.arange(n)/SR; return np.minimum(1,t/a)*np.exp(-np.maximum(0,t-a)/d)**p
def grains(d,n,f0,f1,dg,shape):   # hạt vỡ của tuyết: nhiều cú nứt rất ngắn
    o=np.zeros(int(d*SR)); 
    for _ in range(n): u=shape(R.random()); k=int(R.uniform(.4,1.6)*dg*SR); f=np.exp(R.uniform(np.log(f0),np.log(f1))); g=nz(k)*np.exp(-np.arange(k)/k*5); at(o,bp(np.concatenate([g,np.zeros(200)]),f*.7,min(f*1.4,18000),1),u*d*.85,R.uniform(.2,1)**2)
    return o
def res(f,d,dur,ph=0): t=T(dur); return np.sin(2*np.pi*f*t+ph)*np.exp(-t/d)
def step(i): a=np.zeros(int(.34*SR)); at(a,res(R.uniform(92,118),.045,.3),.0,.9); at(a,res(R.uniform(230,300),.022,.2),.002,.45); at(a,res(R.uniform(520,680),.010,.1),.003,.2); at(a,grains(.20,46,900,6500,.012,lambda u:u**1.6),.0,.55); return norm(lp(a,7500),.8)
def hoof(i): a=np.zeros(int(.22*SR)); f=R.uniform(300,380); at(a,res(f,.022,.2),0,.9); at(a,res(f*2.35,.011,.1),0,.5); at(a,res(f*4.1,.005,.06),0,.25); at(a,res(95,.03,.2),0,.6); at(a,grains(.12,16,1500,6000,.008,lambda u:u),.004,.25); return norm(a,.7)
def jingle(i,d=.5): t=T(d); a=np.zeros(len(t)); 
def jing(d=.55,n=5):
    t=T(d); a=np.zeros(len(t))
    for _ in range(n):
        t0=R.exponential(.03); 
        for _ in range(7): f=R.uniform(3600,9800); dk=R.uniform(.05,.16); a+=np.where(t>t0,np.sin(2*np.pi*f*(t-t0))*np.exp(-(t-t0)/dk),0)*R.uniform(.3,1)
    return norm(a,.55)
def bell(f0):   # chuông tay đồng: họa âm lệch thật của chuông đúc + tiếng quả lắc
    t=T(2.2); a=sum(g*np.sin(2*np.pi*f0*r*t+k)*np.exp(-t/d) for k,(r,g,d) in enumerate([(.5,.25,.9),(1,.9,.75),(1.003,.35,.7),(1.19,.35,.55),(1.5,.28,.4),(2.0,.65,.42),(2.51,.25,.28),(3.01,.4,.22),(4.17,.26,.13),(5.43,.18,.08),(6.8,.12,.05)])); at(a,bp(nz(int(.02*SR)),2500,9000)*np.exp(-np.arange(int(.02*SR))/90),0,.5); return norm(a*np.minimum(1,t/.0012),.8)
def fric(d,f0,f1,form,rough=.35):   # ma sát gỗ / da: chuỗi xung dính-trượt qua cộng hưởng
    n=int(d*SR); o=np.zeros(n); p=0; 
    while p<n: u=p/n; f=f0+(f1-f0)*np.sin(np.pi*u*.9)+R.normal(0,rough*f0*.25); o[p]=R.uniform(.5,1)*np.sin(np.pi*u)**.7; p+=max(20,int(SR/max(30,f)))
    a=sum(g*lfilter([1-r],[1,-2*r*np.cos(2*np.pi*f/SR),r*r],o) for f,g,r in form); return norm(a*np.sin(np.pi*np.linspace(0,1,n))**.4,.6)
WOOD=[(420,1,.985),(910,.8,.985),(1650,.5,.98),(2700,.25,.97)]; LEA=[(650,1,.97),(1350,.8,.97),(2300,.5,.96),(3600,.3,.95)]
def snap(i): n=int(.22*SR); a=np.zeros(n); k=nz(int(.05*SR))*np.exp(-np.arange(int(.05*SR))/(.006*SR)); at(a,bp(k,1100,8000),0,1); at(a,res(210+20*i,.018,.15),.001,.5); at(a,bp(nz(int(.08*SR))*np.exp(-np.arange(int(.08*SR))/(.018*SR)),500,3500),.018+.006*i,.4); return norm(a,.75)
def strap(i): a=np.zeros(int(.5*SR)); at(a,fric(.24,70+10*i,150+20*i,LEA),0,.55); at(a,snap(1),.20,.7); at(a,res(2850+200*i,.03,.2)+.6*res(4400,.02,.2),.215,.22); return norm(a,.75)
def cloth(i): n=int((.26+.05*i)*SR); e=np.sin(np.pi*np.linspace(0,1,n)**.7)**2; return norm(bp(nz(n),700,5200,1)*e*(1+.5*lp(nz(n),40)*8),.42)
def sweep(d,f0,f1,pk,w=.5,seed=0):   # gió lướt: nhiễu qua dải trượt
    n=int(d*SR); a=nz(n); u=np.linspace(0,1,n); o=np.zeros(n); B=24
    for b in range(B): f=80*2**(b*7.2/B); c=np.log2((f0+(f1-f0)*np.sin(np.pi*np.minimum(1,u/pk*.5 if pk else u))**2)/f); o+=bp(a,f*.88,min(f*1.14,20000),1)*np.exp(-(c/w)**2)/np.sqrt(f)
    e=np.where(u<pk,np.sin(u/pk*np.pi/2)**2,np.cos((u-pk)/(1-pk)*np.pi/2)**2); return norm(o*e,.7)
def sparkle(n,d,down,big): 
    L=int((d+1.4)*SR); a=np.zeros(L); sc=[0,2,4,7,9]; 
    for i in range(n): u=R.random()**(.7 if big else 1); m=88+sc[R.integers(5)]+12*R.integers(0,2)-int(down*u*12)//12*12; f=440*2**((m-69)/12); at(a,res(f,.22+.3*R.random(),.9)+.25*res(f*2.76,.06,.9),u*d,R.uniform(.15,1)*(1-.5*u)); 
    return a
def res2(ns,d=1.5): a=np.zeros(int((d+.4)*SR)); [at(a,res(440*2**((m-69)/12),.42,d)+.22*res(440*2**((m-69)/12)*2,.2,d)+.10*res(440*2**((m-69)/12)*4.1,.05,d),i*.075,.8) for i,m in enumerate(ns)]; return norm(a,.55)
S={}
for i in range(5): S[f'step{i}']=step(i)
for i in range(4): S[f'hoof{i}']=hoof(i)
for i in range(4): S[f'jingle{i}']=jing()
for i,f in enumerate((1174.7,1318.5,1480.0)): S[f'bell{i}']=bell(f)
for i in range(3): S[f'snap{i}']=snap(i)
for i in range(3): S[f'strap{i}']=strap(i)
for i in range(3): S[f'cloth{i}']=cloth(i)
S['creak0']=fric(.55,46,92,WOOD); S['creak1']=fric(.42,60,40,WOOD); S['leather0']=fric(.30,80,130,LEA); S['leather1']=fric(.24,95,150,LEA)
a=np.zeros(int(.6*SR)); at(a,res(74,.07,.5),0,1); at(a,res(190,.03,.3),0,.4); at(a,cloth(1),.0,.5); at(a,fric(.3,50,70,WOOD),.10,.35); S['sit']=norm(a,.8)
a=np.zeros(int(.2*SR)); at(a,res(165,.03,.2),0,.8); at(a,cloth(0),0,.6); at(a,fric(.12,90,120,LEA),.02,.4); S['grip']=norm(a,.6)
a=np.zeros(int(.12*SR)); at(a,res(196,.018,.1),0,.8); at(a,bp(nz(600)*np.exp(-np.arange(600)/110),900,4200),0,.5); S['press']=norm(a,.55)
S['open']=norm(res2([81],.7)*.6+0,.28); S['res0']=res2([69],.8)*.6; S['res1']=res2([81,88]); a=res2([81,88,93]); at(a,jing(.5,6),.12,.35); S['res2']=norm(a,.6)
S['whoosh']=sweep(2.3,160,1500,.55,.7); S['gust0']=sweep(2.0,220,1250,.45,.55); S['gust1']=sweep(1.6,300,1750,.5,.45); S['pass0']=sweep(1.25,240,2300,.42,.75); S['pass1']=sweep(1.05,300,2800,.45,.7)
a=np.zeros(int(1.7*SR)); at(a,res(62,.10,.6),0,1); at(a,res(150,.04,.4),0,.5); at(a,res(66,.09,.6),.13,.7); n=int(1.3*SR); at(a,bp(nz(n),260,3000,1)*np.exp(-np.arange(n)/(.42*SR))*(1+.5*np.sin(np.arange(n)/SR*2*np.pi*19)),.02,.16); at(a,grains(.8,120,900,6500,.014,lambda u:u**1.8),.02,.5); at(a,fric(.4,44,70,WOOD),.18,.3); S['land']=norm(a,.85)
a=np.zeros(int(.5*SR)); at(a,cloth(2),0,.7); at(a,res(120,.03,.2),.05,.5); at(a,bp(nz(int(.2*SR))*env(int(.2*SR),.02,.06),2500,9000),.05,.25); S['catch']=norm(a,.6)
S['star1']=norm(sparkle(26,1.0,1,0),.45); a=sparkle(90,2.4,1,1); at(a,res(55,.5,2)*np.minimum(1,T(2)/.01),0,2.2); at(a,sweep(2.4,300,5200,.12,.9),0,1.2); S['star2']=norm(a,.75); S['twinkle']=norm(sparkle(14,1.3,0,0),.35)
# vòng lặp (stereo riêng hai kênh cho rộng), nối đầu-đuôi bằng crossfade
def loop(f,d,xf=1.0):
    ch=[]; 
    for c in (0,1): a=f(int((d+xf)*SR)); k=int(xf*SR); w=np.linspace(0,np.pi/2,k); h=a[:int(d*SR)].copy(); h[:k]=h[:k]*np.sin(w)+a[int(d*SR):int(d*SR)+k]*np.cos(w); ch.append(h)
    s=np.stack(ch); return s/np.abs(s).max()*.6
def slow(n,f,lo,hi): x=lp(nz(n//64+400),f,2) if 0 else np.interp(np.arange(n),np.linspace(0,n,int(n/SR*f)+3),R.uniform(lo,hi,int(n/SR*f)+3)); return x
LO={'wind':loop(lambda n:(bp(nz(n),70,520,1)*slow(n,1.1,.55,1)+.35*bp(nz(n),500,1600,1)*slow(n,1.7,.2,1)),9),
 'gale':loop(lambda n:bp(nz(n),420,2600,1)*slow(n,2.6,.35,1)+.5*bp(nz(n),1500,2300,2)*slow(n,2.2,.0,1),7),
 'runner':loop(lambda n:bp(nz(n),380,3400,1)*slow(n,14,.55,1)+.6*bp(nz(n),120,420,1),5),
 'city':loop(lambda n:lp(bp(nz(n),160,900,1),900)*slow(n,1.5,.6,1)+.12*bp(nz(n),300,1200,2)*slow(n,5,.0,1)**2,9),
 'river':loop(lambda n:bp(nz(n),500,2600,1)*slow(n,7,.2,1)**2+.4*bp(nz(n),200,700,1)*slow(n,4,.4,1),7)}
buf=np.zeros((2,int(.3*SR))); buf[:,int(.020*SR):int(.020*SR)+30]=.95; idx={}; loops=[]
def put(k,a,lp_=False):
    global buf
    a=np.stack([a,a]) if a.ndim==1 else a
    if not lp_: n=a.shape[1]; r=min(n,int(.012*SR)); a=a.copy(); a[:,-r:]*=np.linspace(1,0,r)
    pre=int(.12*SR) if lp_ else 0; idx[k]=[round((buf.shape[1]+pre)/SR,5),round(a.shape[1]/SR,5)]; A=np.concatenate([a[:,-pre:],a,a[:,:pre]],1) if lp_ else a; buf=np.concatenate([buf,A,np.zeros((2,int(.09*SR)))],1)
    if lp_: loops.append(k)
for k,a in S.items(): put(k,a)
for k,a in LO.items(): put(k,a,True)
w=wave.open(f'{OUT}/ride-sfx.wav','wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(buf.T,-1,1)*32767).astype('<i2').tobytes()); w.close(); json.dump({'mark':.020,'clips':idx,'loops':loops},open(f'{OUT}/ride-sfx.json','w'),separators=(',',':')); print(len(idx),'tiếng ·',round(buf.shape[1]/SR,1),'s')
