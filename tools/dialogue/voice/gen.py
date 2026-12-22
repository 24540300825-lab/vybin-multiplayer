"""python3 gen.py [id,...] — thu 159 câu EN: Kokoro (Apache-2.0) + chỉ đạo từng câu (direct.py). wav/ = nguồn 48 kHz mono 16 bit."""
import sys,json,re,parselmouth
from parselmouth.praat import call
from scipy.signal import resample_poly
from vo import *; from direct import D,C
BANK='/home/claude/dlg/VIBELAB_BIN_VY_ENGLISH_DIALOGUE/VIBELAB_Ambient_Dialogue_Bank.EN-VO.json'
T={t['lineId']:t for e in json.load(open(BANK))['entries'] for t in e['turns']}
CAST={'bin':{'am_michael':.65,'am_puck':.35},'vy':{'af_heart':.75,'af_bella':.25}}; WH={'bin':('am_michael',.0),'vy':('af_nicole',1.)}
FIX=[('həm','hmː'),('ˌɛmˈɛm','mː'),('ˈeɪ, ˌɪɾəl','ˈɛ, ˌɪɾəl'),('jˈɛh','jˈɛə'),('ɐɡˈɛn','əɡˈɛn'),('ðɪsd bˈiː','ðˈɪsəd bi')]
from misaki import en as _en
_g=_en.G2P(trf=False,british=False,fallback=lambda tk:(OOV.get(tk.text.lower()) or miss(tk.text),3))
OOV={'vy':'vˈi','eh':'ˈɛ','ahh':'ˈɑ','jeez':'ʤˈiz',"this'd":'ðˈɪsəd','ugh':'ˈʌɡ','hmm':'hmː','mm':'mː','ooh':'ˈu'}
def miss(w): raise KeyError('thiếu phiên âm '+w)
def ph(t):
    """bộ phiên âm mà Kokoro được huấn luyện (misaki) — không dùng espeak"""
    for a,b in (('Vy','vˈi'),('Eh','ˈɛ'),('nah','nˈɑ'),('Ahh','ˈɑː')): t=re.sub(rf'\b{a}\b',f'[{a}](/{b}/)',t)
    return _g(t)[0].strip()
def syn(t,who,sp,wh,row):
    spec=dict(CAST[who]); n,k=WH[who]
    if wh*k: spec[n]=wh*k
    p=ph(t); v=voice(spec); i=min(509,len(p)+row); v=np.repeat(v[i:i+1],510,0)
    a,sr=kok().create(p,voice=v,speed=sp,is_phonemes=True,trim=False); return np.asarray(a,np.float32),sr
def env(a,sr):
    n=sr//200; m=len(a)//n; return 20*np.log10(np.sqrt((a[:m*n].reshape(m,n)**2).mean(1))+1e-7),n
def gaps(a,sr,k):
    """k khe lặng dài nhất bên trong câu"""
    e,n=env(a,sr); th=e.max()-34; q=e<th; out=[];i=0
    while i<len(q):
        if q[i]:
            j=i
            while j<len(q) and q[j]: j+=1
            if i>4 and j<len(q)-4 and j-i>=5: out.append((j-i,i*n,j*n))
            i=j
        else: i+=1
    return sorted(sorted(out,reverse=True)[:k],key=lambda x:x[1])
