"""NHẠC CHUYẾN XE (R3): MỘT bài chính = RIDING (T1) chạy suốt từ sân thượng tới lúc sao lên đỉnh; bài kết nhẹ = RIDING 2 MAYBE FINAL (T3), chỉ vào ở đoạn bay về và phát tiếp tới hết bài khi đã xuống xe.
Bỏ hẳn đoạn chen bài thứ hai ở hồ băng → QTE sóng ánh sáng (yêu cầu 24.12). RIDING dài 150 s, chuyến cần ~166 s → lặp lại 8 ô nhịp + 1 ô nhịp của CHÍNH NÓ ở chỗ giống nhau nhất (đo tự tương quan), điểm nối canh theo sóng âm.
Ra: ride-roof / ride-city / ride-end.wav.   python3 ride_music.py <thư mục ra>"""
import wave,numpy as np,sys,subprocess,os
SR=44100
def rd(f): w=wave.open(f);return (np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype('f4')/32768)
D='/home/claude/r2/mus/'
def lim(y,c=.89):
    from scipy.ndimage import maximum_filter1d,uniform_filter1d
    e=maximum_filter1d(np.abs(y).max(1),2*221+1); g=np.minimum(1,c/np.maximum(e,1e-6)); g=-maximum_filter1d(-g,2*221+1); g=uniform_filter1d(g,441); g=np.minimum(g,uniform_filter1d(g,4411)); return np.clip(y*g[:,None],-.97,.97)
def out(f,y):
    p=np.abs(y).max(); y=lim(y); w=wave.open(f,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes()); w.close(); print(os.path.basename(f),round(len(y)/SR,2),'s · đỉnh trước chặn',round(float(p),2))
def back(x,at,J,xf=.09,tol=.045):
    """phát tới giây `at` rồi lùi về at−J (cùng bài). J tinh chỉnh ±45 ms theo tương quan sóng; điểm cắt đặt ngay trước cú trống mạnh gần nhất"""
    m=x.mean(1); n=int(1.6*SR); c=int(at*SR); best=(-9,0)
    a=m[c-n//2:c+n//2:4]; a=a-a.mean()
    for d in range(-int(tol*SR),int(tol*SR)+1,4):
        q=c-int(J*SR)+d; b=m[q-n//2:q+n//2:4]; b=b-b.mean(); s=float((a*b).sum()/np.sqrt((a*a).sum()*(b*b).sum()+1e-9)); best=max(best,(s,d))
    s,d=best; e=np.convolve(np.abs(m[c-int(.9*SR):c+int(.9*SR)]),np.ones(441)/441,'same'); r=e[882:]/(e[:-882]+.02); k=c-int(.9*SR)+int(np.argmax(r))+441-int(.012*SR); q=k-int(J*SR)+d; h=int(xf*SR)
    u=np.linspace(0,np.pi/2,h)[:,None]; y=np.concatenate([x[:k-h],x[k-h:k]*np.cos(u)+x[q-h:q]*np.sin(u),x[q:]]); print(f'nối tại T1 {k/SR:.3f} → {q/SR:.3f}  lùi {(k-q)/SR:.4f} s  tương quan sóng {s:.2f}'); return y,(k-q)/SR,k/SR
if __name__=='__main__':
    O=sys.argv[1]; T1=rd(D+'m1.wav'); T3=rd(D+'m3.wav')
    r0=15.15-10.61                       # cú vào 10,61 ↔ nhấc bánh S03D 15,15
    A=21.2-r0                            # T1 tại CITY 0
    y,J1,k1=back(T1,110.6,13.667); y,J2,k2=back(y,126.75+J1,1.7083,tol=.005)     # trục y = T1 đã nối
    J=J1+J2; star=137.16+J-A             # sao chạm rơi vào giây CITY này nếu không chỉnh
    want=136.1; ra=(want-30)/(star-30); print('tổng lùi',round(J,3),'· sao chạm lúc',round(star,3),'→ kéo giãn đoạn 30–136 còn',round((ra-1)*100,3),'%')
    a=int((A+30)*SR); b=int((A+star)*SR); seg=y[a:b]; seg.astype('<f4').tofile('/tmp/_s.raw'); subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','/tmp/_s.raw','-af',f'rubberband=tempo={1/ra:.7f}:transients=smooth:pitchq=quality','-f','f32le','/tmp/_o.raw'],check=True); sg=np.fromfile('/tmp/_o.raw','<f4').reshape(-1,2); L=int((want-30)*SR); sg=np.concatenate([sg,np.zeros((max(0,L-len(sg)),2),'f4')])[:L]
    h=int(.03*SR); u=np.linspace(0,np.pi/2,h)[:,None]; tail=y[b:].copy(); head=y[:a].copy(); sg[:h]=sg[:h]*np.sin(u)+y[a:a+h]*np.cos(u); sg[-h:]=sg[-h:]*np.cos(u)+y[b-h:b]*np.sin(u); y=np.concatenate([head,sg,tail])
    roof=np.zeros((int(24.4*SR),2),'f4'); i=int(r0*SR); roof[i:]=y[:len(roof)-i]; f=int(.05*SR); roof[i:i+f]*=np.linspace(0,1,f)[:,None]
    n=int(172.6*SR); city=np.zeros((n,2),'f4'); e=int(150.6*SR); c=y[int(A*SR):int(A*SR)+e].copy(); fo=int(1.6*SR); c=c[:e]; c[-fo:]*=np.cos(np.linspace(0,np.pi/2,min(fo,len(c))))[:,None]; city[:len(c)]=c
    # đường lực: mở nhẹ → gió → thở → kênh / quà → HỒ LẮNG (hạ mức + bớt dải cao) → chuông / sóng sáng → dồn tới sao
    P=[(0,-2),(7,0),(16,-1),(20,-3),(26,-3),(28.7,0),(36,0),(44,-1),(51,0),(67,0),(74,-1.5),(78,-4.5),(89,-4.5),(92.5,-1.2),(97,-.4),(102.5,-1),(122,-.3),(124,-1),(129,.4),(149,.4),(173,.4)]
    city*=(10**(np.interp(np.arange(n)/SR,[p[0] for p in P],[p[1] for p in P])/20))[:,None]
    from scipy.signal import butter,sosfilt
    lo=sosfilt(butter(2,2600,'low',fs=SR,output='sos'),city,axis=0); w=np.interp(np.arange(n)/SR,[74.5,78.5,88.5,92.3],[0,.62,.62,0])[:,None]; city=city*(1-w)+lo.astype('f4')*w
    # KẾT: T3 (MAYBE FINAL) là MỘT tệp riêng, vỏ game phát từ giây 150,05 của thành phố tới HẾT BÀI, xuyên qua màn đen, hạ cánh và lúc đã đi bộ → không có mối nối nào. Cú dâng 20,27 ↔ khung đầu cảnh về nhà
    city=city[:int(152*SR)]; end=T3.copy(); g=np.interp(np.arange(len(end))/SR,[0,17.2,20.2,60],[4.5,4.5,1.8,1.0]); end*=(10**(g/20))[:,None]; ff=int(.02*SR); end[:ff]*=np.linspace(0,1,ff)[:,None]
    for kk,v in (('roof',roof),('city',city),('end',end)): out(f'{O}/ride-{kk}.wav',v)
