# Quay 1 vòng rưỡi, 60 fps, 1920x1080; đồng thời dò bước nhảy giữa các khung
from drv import *; import subprocess,cv2,numpy as np,sys
FPS=60; LOOP=35.6/2.3; N=round(LOOP*FPS); DT=LOOP/N; LT=sys.argv[1] if len(sys.argv)>1 else ''; first=None; d=[]; prev=None
ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','mjpeg','-framerate',str(FPS),'-i','-','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',f'loop{LT}.mp4'],stdin=subprocess.PIPE)
with sync_playwright() as p:
    b,pg=page(p,'http://127.0.0.1:8123/preview.html?lt='+LT,1920,1080); pg.wait_for_function('window.ready'); pg.evaluate('([n,d])=>go(n,d)',[N-1,DT])
    for i in range(0,N,10):
        r=pg.evaluate("async ([n,d])=>{const o=[];for(let i=0;i<n;i++){await go(1,d);o.push(shot());}return [o,S.info.cam]}",[min(10,N-i),DT])
        for x in r[0]:
            j=base64.b64decode(x.split(',')[1]); ff.stdin.write(j); im=cv2.resize(cv2.imdecode(np.frombuffer(j,np.uint8),0),(240,135),interpolation=cv2.INTER_AREA).astype(np.float32)
            if prev is not None: d.append(float(np.abs(im-prev).mean()))
            prev=im
            if first is None: first=im
print(LT or 'sepia','khung cuối → khung đầu:',round(float(np.abs(prev-first).mean()),2),'(trung bình giữa 2 khung kề:',round(float(np.mean(d)),2),')'); ff.stdin.close(); ff.wait(); d=np.array(d); m=np.array([np.median(d[max(0,i-6):i+7]) for i in range(len(d))]); r=d/np.maximum(m,.3); top=np.argsort(-r)[:6]
print('khung',N,'nhảy lớn nhất so với lân cận:',[(round((i+1)/FPS,2),round(float(r[i]),2),round(float(d[i]),2)) for i in top])
