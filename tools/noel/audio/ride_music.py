"""PHỐI NHẠC CHUYẾN XE từ hai bản Suno của chủ dự án: T1 = RIDING (= RIDING 1.5, hai tệp giống hệt nhau), T3 = RIDING 2 (MAYBE FINAL). Điểm nối đặt đúng phách mạnh của bản gốc, khớp mốc hình.
Mỗi khối: (bản, giây trong bản, giây trên phim, hết ở giây phim, dB, mờ vào, mờ ra). Ra: ride-roof / ride-city.wav"""
import wave,numpy as np,sys
SR=44100
def rd(f): w=wave.open(f);return (np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,2).astype('f4')/32768)
D='/home/claude/r2/mus/'; T={1:rd(D+'m1.wav'),3:rd(D+'m3.wav')}
def lay(n,B):
    y=np.zeros((int(n*SR),2),'f4')
    for tr,src,t0,t1,db,fi,fo in B:
        a=T[tr]; i=int(round(src*SR)); L=int((t1-t0)*SR); x=a[max(0,i):i+L].copy(); L=len(x); g=np.full(L,10**(db/20),'f4'); k=min(L//2,int(fi*SR)); 
        if k>1: g[:k]*=np.sin(np.linspace(0,np.pi/2,k))
        k=min(L//2,int(fo*SR)); 
        if k>1: g[-k:]*=np.cos(np.linspace(0,np.pi/2,k))
        j=int(round(t0*SR)); x=x*g[:,None]; e=min(len(y),j+L); y[max(0,j):e]+=x[:e-j]
    return y
def lim(y,c=.89):   # chặn đỉnh nhìn trước 5 ms, nhả êm, không bẻ sóng
    from scipy.ndimage import maximum_filter1d,uniform_filter1d
    e=maximum_filter1d(np.abs(y).max(1),2*221+1); g=np.minimum(1,c/np.maximum(e,1e-6)); g=-maximum_filter1d(-g,2*221+1); g=uniform_filter1d(g,441); g=np.minimum(g,uniform_filter1d(g,4411)); return np.clip(y*g[:,None],-.97,.97)
def out(f,y):
    p=np.abs(y).max(); y=lim(y); w=wave.open(f,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y,-1,1)*32767).astype('<i2').tobytes()); w.close(); print(f,round(len(y)/SR,2),'đỉnh',round(float(p),2))
if __name__=='__main__':
    O=sys.argv[1]; TK=60/140.5*0+.42705
    # SÂN THƯỢNG (21,2 s): 0–4,5 chỉ có tiếng thật · T1 mở bài, cú vào 10,61 đúng lúc nhấc bánh (S03D 15,15)
    r0=15.15-10.61; roof=lay(24.4,[(1,0,r0,24.4,0,.05,.01)])
    A=21.2-r0       # T1 tại CITY 0 = 16,66: chạy liền qua màn đen, không cắt
    c1=76.15; lk=37.2-c1   # HỒ: T3 37,2 ↔ S11A
    c2=101.85; b=1.03      # T1 lần hai: T1 = city + b → 109,7 ↔ S13B · 130,2 ↔ S14C · 137,16 ↔ SAO CHẠM 136,1 · hợp âm cuối 143,85 ↔ S15C
    e0=149.5               # KẾT: T3 mở bài, cú dâng 20,27 ↔ khung đầu cảnh về nhà
    city=lay(172.6,[(1,A,0,c1+.9,0,.01,1.3),(3,c1-.35+lk,c1-.35,c2+.7,1.0,.35,1.5),(1,c2-.9+b,c2-.9,150.6,.6,.9,1.2),(3,0,e0,172.6,4.5,.02,.01)])
    # đường lực: mở nhẹ → gió → thở → kênh/quà → hồ lắng → dồn tới sao → tắt → kết sâu
    P=[(0,-2),(7,0),(16,-1),(20,-3),(26,-3),(28.7,0),(36,0),(44,-1),(51,0),(67,0),(74,-1),(77,-3),(90,-3),(92.5,-.5),(100,-.5),(102.5,-3),(122,-.3),(124,-1.2),(129,.4),(149,.4),(149.4,0),(173,0)]
    city=city*(10**(np.interp(np.arange(len(city))/SR,[p[0] for p in P],[p[1] for p in P])/20))[:,None]
    land=lay(15.6,[(3,20.27,0,15.6,1.5,.02,4.2)])   # R3: cảnh về nhà dài 11,9 s
    # nối mức city → land mượt: 4,5 dB → 1,5 dB trong 3 giây cuối của city
    n=int(3*SR); i=int(169.77*SR); g=np.ones(len(city)); g[i-n:i]=10**(np.linspace(0,-3,n)/20); g[i:]=10**(-3/20); city*=g[:,None]
    G=10**(float(sys.argv[2])/20) if len(sys.argv)>2 else 1
    for k,y in (('roof',roof),('city',city),('land',land)): out(f'{O}/ride-{k}.wav',y*G)
