# 2 bản phối (cộng bản gốc sepia). Công thức dùng chung cho Python (tô mảnh giấy) và JS (tô sàn, tường, khung) — JS đọc từ scenes.*.json
T={
'teal':dict(   # xa = teal nhạt, hơi nhoè · gần = vàng cam
  cold=[(.05,'#1D3035'),(.30,'#5B8791'),(.45,'#85B4BB'),(.58,'#ADD6DA'),(.70,'#C9E5E5'),(.82,'#E2F0E8'),(1,'#F8F6E6')],
  warm=[(.05,'#190D06'),(.18,'#573110'),(.33,'#9A5A1C'),(.50,'#CB7F2F'),(.68,'#EDB04F'),(.85,'#FADB94'),(1,'#FFF1CB')], w=(.48,.86), mix=1.,
  paper=['#FFF0C6','#F1EDD2','#B6DADC'],mist='#E6F0E5',light='#FFD37A',
  mat=['#F3CF86','#E2AC55'],edge='#FFEDC0',line='#17535F',fold='#D9A24C',txt=['#123A44','#A2561B','#24505A','rgba(18,58,68,.22)','#123A44'],
  foliage=None,frame=dict(ramp=[(.05,'#0B2529'),(.22,'#174B55'),(.45,'#447C80'),(.62,'#E0A94E'),(1,'#FFE09A')],bow=[(.05,'#3A1A0A'),(.25,'#A2521B'),(.5,'#E09A42'),(1,'#FFDF9E')]),
  blur=dict(sky=2.4,far=1.7,back=.8,wall=1.0)),
'noel':dict(   # viền xanh lá thông + chỉ vàng · bên trong ngả đỏ nhẹ · sao, đèn vàng sáng
  cold=[(.05,'#1C0A08'),(.18,'#48201A'),(.33,'#7C3E30'),(.50,'#B26A50'),(.68,'#DDA27C'),(.85,'#F3D3A8'),(1,'#FFF0D0')],
  warm=[(.05,'#1C0A08'),(.18,'#48201A'),(.33,'#7C3E30'),(.50,'#B26A50'),(.68,'#DDA27C'),(.85,'#F3D3A8'),(1,'#FFF0D0')], w=(.3,.8), mix=.5,
  paper=['#F8E4B6','#E6C194','#BC8060'],mist='#ECCB9E',light='#FFD24F',
  mat=['#2F6048','#224A38'],edge='#E9C15C',line='#E3B44A',fold='#1B3B2D',txt=['#F6E3B0','#EBBB4C','#E3D3A4','rgba(246,227,176,.24)','#EBBB4C'],
  foliage=[(.05,'#0B1D14'),(.20,'#1D4330'),(.40,'#3C6B4B'),(.58,'#7C9A70'),(.75,'#B4BE92'),(1,'#E6E0B8')],
  frame=dict(ramp=[(.05,'#0C2217'),(.22,'#163A27'),(.40,'#3E7A50'),(.52,'#E3B44A'),(1,'#FFE48A')],bow=[(.05,'#3D0E10'),(.22,'#8E2224'),(.42,'#B53A34'),(.6,'#E9B44C'),(1,'#FFE48A')]),
  blur={}),
}
DEPTH=dict(sky=0,far=.06,back=.28,board=.45,decor=.35,mid=.45,near=.88,fg=1,wipe=1,frame=1)
import numpy as np
hx=lambda s:np.array([int(s[i:i+2],16) for i in (5,3,1)],np.float32)
def ramp(L,st): xs=[a for a,_ in st]; c=np.array([hx(b) for _,b in st]); return np.stack([np.interp(L,xs,c[:,i]) for i in range(3)],-1).astype(np.float32)
def lum(c): return (.114*c[...,0]+.587*c[...,1]+.299*c[...,2])/255
def tint(c,d,t):
    L=lum(c); a,b=t['w']; w=np.clip((d-a)/(b-a),0,1); w=w*w*(3-2*w); r=ramp(L,t['cold'])*(1-w)+ramp(L,t['warm'])*w; return c*(1-t['mix'])+r*t['mix']
