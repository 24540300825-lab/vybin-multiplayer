#!/usr/bin/env python3
"""NHẠC GỐC cho chuyến Noel Expanse — viết riêng, khớp bảng cảnh S01–S16 (src/features/noel/timeline.js).
Âm mẫu nhạc cụ: FluidR3 GM (Frank Wen, giấy phép MIT) qua gleitz/midi-js-soundfonts. Giai điệu, hoà âm, phối khí: viết mới trong file này.
Chạy: score.py <thư mục *.js soundfont> <thư mục ra>  → ride-roof.wav, ride-city.wav, ride-land.wav"""
import sys,re,base64,subprocess,os,json,numpy as np
from scipy.signal import fftconvolve,butter,sosfilt
SF,OUT=sys.argv[1],sys.argv[2]; SR=44100; rng=np.random.default_rng(7)
N=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B']
CA=f'{OUT}/cache'; os.makedirs(CA,exist_ok=True); _js={}; _s={}
def smp(ins,m):
    k=(ins,m)
    if k in _s: return _s[k]
    f=f'{CA}/{ins}-{m}.f32'
    if not os.path.exists(f):
        if ins not in _js: _js[ins]=dict(re.findall(r'"([A-G]b?\d)":\s*"data:audio/mp3;base64,([^"]+)"',open(f'{SF}/{ins}.js').read()))
        d=base64.b64decode(_js[ins][N[m%12]+str(m//12-1)]); r=subprocess.run(['ffmpeg','-v','error','-i','-','-f','f32le','-ac','1','-ar',str(SR),'-'],input=d,capture_output=True).stdout; open(f,'wb').write(r)
    a=np.fromfile(f,'f4').copy(); i=np.argmax(np.abs(a)>.004*max(1e-6,np.abs(a).max())*4); a=a[max(0,i-40):]; _s[k]=a/ (np.abs(a[:SR]).max()+1e-9); return _s[k]
# vị trí dàn nhạc (−1 trái … 1 phải), âm lượng gốc, tiền vang, thời gian vào (s), thời gian tắt (s), lọc
I={'vln':('string_ensemble_1',-.35,.30,.55,.10,.40),'vla':('viola',.15,.16,.5,.09,.35),'cb':('contrabass',.30,.34,.35,.03,.25),'pizz':('pizzicato_strings',-.18,.42,.45,.0,.5),'horn':('french_horn',-.12,.30,.6,.05,.35),'choir':('choir_aahs',.0,.22,.75,.18,.6),
 'cel':('celesta',.28,.56,.55,.0,.9),'box':('music_box',.12,.40,.6,.0,1.2),'glk':('glockenspiel',-.30,.46,.6,.0,1.2),'harp':('orchestral_harp',-.45,.44,.5,.0,1.1),'pno':('acoustic_grand_piano',.05,.42,.4,.0,.7),'tub':('tubular_bells',.42,.46,.7,.0,2.0),'fl':('flute',-.08,.30,.55,.04,.2),'cl':('clarinet',.16,.22,.45,.03,.2),'timp':('timpani',.2,.5,.55,.0,.6),'gtr':('acoustic_guitar_nylon',.24,.34,.35,.0,.6)}
class Bus:
    def __init__(s,dur): s.n=int((dur+6)*SR); s.dry=np.zeros((2,s.n),'f4'); s.wet=np.zeros((2,s.n),'f4')
    def add(s,a,t,pan,g,send):
        i=int(t*SR); 
        if i<0: a=a[-i:]; i=0
        a=a[:max(0,s.n-i)]; th=(pan+1)*np.pi/4; L,R=np.cos(th)*1.414*g,np.sin(th)*1.414*g; j=i+len(a); s.dry[0,i:j]+=a*L; s.dry[1,i:j]+=a*R; s.wet[0,i:j]+=a*L*send; s.wet[1,i:j]+=a*R*send
    def note(s,ins,m,t,d,v=.7,sw=None):
        f,pan,g,send,at,rl=I[ins]; a=smp(f,int(m)); t+=rng.normal(0,.006); L=int((d+rl)*SR); 
        if L>len(a) and at>0:   # nốt ngân dài hơn mẫu: nối vòng phần ngân bằng crossfade
            b=a.copy(); lo,hi=int(len(a)*.35),int(len(a)*.80); xf=int(.25*SR); out=a[:hi].copy()
            while len(out)<L: seg=a[lo:hi].copy(); w=np.linspace(0,1,xf); out[-xf:]=out[-xf:]*np.cos(w*np.pi/2)+seg[:xf]*np.sin(w*np.pi/2); out=np.concatenate([out,seg[xf:]])
            a=out
        a=a[:L].copy(); n=len(a); e=np.ones(n); 
        if at: k=min(n,int(at*(1.6-v)*SR)); e[:k]*=np.sin(np.linspace(0,np.pi/2,k))**2
        r=min(n,int(rl*SR)); e[-r:]*=np.linspace(1,0,r)**1.7
        if sw is not None: x=np.linspace(0,1,n); e*=np.interp(x,[0,1],sw)
        a=a*e
        if v<.62: a=sosfilt(butter(1,1600+7000*v,'low',fs=SR,output='sos'),a)
        s.add(a.astype('f4'),t,pan,g*v**1.4,send)
def jingle(dur=.32,seed=0):
    r=np.random.default_rng(seed); n=int(dur*SR); t=np.arange(n)/SR; a=np.zeros(n)
    for _ in range(34): f=r.uniform(4200,10500); t0=r.exponential(.018); d=r.uniform(.03,.11); a+=np.where(t>t0,np.sin(2*np.pi*f*(t-t0)+r.uniform(0,6))*np.exp(-(t-t0)/d),0)*r.uniform(.3,1)
    return (a/np.abs(a).max()).astype('f4')
JG=[jingle(seed=i) for i in range(6)]
def cresc_noise(d,seed=3):
    n=int(d*SR); r=np.random.default_rng(seed); a=sosfilt(butter(2,[3500,12000],'band',fs=SR,output='sos'),r.normal(size=n)); return (a*np.linspace(0,1,n)**2.6/6).astype('f4')
def P(s):  # "D4" → midi
    m=re.match(r'([A-G])([#b]?)(-?\d)',s); return {'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[m[1]]+{'':0,'#':1,'b':-1}[m[2]]+12*(int(m[3])+1)
CH={'D':['D3','A3','D4','F#4'],'D/F#':['F#3','A3','D4','F#4'],'A':['A2','A3','C#4','E4'],'A/C#':['C#3','A3','C#4','E4'],'Asus':['A2','A3','D4','E4'],'Bm':['B2','B3','D4','F#4'],'G':['G2','B3','D4','G4'],'Gmaj7':['G2','B3','D4','F#4'],'Em7':['E3','B3','D4','G4'],'Em/G':['G2','B3','E4','G4'],'F#':['F#2','A#3','C#4','F#4'],'F#sus':['F#2','B3','C#4','F#4'],'Bm/A':['A2','B3','D4','F#4'],'C':['C3','G3','C4','E4'],'Dsus':['D3','A3','D4','G4'],'A7':['A2','G3','C#4','E4'],'Bb':['Bb2','Bb3','D4','F4'],'B':['B2','A3','D#4','F#4'],'Bsus':['B2','B3','E4','F#4']}
CH={k:[P(x) for x in v] for k,v in CH.items()}
# CHỦ ĐỀ (4 ô, viết mới): bước quãng bốn rồi nở lên; câu trả lời đi xuống bậc sáu. [nốt, phách]
TH=[('A4',1),('D5',1),('E5',.5),('F#5',1.5), ('E5',1),('C#5',.5),('A4',.5),('B4',2), ('B4',1),('E5',1),('F#5',.5),('G5',1.5), ('F#5',.5),('E5',.5),('D5',1),('E5',2)]
TH2=TH[:12]+[('F#5',.5),('E5',.5),('C#5',1),('D5',2)]
HM=['D','A/C#','Bm','Em/G','D/F#','A']     # hoà âm chủ đề (2 phách riêng ở ô 2 và 4)
HB=[('D',4),('A/C#',2),('Bm',2),('Em/G',4),('D/F#',2),('A',2)]; HB2=HB[:-2]+[('A7',2),('D',2)]
class Sec:
    """một đoạn nhạc có số phách tuỳ ý trong khoảng [t0,t1] của phim → nhịp tự co cho khớp mốc hình"""
    def __init__(s,b,t0,t1,beats): s.b,s.t0,s.q=b,t0,(t1-t0)/beats; s.beats=beats
    def t(s,x): return s.t0+x*s.q
    def mel(s,ins,seq,at=0,v=.7,tr=0,leg=.96,upto=99):
        x=at
        for n,d in seq:
            if x-at>=upto: break
            if n: s.b.note(ins,P(n)+tr,s.t(x),min(d,upto-(x-at))*s.q*leg,v*(1.06 if (x%4)==0 else .97))
            x+=d
    def pad(s,ins,ch,at=0,v=.5,tr=0,notes=(1,2,3),sw=None):
        x=at
        for c,d in ch:
            for i in notes: s.b.note(ins,CH[c][i]+tr,s.t(x),d*s.q*.99,v*(.80 if ins in ('vln','choir') else .92),sw)
            x+=d
    def bass(s,ch,at=0,v=.6,tr=0,ins='cb',step=None):
        x=at
        for c,d in ch:
            k=step or d; y=0
            while y<d-1e-6: s.b.note(ins,CH[c][0]+tr-(12 if CH[c][0]+tr>50 else 0),s.t(x+y),k*s.q*.9,v*(1 if y==0 else .85)); y+=k
            x+=d
    def arp(s,ins,ch,at=0,v=.5,tr=0,sub=.5,pat=(0,1,2,3,2,1),up=0):
        x=at; i=0
        for c,d in ch:
            T=CH[c]+[CH[c][1]+12,CH[c][2]+12]; y=0; i=0
            while y<d-1e-6: s.b.note(ins,T[pat[i%len(pat)]%len(T)]+tr+up,s.t(x+y),sub*s.q*1.8,v*(1 if i%2==0 else .8)); y+=sub; i+=1
            x+=d
    def bells(s,at,n,sub=1,g=.05,acc=None):
        k=0
        while k*sub<n: s.b.add(JG[k%6],s.t(at+k*sub),.35 if k%2 else -.2,g*(1 if k%2==0 else .6),.35); k+=1
def gliss(b,t,d,lo,hi,sc,v=.5,ins='harp',tr=0):
    ms=[m for m in range(lo,hi+1) if (m-tr)%12 in sc]; 
    for i,m in enumerate(ms): b.note(ins,m,t+d*(i/len(ms))**.92,.5,v*(.6+.4*i/len(ms)))
def roll(b,m,t,d,v0,v1):
    n=int(d/.052)
    for i in range(n): b.note('timp',m,t+i*d/n,.09,v0+(v1-v0)*(i/n)**1.6)
DM=[2,4,6,7,9,11,1]
def finish(b,dur,name,tail,gain):
    n=int(SR*2.6); r=np.random.default_rng(1); ir=r.normal(size=(2,n))*np.exp(-np.arange(n)/SR/.52); ir=sosfilt(butter(1,5200,'low',fs=SR,output='sos'),ir); ir=sosfilt(butter(1,180,'high',fs=SR,output='sos'),ir); ir[:,:int(.018*SR)]=0; ir/=np.sqrt((ir**2).sum(1,keepdims=True))
    w=np.stack([fftconvolve(b.wet[c],ir[c])[:b.n] for c in (0,1)]); x=b.dry+.62*w; x=sosfilt(butter(2,34,'high',fs=SR,output='sos'),x); x=x+.38*sosfilt(butter(1,2600,'high',fs=SR,output='sos'),x)
    x=x[:,:int((dur+tail)*SR)]*gain; k=int(min(tail,2.5)*SR); x[:,-k:]*=np.cos(np.linspace(0,np.pi/2,k))**1.5
    env=np.abs(x).max(0); h=int(.012*SR); e=np.maximum.reduceat(env,np.arange(0,len(env),h)); g=np.minimum(1,(.80/np.maximum(e,1e-9))**.75); g=np.minimum(np.minimum(g,np.roll(g,1)),np.roll(g,-1)); G=np.interp(np.arange(len(env)),np.arange(len(g))*h,np.convolve(g,np.ones(9)/9,'same')); x=np.tanh(x*np.minimum(G,1)*1.02)*.94
    import wave; wv=wave.open(f'{OUT}/{name}.wav','wb'); wv.setnchannels(2); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((np.clip(x.T,-1,1)*32767).astype('<i2').tobytes()); wv.close(); print(name,x.shape[1]/SR,'đỉnh',round(float(np.abs(x).max()),3))

def roof():
    b=Bus(21.2)
    a=Sec(b,0,10.45,16); h=[('D',4),('G',2),('A/C#',2),('Bm',4),('Em7',2),('Asus',2)]
    a.arp('pizz',h,v=.50,sub=.5,pat=(0,2,1,3),up=0); a.bells(0,16,.5,.035); a.pad('vla',h,v=.32); a.mel('cel',[(None,2),('A5',.5),('F#5',.5),('D5',1),(None,1.5),('B5',.5),('A5',.5),('E5',1.5)],v=.62); a.mel('cl',[('F#4',1.5),('G4',.5),('A4',2),('G4',1),('E4',1),('A4',2)],at=8,v=.5); a.bass(h,v=.38,step=2,ins='pizz',tr=-0)
    c=Sec(b,10.45,15.15,8); h=[('Bm',2),('G',2),('Em7',2),('A7',2)]; c.arp('pizz',h,v=.6,sub=.5,pat=(0,1,2,3)); c.arp('vla',h,v=.36,sub=.25,pat=(1,2)); c.bass(h,v=.55,step=1); c.bells(0,8,.5,.06); c.pad('horn',h,v=.38,notes=(1,2),sw=(.5,1.2)); roll(b,P('A2'),13.6,1.55,.12,.62); b.add(cresc_noise(1.4),13.75,0,.35,.4)
    s=Sec(b,15.15,21.2,10); h=[('D',4),('A/C#',2),('Bm',2),('G',2)]; b.note('timp',P('D2')+12,15.15,.8,.8); gliss(b,15.0,.75,P('D4'),P('D6'),DM,.6); s.mel('vln',TH[:8]+[('B4',2)],v=.78); s.mel('horn',TH[:8]+[('B4',2)],v=.5,tr=-12); s.pad('choir',h,v=.42); s.pad('vla',h,v=.5); s.bass(h,v=.7,step=2); s.bells(0,10,.5,.055); s.arp('harp',h,v=.42,sub=.5,pat=(1,2,3,4,3,2))
    finish(b,21.2,'ride-roof',3.0,1.45)
def city():
    b=Bus(159.7)
    # S04 thành phố mở ra
    gliss(b,.05,1.5,P('A3'),P('A6'),DM,.62); b.note('glk',P('A6'),1.6,2,.5)
    a=Sec(b,0,16.8,28); h0=[('D',4),('Gmaj7',4)]; h=h0+HB+[('G',2),('A',2)]; a.pad('vln',h,v=.46); a.pad('choir',h0+HB[:3],v=.40); a.pad('vla',h,v=.42); a.bass(h,v=.5,step=2); a.arp('harp',h,v=.36,sub=.5,pat=(0,1,2,3,4,3,2,1)); a.mel('cel',[(None,3),('A5',.5),('D6',.5),('C#6',1),('F#5',2.5)],v=.5); a.mel('fl',TH,at=8,v=.66); a.mel('cel',TH,at=8,v=.34,tr=12); a.mel('fl',[('D5',1),('B4',1),('C#5',2)],at=24,v=.52); a.bells(8,20,1,.03)
    # S05A–B bay êm
    q=Sec(b,16.8,24.0,12); h=[('Gmaj7',4),('D/F#',4),('Em7',2),('Asus',2)]; q.pad('vln',h,v=.34); q.arp('gtr',h,v=.46,sub=.5,pat=(0,1,2,3,2,1,2,3)); q.mel('box',[('F#5',1.5),('D5',.5),('B4',2),('A4',1),('D5',1),('F#5',2),('G5',1),('F#5',1),('E5',2)],v=.56); q.bass(h,v=.34)
    # S05C–S06A gió: ostinato thứ, tremolo, cao trào ở chốt 32,35
    w=Sec(b,24.0,28.7,8); h=[('Bm',4),('G',2),('F#sus',2)]; w.arp('vla',h,v=.40,sub=.25,pat=(1,2)); w.pad('vln',h,v=.36,sw=(.4,1.1)); w.arp('pizz',h,v=.5,sub=.5,pat=(0,0,3,0,2,0)); w.bass(h,v=.5,step=1); w.mel('cl',[('F#4',1),('G4',1),('F#4',2),('B4',2),('A#4',2)],v=.5)
    w=Sec(b,28.7,32.35,6); h=[('Bm',2),('Em7',2),('F#',2)]; w.arp('vla',h,v=.5,sub=.25,pat=(1,2,3,2)); w.arp('vln',h,v=.36,sub=.25,pat=(3,2)); w.bass(h,v=.68,step=.5); w.pad('horn',h,v=.46,notes=(1,2),sw=(.6,1.25)); w.bells(0,6,.5,.05); roll(b,P('B2')-0,30.9,1.4,.15,.66); b.add(cresc_noise(1.5),30.85,0,.4,.4)
    # S06C–D qua gió
    r=Sec(b,32.35,36.8,8); h=[('D',4),('G',2),('A',2)]; b.note('timp',P('D2')+12,32.35,.8,.7); r.pad('vln',h,v=.58,tr=0); r.pad('horn',h,v=.5,notes=(1,2,3)); r.mel('vln',[('D5',1),('E5',.5),('F#5',1.5),('A5',1),('G5',1),('F#5',1),('E5',2)],v=.72); r.bass(h,v=.6,step=2); r.arp('harp',h,v=.4,sub=.5); gliss(b,32.3,.6,P('D4'),P('D6'),DM,.5); r.bells(0,8,.5,.045)
    # S07 hạ xuống sông: tinh nghịch, pizz + clarinet
    e=Sec(b,36.8,50.3,24); h=[('D',2),('A/C#',2),('Bm',2),('D/F#',2),('G',2),('D/F#',2),('Em7',2),('A7',2)]+[('D',2),('G',2),('Em7',2),('Asus',2)]; e.arp('pizz',h,v=.56,sub=.5,pat=(0,2,1,3)); e.bass(h,v=.42,step=2); e.mel('cl',[('F#4',.75),('G4',.25),('A4',1),('E4',.5),('A4',.5),('C#5',1),('D5',.75),('C#5',.25),('B4',1),('A4',2),('B4',.75),('C#5',.25),('D5',1),('A4',1),('F#4',1),('G4',.5),('F#4',.5),('E4',1),('A4',2)],v=.62); e.mel('fl',[('D5',.5),('E5',.5),('F#5',.5),('A5',.5),('B5',1),('G5',1),('F#5',.5),('E5',.5),('D5',1),('E5',2)],at=16,v=.6); e.pad('vla',h,v=.28); e.bells(0,24,.5,.036); e.mel('cel',[(None,7),('A5',.25),('B5',.25),('C#6',.25),('D6',.25),(None,7),('E6',.5),('C#6',.5)],v=.42)
    # S08 kênh: dồn nhịp
    c=Sec(b,50.3,55.3,9); h=[('Bm',2),('G',2),('Em7',2),('A7',3)]; c.arp('pizz',h,v=.62,sub=.5,pat=(0,3,1,2)); c.arp('vla',h,v=.44,sub=.25,pat=(1,2,3,2)); c.bass(h,v=.6,step=.5); c.pad('horn',h,v=.36,notes=(1,2),sw=(.6,1.1)); c.bells(0,9,.5,.055); c.mel('vln',[('B4',1),('D5',1),('E5',1),('G5',1),('F#5',1),('E5',1),('A5',3)],v=.56)
    r=Sec(b,55.3,60.0,8); h=[('D',4),('Gmaj7',2),('Asus',2)]; gliss(b,55.2,.6,P('A4'),P('A6'),DM,.45); r.pad('vln',h,v=.50); r.mel('fl',[('F#5',1),('E5',.5),('D5',1.5),('A4',1),('B4',1),('D5',1),('E5',2)],v=.64); r.arp('harp',h,v=.36,sub=.5); r.bass(h,v=.44,step=2); r.bells(0,8,1,.03)
    # S09 túi quà: rón rén → níu
    g=Sec(b,60.0,64.1,8); h=[('Em7',2),('Bm',2),('C',2),('Asus',2)]; g.arp('pizz',h,v=.46,sub=1,pat=(0,2,1,3)); g.mel('cl',[('G4',.5),(None,.5),('B4',.5),(None,.5),('F#4',.5),(None,.5),('D5',1),('E5',.5),(None,.5),('C5',.5),(None,.5),('D5',2)],v=.54); g.pad('vla',h,v=.24)
    g=Sec(b,64.1,67.65,6); h=[('Bm',2),('Em7',2),('A7',2)]; g.arp('vla',h,v=.44,sub=.25,pat=(1,2)); g.arp('pizz',h,v=.58,sub=.5,pat=(0,1,2,3)); g.bass(h,v=.5,step=1); g.mel('horn',[('B3',2),('D4',2),('E4',2)],v=.42); g.mel('fl',[('F#5',1),('G5',1),('A5',1),('B5',1),('C#6',2)],v=.46); b.add(cresc_noise(1.0),66.6,0,.3,.4)
    # S10 niềm vui chung: chủ đề trọn, nhanh
    j=Sec(b,67.65,76.15,16); b.note('timp',P('D2')+12,67.65,.6,.55); j.mel('vln',TH2,v=.74); j.mel('fl',TH2,v=.46,tr=12); j.pad('vla',HB2,v=.42); j.arp('pizz',HB2,v=.5,sub=.5,pat=(0,2,1,3)); j.bass(HB2,v=.56,step=1); j.bells(0,16,.5,.05); j.pad('horn',HB2,v=.32,notes=(1,2)); j.mel('glk',[(None,3.5),('A6',.5),(None,3.5),('F#6',.5),(None,3.5),('D6',.5)],v=.4)
    # S11 hồ băng: hộp nhạc một mình trên nền ngân
    l=Sec(b,76.15,90.55,16); h=[('Gmaj7',4),('D/F#',4),('Em7',4),('Gmaj7',2),('Asus',2)]; l.pad('choir',h,v=.36); l.pad('vln',h,v=.26,tr=0,notes=(2,3)); l.mel('box',[(None,1),('B5',1),('A5',.5),('F#5',1.5),('A5',1),('F#5',.5),('D5',2.5),('E5',1),('G5',1),('F#5',.5),('D5',1.5),('B4',1),('D5',1),('E5',2)],v=.66); l.arp('harp',h,v=.24,sub=1,pat=(0,1,2,3)); l.bass(h,v=.28); l.mel('pno',[('G3',4),('F#3',4),('E3',4),('G3',2),('A3',2)],v=.30)
    # S11D–S12B chuông: ba nhịp 93,15 · 94,35 · 95,55
    k=Sec(b,90.75,96.45,9.5); h=[('Em7',2),('Asus',2)]; k.pad('vla',h,v=.30); k.arp('pizz',h,v=.4,sub=.5,pat=(0,2)); 
    for i,(t,c) in enumerate([(93.15,'D'),(94.35,'G'),(95.55,'A')]):
        for n in CH[c]: b.note('harp',n+12,t,1.1,.52)
        b.note('tub',CH[c][2],t,1.8,.34+.06*i); b.note('vln',CH[c][3],t,1.12,.5+.06*i); b.note('vln',CH[c][2],t,1.12,.46+.06*i); b.note('cb',CH[c][0]-(12 if CH[c][0]>48 else 0),t,1.0,.5)
        for u in (0,.3,.6,.9): b.add(JG[int(u*9)%6],t+u,.2,.045 if u==0 else .028,.3)
    p=Sec(b,96.45,101.85,8); h=[('D',4),('Em/G',2),('A',2)]; p.pad('vln',h,v=.56); p.pad('choir',h,v=.42); p.mel('tub',[('D5',2),('A4',2),('B4',2),('A4',2)],v=.42); p.mel('glk',[('A6',.5),('F#6',.5),('D6',1),('F#6',.5),('E6',.5),('A5',1),('B5',.5),('D6',.5),('E6',1),('F#6',1),('E6',1)],v=.46); p.arp('harp',h,v=.4,sub=.5); p.bass(h,v=.5,step=2); p.bells(0,8,.5,.045); gliss(b,96.4,.7,P('D4'),P('A6'),DM,.5)
    # S13 tiến về cây: xây tầng 10 ô, giữ chưa giải quyết
    m=Sec(b,101.85,124.65,40); h=[('G',4),('A/C#',4),('Bm',4),('D/F#',4),('G',4),('A',4),('Bm/A',4),('Em/G',4),('Em7',4),('Asus',4)]; m.arp('vla',h,v=.40,sub=.5,pat=(1,2,3,2)); m.bass(h[:4],v=.42,step=2); m.bass(h[4:],at=16,v=.56,step=1); m.pad('vln',h[2:],at=8,v=.44,sw=(.85,1.1)); m.pad('horn',h[4:],at=16,v=.40,notes=(1,2)); m.pad('choir',h[6:],at=24,v=.46); m.arp('harp',h[3:],at=12,v=.34,sub=.5)
    m.mel('horn',[('D4',1),('G4',1),('A4',.5),('B4',1.5),('A4',2),('E4',2)],at=0,v=.52); m.mel('cl',[('D4',1),('F#4',1),('A4',2),('F#4',1),('E4',1),('D4',2)],at=8,v=.48); m.mel('vln',[('B4',1),('D5',1),('E5',.5),('G5',1.5),('F#5',2),('E5',2),('D5',1),('F#5',1),('A5',2),('B5',2),('G5',2)],at=16,v=.60); m.mel('vln',[('A5',1),('G5',1),('F#5',2),('E5',4)],at=32,v=.56); m.mel('fl',[('A5',1),('G5',1),('F#5',2),('E5',4)],at=32,v=.40,tr=0); m.bells(0,16,1,.028); m.bells(16,20,.5,.042); m.mel('cel',[(None,3),('F#6',.5),('D6',.5),(None,3),('E6',.5),('C#6',.5),(None,3),('D6',.5),('B5',.5)],at=4,v=.36)
    # S14A–C nín thở; S14C–TC giữ át của Mi trưởng
    n=Sec(b,124.65,130.35,8); h=[('D',2),('G',2),('Em7',2),('Bsus',2)]; n.pad('vln',h,v=.28,notes=(2,3)); n.mel('box',[('F#5',1),('A5',1),('D6',1),('B5',1),('G5',1),('E5',1),('F#5',2)],v=.58); n.arp('pno',h,v=.34,sub=1,pat=(0,1,2,3))
    o=Sec(b,130.35,136.1,8); h=[('Bsus',4),('B',4)]; o.pad('vln',h,v=.40,sw=(.55,1.15)); o.pad('choir',h[1:],at=4,v=.44,sw=(.4,1.2)); o.arp('vla',h,v=.38,sub=.25,pat=(1,2,3,2)); o.bass(h,v=.5,step=2); b.note('glk',P('B6'),132.35,2,.5); b.note('tub',P('B4'),132.35,2,.34); o.mel('harp',[('B3',.5),('E4',.5),('F#4',.5),('B4',.5),('E5',.5),('F#5',.5),('B5',.5),('E6',.5)],v=.44); roll(b,P('B2'),133.55,2.5,.10,.74); b.add(cresc_noise(2.4),133.7,0,.6,.5); gliss(b,135.25,.82,P('B3'),P('B6'),[x+2 for x in DM],.62,tr=0)
    # S15 CÂY SÁNG — Mi trưởng, toàn dàn
    G=Sec(b,136.1,151.25,24); T=2; H=HB+[('D',2),('G',2),('Em/G',2),('A7',2)]; b.note('timp',P('E2')+0+12,136.1,1.2,.95); b.note('tub',P('E5'),136.1,3,.62); b.note('glk',P('E7')-12,136.1,2.5,.6)
    G.mel('vln',TH,v=.88,tr=T); G.mel('vln',TH,v=.5,tr=T+12); G.mel('horn',TH,v=.62,tr=T-12); G.pad('vln',H,v=.52,tr=T); G.pad('choir',H,v=.60,tr=T); G.pad('horn',H,v=.42,tr=T,notes=(1,2)); G.pad('vla',H,v=.5,tr=T); G.bass(H,v=.78,tr=T,step=2); G.arp('harp',H,v=.48,sub=.5,tr=T,pat=(0,1,2,3,4,5,4,3)); G.bells(0,16,.5,.06); G.bells(16,8,1,.035)
    for x in (4,8,12): b.note('timp',P('E3' if x!=8 else 'A2'),G.t(x),.7,.6)
    G.mel('tub',[('E4',4),('F#4',4),('A4',4),('B4',4)],v=.40); G.mel('cel',[(None,2),('B5',.5),('E6',.5),('F#6',.5),('G#6',.5)]*3,v=.42); G.mel('fl',[('F#5',1),('A5',1),('B5',1),('G5',1),('E5',1),('F#5',1),('G5',2)],at=16,v=.62,tr=T); G.mel('vln',[('D5',2),('B4',2),('G4',2),('A4',2)],at=16,v=.52,tr=T)
    # S16 gần nhau rồi về
    z=Sec(b,151.25,159.7,12); H=[('Gmaj7',4),('D/F#',2),('Em7',2),('Asus',2),('D',2)]; z.arp('pno',H,v=.42,sub=.5,tr=T,pat=(0,1,2,3,2,1)); z.mel('box',[('F#5',1),('E5',.5),('D5',2.5),('A4',1),('D5',1),('E5',2),('C#5',2),('D5',2)],v=.60,tr=T); z.pad('vln',H,v=.32,tr=T); z.pad('choir',H,v=.22,tr=T); z.bass(H,v=.30,tr=T)
    finish(b,159.7,'ride-city',4.0,1.45)
def land():
    b=Bus(7.7); T=2; gliss(b,.05,.9,P('E4'),P('E6'),[x+2 for x in DM],.4); s=Sec(b,.1,7.7,10); H=[('G',2),('A7',2),('D',2),('Gmaj7',2),('D',2)]; s.arp('pizz',H,v=.5,sub=.5,tr=T,pat=(0,2,1,3)); s.pad('vln',H,v=.36,tr=T); s.mel('cl',[('B4',.5),('D5',.5),('G5',1),('F#5',.5),('E5',.5),('C#5',1),('D5',2)],v=.6,tr=T); s.mel('cel',[(None,6),('F#5',.5),('A5',.5),('B5',1),('A5',.5),('F#5',.5),('D6',2)],v=.56,tr=T); s.bass(H,v=.4,tr=T,step=2); s.bells(0,5,.5,.04); b.note('tub',P('E4'),s.t(8),3,.24)
    finish(b,7.7,'ride-land',3.6,1.35)
{'roof':roof,'city':city,'land':land}.get(sys.argv[3] if len(sys.argv)>3 else '',lambda:(roof(),city(),land()))()
