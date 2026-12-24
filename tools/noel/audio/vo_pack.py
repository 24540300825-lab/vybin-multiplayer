"""R3-17 THOẠI CHUYẾN XE: gom take V1 (Vy) / B2 (Bin) thành một tệp + bảng cue + đường há miệng 24 Hz. Chạy trong /home/claude/tts (xưởng giọng): python3 vo_pack.py <ra.wav> <ra.js>
Quãng nghỉ giữa câu rút còn 0,08–0,14 s (nhận xét của chủ dự án: "bị ngắt như ngại"), không đổi cao độ, không kéo giãn. CHƯA có tai người duyệt."""
import sys,json,numpy as np; sys.path.insert(0,'/home/claude/tts')
from fin import *
from scipy.signal import resample_poly
def ln(k,r,g=(.13,.09,.09,.09,.09)): return line(k,r,g=list(g))[0]
N=lambda c,i:nv(c,i)
def trim(y,sr,th=-40):   # bỏ quãng im ở hai đầu tệp (các take cũ có 0,5–1,4 s im trước câu → nghe như ngập ngừng)
    n=int(.02*sr); e=np.array([np.sqrt((y[i:i+n]**2).mean()+1e-12) for i in range(0,len(y),n)]); k=np.where(20*np.log10(e/np.percentile(e,95)+1e-9)>th+12)[0]; a=max(0,k[0]*n-int(.035*sr)); b=min(len(y),(k[-1]+1)*n+int(.09*sr)); y=y[a:b].copy(); f=int(.012*sr); y[:f]*=np.linspace(0,1,f); f=int(.05*sr); y[-f:]*=np.linspace(1,0,f); return y
# id, ai, tiếng, mức dB, cảnh, giây trong cảnh, điều kiện
C=[('v_awe','B',N('V1',48),-6,'S04A',3.6,''),('v_look','B',ln('CV1',1),0,'S04C',.10,''),('b_see','A',ln('CB1',2),0,'S04C',0,'v_look+.16'),('b_glad','A',ln('B02C',1),0,'S05B',.10,''),('v_gig1','B',N('V1',14),-4,'S05B',0,'b_glad+.12'),('v_hum','B',N('V1',372),-3,'S05C',.95,''),
 ('v_gasp','B',N('V1',210),0,'S06A',.30,''),('b_eff','A',N('B2',211),0,'S06A',1.05,''),('b_rel','A',N('B2',184),-2,'S06C',.75,''),('b_ok','A',ln('CB2',0),0,'S06D',.10,''),('v_gig2','B',N('V1',15),-3,'S06D',0,'b_ok+.10'),
 ('v_laugh','B',N('V1',22),-3,'S10B',.55,'gift'),('v_tree','B',ln('V01A',1,(.12,.10,.10,.10)),0,'S15B',1.5,''),('b_gig','A',N('B2',next(iter(NV['B2']))),-5,'S15C',.35,'')]
gi=[i for i,q in NV['B2'].items() if q['g'].startswith('gig')]; 
if gi: C[-1]=('b_gig','A',N('B2',gi[0]),-5,'S15C',.35,'')
S2=44100; out=[np.zeros(int(.2*S2))]; pos=.2; M={}
for id,who,y,db,shot,dt,cond in C:
    y=trim(y,SR)
    if len(y)/SR<.9: db+=2.5
    y=resample_poly(y,147,80)*10**(db/20)*10**(4/20); p=np.abs(y).max(); y=y*min(1,.86/p); d=len(y)/S2; n=int(S2/24); e=np.array([np.sqrt((y[i:i+n]**2).mean()) for i in range(0,len(y),n)]); q=np.clip(e/np.percentile(e,92),0,1); lv=''.join('0' if v<.16 else '1' if v<.42 else '2' if v<.75 else '3' for v in q)
    M[id]=dict(at=[round(pos,3),round(d,3)],who=who,shot=shot,dt=dt,cond=cond,m=lv); out+=[y,np.zeros(int(.25*S2))]; pos+=d+.25; print(id,who,round(d,2),'s',shot,dt,cond,'đỉnh',round(float(np.abs(y).max()),2))
sf.write(sys.argv[1],np.concatenate(out),S2,subtype='PCM_16')
open(sys.argv[2],'w').write('/** R3-17 sinh bởi tools/noel/audio/vo_pack.py. at = [giây trong tệp, dài] · who = vai · cond: "id+giây" = sau câu kia, "gift" = chỉ khi bắt được quà · m = độ há miệng 24 Hz */\nexport const VO = '+json.dumps(M,ensure_ascii=False,separators=(',',':'))+';\n')
