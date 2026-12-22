"""python3 los_survey.py cams.json rig.json maps.npz — xe có bị nhà che khỏi máy quay không (tia tới người ngồi, thân xe, tuần lộc; bản đồ mái 1 m/px)"""
import sys, json, numpy as np
A=json.load(open(sys.argv[1])); G=json.load(open(sys.argv[2])); z=np.load(sys.argv[3]); top=z['top']; X0,Y0,W,H=z['meta']
def see(c,q,n=60):
    k=np.linspace(.04,.95,n)[:,None]; P=c+(q-c)*k; ix=(P[:,0]-X0).astype(int); iy=(P[:,1]-Y0).astype(int); ok=(ix>=0)&(ix<W)&(iy>=0)&(iy<H); h=np.where(ok,top[np.clip(iy,0,int(H)-1),np.clip(ix,0,int(W)-1)],-9); return bool((P[:,2]>h).all())
def pts(g):
    s,c=np.sin(g[3]),np.cos(g[3]); f=np.array([s,c,0]); p=np.array(g[:3]); return [p+[0,0,1.5],p+f*1+[0,0,.7],p+f*4.5+[0,0,.9]]
if __name__=='__main__':
    D={}
    for r,g in zip(A,G): D.setdefault(r[0],[]).append(np.mean([see(np.array(r[2:5]),q) for q in pts(g)]))
    for k,v in D.items():
        m=np.mean(v)
        if m<.97: print(k,f'thấy {m*100:.0f}% · đầu cảnh {np.mean(v[:12])*100:.0f}% · mẫu mù hẳn {np.mean(np.array(v)==0)*100:.0f}%')
