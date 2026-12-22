from gen import *
def nasal(who,row=4):
    """đoạn mũi [m] ổn định nhất trong giọng của chính nhân vật"""
    v=voice(dict(CAST[who])); v=np.repeat(v[row:row+1],510,0); best=None
    for p in ('mmm','mːm.','ʌmː mː','hmː','ɑmːɑ'):
        a,sr=kok().create(p,voice=v,speed=.7,is_phonemes=True,trim=False); a=np.asarray(a,np.float32); w=int(.11*sr); mx=np.sqrt((a**2).mean())
        for i in range(0,len(a)-w,sr//200):
            s=a[i:i+w]; r=np.sqrt((s**2).mean()); 
            if r<mx*.5: continue
            F=np.abs(np.fft.rfft(s*np.hanning(w)))**2; f=np.fft.rfftfreq(w,1/sr); lo=F[f<650].sum()/F.sum(); h=F[(f>650)&(f<4000)].sum()/F.sum(); e=[np.sqrt((s[k:k+w//5]**2).mean()) for k in range(0,w-w//5+1,w//5)]; st=np.std(e)/np.mean(e); sc=h*4+st*.6+(lo<.5)
            if best is None or sc<best[0]: best=(sc,s.copy(),sr,p,round(float(h),3),round(float(st),2))
    print(who,best[0],best[3:]); return best[1],best[2]
N={}
def hum(who,dur=.42,cont=((0,-.5),(.35,.9),(1,-2.2)),asp=False,base=None):
    if who not in N: N[who]=nasal(who)
    a,sr=N[who]; med={'vy':204,'bin':112}[who] if base is None else base
    x=np.concatenate([a,a[::-1]]*1) if False else a
    # nối vòng bằng chồng mờ theo chu kỳ, tránh "rè" của kéo dài đơn thuần
    s=parselmouth.Sound(x.astype(float),sr); f=s.to_pitch(.01,75,400).selected_array['frequency']; f0=np.median(f[f>0]); T0=sr/f0; L=int(round(T0*round(len(x)*.55/T0))); o=np.zeros(int((dur+.1)*sr)+len(x)); w=np.zeros_like(o); win=np.hanning(len(x)); pos=0; rng=np.random.default_rng(3)
    while pos<int((dur+.08)*sr):
        c=x; 
        if pos>0:
            seg=o[pos:pos+len(x)]/np.maximum(w[pos:pos+len(x)],1e-3); best=(-9,0)
            for d in range(-int(T0/2),int(T0/2)):
                y=np.roll(x,d); r=(y[:len(x)//3]*seg[:len(x)//3]).sum(); best=max(best,(r,d))
            c=np.roll(x,best[1])
        o[pos:pos+len(x)]+=c*win; w[pos:pos+len(x)]+=win; pos+=L//2
    y=o/np.maximum(w,.05); y=y[int(.02*sr):int((.02+dur)*sr)]
    s=parselmouth.Sound(y.astype(float),sr); m=call(s,'To Manipulation',.01,75,400); pt=call('Create PitchTier','p',0,s.duration); ks=np.array(cont)
    for t in np.arange(0,dur,.02): call(pt,'Add point',float(t),float(med*2**((np.interp(t/dur,ks[:,0],ks[:,1])+.12*np.sin(t*38))/12)))
    call([pt,m],'Replace pitch tier'); y=np.asarray(call(m,'Get resynthesis (overlap-add)').values[0],np.float32)
    n=len(y); e=np.interp(np.arange(n)/n,[0,.12,.4,.75,1],[0,.8,1,.72,0]); y=y*e
    if asp:
        k=int(.07*sr); z=rng.standard_normal(k+400); from_=np.convolve(z,np.hanning(9)/np.hanning(9).sum(),'same')[:k]*np.hanning(k)*np.abs(y).max()*.10; q=int(.045*sr); r=np.zeros(n+q,np.float32); r[q:]=y; r[:k]+=from_; y=r
    return y.astype(np.float32),sr
if __name__=='__main__':
    for who in ('vy','bin'):
        h,sr=hum(who,.45,asp=True); sf.write(f'hum_{who}.wav',h,sr); print(who,'một mình',repr(asr(h,sr)))
        for rest in ('where should I go?','nice and quiet.'):
            b,sr=syn(rest,who,.95,0,4); b=trim(b,sr); g=np.sqrt((b**2).mean())/np.sqrt((h**2).mean())*.75
            for asp in (0,1):
                h,_=hum(who,.45,asp=bool(asp)); print(who,asp,repr(asr(np.concatenate([h*g,np.zeros(int(.42*sr),np.float32),b]),sr)))
