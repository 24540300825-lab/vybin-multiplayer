import cv2,sys,glob,numpy as np
def sheet(fs,out,cw=230,ch=230,cols=8,bg=(200,228,243)):
    n=len(fs);R=-(-n//cols);im=np.full((R*(ch+16),cols*cw,3),bg,np.uint8)
    for i,f in enumerate(fs):
        a=cv2.imread(f,-1);s=min((cw-8)/a.shape[1],(ch-8)/a.shape[0]);a=cv2.resize(a,None,fx=s,fy=s,interpolation=cv2.INTER_AREA)
        if a.ndim==2:a=cv2.cvtColor(a,cv2.COLOR_GRAY2BGRA)
        y,x=i//cols*(ch+16),i%cols*cw;h,w=a.shape[:2];al=a[...,3:4]/255. if a.shape[2]==4 else 1
        im[y+ch-h:y+ch,x:x+w]=im[y+ch-h:y+ch,x:x+w]*(1-al)+a[...,:3]*al
        cv2.putText(im,f.split('/')[-1].replace('.0.png','').replace('.png','')[:30],(x+2,y+ch+12),0,.38,(0,0,0),1,cv2.LINE_AA)
    cv2.imwrite(out,im)
if __name__=='__main__': sheet(sys.argv[2:],sys.argv[1])
