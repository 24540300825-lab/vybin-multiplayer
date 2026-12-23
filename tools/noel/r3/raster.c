// gcc -O3 -march=native -shared -fPIC raster.c -o raster.so : toạ độ + pháp tuyến cho từng điểm ảnh UV
#include <math.h>
void raster(int nt,const unsigned*I,const float*P,const float*N,const float*U,int W,float*oP,float*oN,unsigned char*M){
 for(int t=0;t<nt;t++){const unsigned*i=I+3*t;float x[3],y[3];for(int k=0;k<3;k++){x[k]=U[2*i[k]]*W;y[k]=U[2*i[k]+1]*W;}
  float d=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(fabsf(d)<1e-9f)continue;
  int x0=(int)floorf(fminf(x[0],fminf(x[1],x[2]))-1),x1=(int)ceilf(fmaxf(x[0],fmaxf(x[1],x[2]))+1),y0=(int)floorf(fminf(y[0],fminf(y[1],y[2]))-1),y1=(int)ceilf(fmaxf(y[0],fmaxf(y[1],y[2]))+1);
  if(x0<0)x0=0;if(y0<0)y0=0;if(x1>=W)x1=W-1;if(y1>=W)y1=W-1;float ext=.0f;
  for(int b=y0;b<=y1;b++)for(int a=x0;a<=x1;a++){float px=a+.5f,py=b+.5f;float w1=((px-x[0])*(y[2]-y[0])-(x[2]-x[0])*(py-y[0]))/d,w2=((x[1]-x[0])*(py-y[0])-(px-x[0])*(y[1]-y[0]))/d,w0=1-w1-w2;
   float m=fminf(w0,fminf(w1,w2));int q=b*W+a;if(m<-1e-4f)continue;if(M[q])continue;M[q]=1;for(int c=0;c<3;c++){oP[3*q+c]=w0*P[3*i[0]+c]+w1*P[3*i[1]+c]+w2*P[3*i[2]+c];oN[3*q+c]=w0*N[3*i[0]+c]+w1*N[3*i[1]+c]+w2*N[3*i[2]+c];}}}}
// chụp tấm xa: chiếu trực giao, z-buffer, lấy mẫu màu + pháp tuyến theo UV. R = 3 hàng (phải, lên, về máy); khung [-hx,hx]×[-hy,hy] quanh c
void impostor(int nt,const unsigned*I,const float*P,const float*Nv,const float*U,const unsigned char*C,const unsigned char*Nm,int T,const float*R,const float*c,float hx,float hy,int W,int H,unsigned char*oC,unsigned char*oN,float*zb){
 for(int q=0;q<W*H;q++)zb[q]=-1e9f;
 for(int t=0;t<nt;t++){const unsigned*i=I+3*t;float x[3],y[3],z[3];for(int k=0;k<3;k++){const float*p=P+3*i[k];float d[3]={p[0]-c[0],p[1]-c[1],p[2]-c[2]};x[k]=((R[0]*d[0]+R[1]*d[1]+R[2]*d[2])/hx*.5f+.5f)*W;y[k]=(.5f-(R[3]*d[0]+R[4]*d[1]+R[5]*d[2])/hy*.5f)*H;z[k]=R[6]*d[0]+R[7]*d[1]+R[8]*d[2];}
  float D=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0]);if(fabsf(D)<1e-9f)continue;
  int x0=(int)floorf(fminf(x[0],fminf(x[1],x[2]))),x1=(int)ceilf(fmaxf(x[0],fmaxf(x[1],x[2]))),y0=(int)floorf(fminf(y[0],fminf(y[1],y[2]))),y1=(int)ceilf(fmaxf(y[0],fmaxf(y[1],y[2])));if(x0<0)x0=0;if(y0<0)y0=0;if(x1>=W)x1=W-1;if(y1>=H)y1=H-1;
  for(int b=y0;b<=y1;b++)for(int a=x0;a<=x1;a++){float px=a+.5f,py=b+.5f,w1=((px-x[0])*(y[2]-y[0])-(x[2]-x[0])*(py-y[0]))/D,w2=((x[1]-x[0])*(py-y[0])-(px-x[0])*(y[1]-y[0]))/D,w0=1-w1-w2;if(w0<-1e-4f||w1<-1e-4f||w2<-1e-4f)continue;float zz=w0*z[0]+w1*z[1]+w2*z[2];int q=b*W+a;if(zz<=zb[q])continue;zb[q]=zz;
   int u=(int)((w0*U[2*i[0]]+w1*U[2*i[1]]+w2*U[2*i[2]])*T),v=(int)((w0*U[2*i[0]+1]+w1*U[2*i[1]+1]+w2*U[2*i[2]+1])*T);if(u<0)u=0;if(v<0)v=0;if(u>=T)u=T-1;if(v>=T)v=T-1;const unsigned char*s=C+4*(v*T+u);oC[4*q]=s[0];oC[4*q+1]=s[1];oC[4*q+2]=s[2];oC[4*q+3]=s[3];const unsigned char*m=Nm+3*(v*T+u);oN[3*q]=m[0];oN[3*q+1]=m[1];oN[3*q+2]=m[2];}}}
