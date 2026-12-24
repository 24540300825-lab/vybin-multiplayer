# Tô silhouette từ cap/ → sp[_<bản màu>]/ ; python3 paint.py [teal|noel|sepia] [phòng/mảnh …]
import sys,os,json,glob,cv2,numpy as np; from paper import paper
from concurrent.futures import ProcessPoolExecutor
TH_=sys.argv[1] if len(sys.argv)>1 else 'sepia'; only=sys.argv[2:]; OUT='sp' if TH_=='sepia' else 'sp_'+TH_
LEAF={**dict.fromkeys(['garden_spruceS','garden_spruceF','garden_spruceM','garden_fir','garden_fgFir','garden_fgSpruce','game_fgPlant'],2),**dict.fromkeys(['garden_garl','garden_gate','garden_urn','garden_post','game_garl','xmasin_decor','xmasin_furn','garden_fence'],1)}
def one(f):
    n=os.path.basename(f)[:-4]; z=np.load(f); m=json.loads(str(z['m'])); A,N,D=[cv2.imdecode(z[k],-1) for k in 'and']
    k=n.split('_',1)[1]; plane='wall' if k=='wall' else 'sky' if m['role']=='sky' else 'back' if k in('fence','garl') else None
    im,pad=paper(A,N,D,m['role'],m['rp'],m['d'],out=m['out'],shadow=m['shadow'] and m['role']!='wipe',close=m['close'],timber=m['timber'],fat=m['fat'],theme=None if TH_=='sepia' else TH_,leaf=LEAF.get(n,0),plane=plane,soft=.5 if TH_=='noel' and k in('quiz','dance','pong','bball','fgArcade') else 0)
    cv2.imwrite(f'{OUT}/{n}.png',im); json.dump(dict(pad=pad,q=m['q'],role=m['role'],ppm=m['ppm'],w=im.shape[1],h=im.shape[0],nodes=m['nodes'],yaw=m['yaw'],pitch=m['pitch'],y0=m['y0'],x0=m['x0']),open(f'{OUT}/{n}.json','w')); return n
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True); cv2.setNumThreads(1); fs=[f for f in sorted(glob.glob('cap/*.npz')) if not only or os.path.basename(f)[:-4].replace('_','/',1) in only]
    with ProcessPoolExecutor(2) as ex: print(len(list(ex.map(one,fs))),'mảnh →',OUT)