def shape(a,sr,c):
    """đường cao độ: dịch, giãn biên độ quanh trung vị, dốc cuối câu — PSOLA, giữ âm sắc"""
    s=parselmouth.Sound(a.astype(float),sr); f=s.to_pitch(.01,75,520).selected_array['frequency']; v=f[f>0]
    if len(v)<8: return a
    med=np.median(v); m=call(s,'To Manipulation',.01,75,520); pt=call(m,'Extract pitch tier'); n=call(pt,'Get number of points'); 
    if n<3: return a
    ts=[call(pt,'Get time from index',i+1) for i in range(n)]; vs=[call(pt,'Get value at index',i+1) for i in range(n)]; t1=ts[-1]; t0=max(ts[0],t1-.42); pt2=call('Create PitchTier','p',0,s.duration)
    for t,x in zip(ts,vs):
        st=12*np.log2(max(60,x)/med); st=np.clip(st,-11,11)*c['rg']+c['sh']; u=np.clip((t-t0)/max(.05,t1-t0),0,1); st+=c['en']*u*u; call(pt2,'Add point',t,float(np.clip(med*2**(st/12),70,480)))
    if c.get('q'):   # câu hỏi có / không: cuối câu phải nhấc lên ~4 nửa cung so với đáy của 0,45 s cuối
        n2=call(pt2,'Get number of points'); P=[(call(pt2,'Get time from index',i+1),call(pt2,'Get value at index',i+1)) for i in range(n2)]; te=P[-1][0]; tail=[(t,v) for t,v in P if t>te-.45]; tm,vm=min(tail,key=lambda x:x[1]) if te-min(tail,key=lambda x:x[1])[0]>.12 else tail[len(tail)//3]; up=c['q']; pt2=call('Create PitchTier','p',0,s.duration)
        for t,v in P:
            if t>tm: u=(t-tm)/max(.05,te-tm); v=max(v if u<.3 else 0,vm*2**(up*u**1.4/12))
            call(pt2,'Add point',t,float(np.clip(v,70,480)))
    call([pt2,m],'Replace pitch tier'); return np.asarray(call(m,'Get resynthesis (overlap-add)').values[0],np.float32)
def build(k,row,js):
    t=T[k]; who=t['speaker']; cn,seg=D[k]; c=dict(C[cn]); c['q']=YN.get(k,0); sp=c['sp']*js; txt=t['spokenText']; lead=0
    if txt.startswith('...'): txt=txt[3:]; lead=.25
    parts=[x for x in (seg or [txt.replace('...','.')]) if isinstance(x,str)]; ps=[x/1000 for x in (seg or []) if not isinstance(x,str)]; sep=re.match(r'^(Hmm|Mm)\.?$',parts[0]) is not None
    if len(parts)==1: a,sr=syn(parts[0],who,sp,c['wh'],row); a=trim(a,sr)
    else:
        ok=False
        if not sep:
            a,sr=syn(' '.join(parts),who,sp,c['wh'],row); a=trim(a,sr); g=gaps(a,sr,len(ps))
            if len(g)==len(ps):
                o=[];pos=0
                for (l,i,j),p in zip(g,ps):
                    m=(i+j)//2; w=int(p*sr); keep=min(j-i,int(.05*sr)); o+= [a[pos:i+keep//2],np.zeros(max(0,w-keep),np.float32)]; pos=j-(keep-keep//2)
                o.append(a[pos:]); a=np.concatenate(o); ok=True
        if not ok:
            o=[]
            for i,x in enumerate(parts):
                hm=re.match(r'^(Hmm|Mm)\.?$',x)
                if hm:
                    import hum2; b,sr=hum2.hum(who,.48 if hm[1]=='Hmm' else .40,cont=((0,-.3),(.35,.6),(1,1.9)) if cn=='curious' else ((0,-.4),(.35,.8),(1,-2.4)),asp=hm[1]=='Hmm'); nx,_=syn(parts[i+1],who,sp,c['wh'],row) if i+1<len(parts) else (b,sr); nx=trim(nx,sr); b=b*(np.sqrt((nx**2).mean())/np.sqrt((b**2).mean())*.72)
                else: b,sr=syn(x,who,sp*(.94 if i==0 else 1),c['wh'],row); b=trim(b,sr)
                f=min(len(b)//4,int(.012*sr)); b[:f]*=np.linspace(0,1,f); b[-f:]*=np.linspace(1,0,f); o.append(b)
                if i<len(ps): o.append(np.zeros(int(ps[i]*sr),np.float32))
            a=np.concatenate(o)
    return shape(a,sr,c),sr,lead,c
def finish(a,sr,lead,c):
    a=trim(a,sr,-50); n=int(.014*sr); a=a.copy(); a[:n]*=np.linspace(0,1,n); m=int(.05*sr); a[-m:]*=np.cos(np.linspace(0,np.pi/2,m))
    x=resample_poly(a,2,1).astype(np.float64); sr=48000; r=x[np.abs(x)>1e-4]; pad=np.concatenate([x,x,x]) if len(x)<sr*1.2 else x; l=pyloudnorm.Meter(sr,block_size=.2).integrated_loudness(pad); x*=10**((-18.5+c['g']*.6-l)/20)
    pk=np.abs(resample_poly(x,4,1)).max(); lim=10**(-1.3/20)
    if pk>lim: x=np.where(np.abs(x)>lim*.7,np.sign(x)*(lim*.7+lim*.3*np.tanh((np.abs(x)-lim*.7)/(lim*.3))),x)
    return np.concatenate([np.zeros(int((.055+lead)*sr)),x,np.zeros(int(.11*sr))]),sr
YN={k:4.2 for k in 'bin.idle.08.01 vy.idle.08.01 vy.ride_done.01.01 duo.idle.05.02 duo.idle.07.02 duo.walk.02.01 duo.walk.03.01 duo.walk.05.01 duo.walk.06.01 duo.rooftop.01.01 duo.rooftop.02.01 duo.snow.01.02 duo.night.02.01 duo.photo_done.01.03 duo.ride_done.01.01 duo.ride_done.01.02'.split()}; YN['duo.idle.05.02']=5.5; YN['duo.night.01.01']=YN['bin.night.02.01']=1.5
TRY=((0,1),(14,.97),(36,1.0))
TG={'plain':9,'quiet':6,'dry':7,'curious':11,'muse':8,'bright':13,'delight':15,'tease':13,'warm':9,'relief':10,'wonder':11,'give':8}
def run(ids,out='wav'):
    os.makedirs(out,exist_ok=True); rep=json.load(open('rep.json')) if os.path.exists('rep.json') else {}
    for k in ids:
        best=None
        for row,js in TRY:
            a,sr,lead,c=build(k,row,js); h=asr(a,sr); h=re.sub(r'\b[Mm]mm+\b','Mm' if 'Mm' in T[k]['spokenText'] else 'Hmm',h); w=wer(re.sub(r'\.\.\.',' ',T[k]['spokenText']).replace('Bin','Ben') if 'Ben' in h else re.sub(r'\.\.\.',' ',T[k]['spokenText']),h); p=pros(a,sr); s=w*30+abs(p['rng']-TG[D[k][0]])*.25+(3 if p['rng']<3 else 0)
            if best is None or s<best[0]: best=(s,a,sr,lead,c,h,w,p,row)
            if w<.01 and abs(p['rng']-TG[D[k][0]])<3: break
        s,a,sr,lead,c,h,w,p,row=best; x,r=finish(a,sr,lead,c); sf.write(f"{out}/{T[k]['audioKey']}.wav",x,r,subtype='PCM_16'); rep[k]=dict(dur=round(len(x)/r*1000),wer=round(w,3),asr=h,cls=D[k][0],row=row,**{q:round(v,1) for q,v in p.items()}); print(k,rep[k],flush=True); json.dump(rep,open('rep.json','w'),ensure_ascii=False,indent=0)
if __name__=='__main__': run(sys.argv[1].split(',') if len(sys.argv)>1 else list(T))
