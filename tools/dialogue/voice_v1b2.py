"""THU HÀNG LOẠT giọng đã chốt: Vy = V1 "Nắng sớm", Bin = B2 "Bối rối". Mỗi câu nhiều lần nguyên câu, chọn theo: đúng chữ, đúng nhận dạng, sạch, không máy móc, đúng nhịp."""
import dirx as D,numpy as np,soundfile as sf,json,os,re,sys,parselmouth
from fin import HP,fade,lufs; from scipy.signal import sosfilt,resample_poly
SR=24000; CL={'muse':['soft','warm'],'give':['warm','soft'],'dry':['warm','soft'],'quiet':['soft','warm'],'plain':['warm','play'],'tease':['play','warm'],'curious':['play','warm'],'warm':['warm','soft'],'bright':['bright','play'],'wonder':['awe','warm'],'delight':['bright','play'],'relief':['soft','warm']}
J=[]
b=json.load(open('/home/claude/r3/src/dialogue/bank.en-vo.json')); m=json.load(open('/home/claude/r3/assets/dialogue/en/manifest.json'))['clips']
S=json.load(open('/home/claude/in/SANTA/x/VIBELAB_SecretSanta_R3/CODE/assets/santa/vo/vo.json'))['lines']
SS={'E01':'soft','E04':'bright','R_shy':'soft','H07_1':'awe','H07_4':'soft','H07_7':'jolt','H07_8':'jolt','H07_2':'bright','H07_3':'bright','R_laugh':'play','I01':'warm','A01_3':'jolt','D03':'bright','D01_4':'bright','D01_2':'awe'}
SAY={'R_laugh_bin':"Ha ha ha! Oh, that's so good.",'R_laugh_vy':"Ha ha ha ha! Stop it!"}
for k,u in S.items():
    st=next((v for p,v in SS.items() if k.startswith(p)),'play'); J.append(('santa/'+k,u['who'],SAY.get(k,u['en']),[st,'play' if st!='play' else 'warm'],u['ms']))
for e in b['entries']:
    for t in e['turns']: J.append((t['audioKey'],t['speaker'],t['spokenText'],CL[m[t['lineId']]['cls']],m[t['lineId']]['durationMs']))
os.makedirs('v2/wav/santa',exist_ok=True); REP='v2/rep.json'; R=json.load(open(REP)) if os.path.exists(REP) else {}
NM=lambda s:s.lower().replace('alright','all right').replace("let's",'lets').replace('okay','ok').replace('gonna','going to').replace('wanna','want to').replace('kinda','kind of').replace('vy','v').replace('...',' ').replace('…',' ').replace('yeah','yea').replace('ooh','oh').replace('ahh','ah')
def one(k,w,tx,ss,ms0,K=4,seed=0):
    c='V1' if w=='vy' else 'B2'; x=re.sub(r'\bVy\b','Vee',tx).replace('…','...').lstrip('. '); x=re.sub(r'\bHmm\b\.*','Hmm,',x); O=[]
    for j in range(K):
        P=D.style(c,ss[j%len(ss)]); y,_=D.Z.say(x,P,seed+sum(map(ord,k))*13+j*101,8,(3.,2.4)[(j//2)%2],(1.,.94,1.05)[j%3])
        if len(y)<SR*.2 or not np.isfinite(y).all(): continue
        y=np.asarray(D.trim(y,-42),'f8'); d=len(y)/SR
        if d<.16: continue
        h=D.hear(y,SR); n=len(tx.split()); e=D.vo.wer(NM(tx),NM(h)); p=parselmouth.Sound(y,SR).to_pitch_ac(.01,110,pitch_ceiling=800,octave_jump_cost=.6,voicing_threshold=.4).selected_array['frequency']; v=p[p>0]
        if len(v)<5: continue
        rg=float(np.percentile(12*np.log2(v/np.median(v)),95)-np.percentile(12*np.log2(v/np.median(v)),5)); tg=D.ear.tags(y,SR,40); si=float(D.vo.emb(y.astype('f4'),SR)@D.C[c]); q=D.ear.dns(y,SR); bad=sum(tg.get(z,0) for z in('Oink','Meow','Quack','Animal','Caw','Groan','Whimper','Plop','Insect'))
        r=d*1000/ms0; cost=(5 if n>2 else 2.5)*e+1.1*tg.get('Speech synthesizer',0)-2.4*min(si,.75)-.4*q[2]+.5*bad+1.4*max(0,abs(np.log(r/1.05))-.3)-.05*min(rg,9)+(1.5 if rg>16 else 0); O.append((cost,j,y,dict(e=round(e,2),si=round(si,2),dns=q[2],d=round(d,2),r=round(r,2),rg=round(rg,1),h=h)))
    return O
def run(j):
    k,w,tx,ss,ms=j
    if k in R: return
    O=one(k,w,tx,ss,ms); O.sort(key=lambda o:o[0])
    if not O or O[0][3]['e']>.12 or O[0][3]['si']<.36: O+=one(k,w,tx,ss[::-1]+['warm'],ms,6,777); O.sort(key=lambda o:o[0])
    c,_,y,q=O[0]; y=fade(sosfilt(HP,y),.006,.05); y=np.concatenate([np.zeros(int(.02*SR)),y,np.zeros(int(.04*SR))]); y*=10**((-19-lufs(y))/20); pk=np.abs(y).max(); y=y*min(1,.89/pk); sf.write(f'v2/wav/{k}.wav',resample_poly(y,2,1),48000,subtype='PCM_16'); R[k]=dict(q,cost=round(float(c),2),tx=tx,who=w); json.dump(R,open(REP,'w'),ensure_ascii=False,indent=0); print(len(R),k,R[k],flush=True)
if __name__=='__main__':
    for j in J: run(j)
    print('XONG',flush=True)
