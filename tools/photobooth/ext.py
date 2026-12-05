from bl import Blend
import struct
b=Blend('rig.blend')
def idname(o): return b.get(o,'ID','name')
ML=b.layout('Mesh')
def mesh_of_object(objname):
  for i,x in enumerate(b.blocks):
    if x[0][:2]==b'OB' and idname(x[5])=='OB'+objname:
      b.ctx=i; me=b.at(b.get(x[5],'Object','data')); b.ctx=b.blocks.index(me); return me, x
def listbase(addr_off):
  first=struct.unpack_from('<Q',b.d,addr_off)[0]; out=[]
  while first:
    blk=b.at(first); out.append(blk[5]); first=b.get(blk[5],'bDeformGroup','next')
  return out
def extract(objname):
  me,ob=mesh_of_object(objname); o=me[5]; nv=b.get(o,'Mesh','totvert')
  groups=[b.get(g,'bDeformGroup','name') for g in listbase(o+ML['vertex_group_names'][0])]
  # positions
  ast=o+ML['attribute_storage'][0]; arr=b.get(ast,'AttributeStorage','dna_attributes'); na=b.get(ast,'AttributeStorage','dna_attributes_num')
  pos=None; ab=b.at(arr)
  for i in range(ab[4]):
    ao=ab[5]+i*24; nm=b.at(b.get(ao,'Attribute','name')); name=b.d[nm[5]:nm[5]+nm[3]].split(b'\0')[0].decode()
    if name=='position':
      dat=b.at(b.get(ao,'Attribute','data')); arrdata=b.at(b.get(dat[5],'AttributeArray','data'))
      pos=struct.unpack_from('<%df'%(nv*3),b.d,arrdata[5])
  cdo=o+ML['vdata'][0]; lay=b.at(b.get(cdo,'CustomData','layers'))
  dv=None
  for i in range(b.get(cdo,'CustomData','totlayer')):
    lo=lay[5]+i*112
    if b.get(lo,'CustomDataLayer','type')==2: dv=b.at(b.get(lo,'CustomDataLayer','data'))
  W=[]
  for i in range(nv):
    vo=dv[5]+i*16; p=b.get(vo,'MDeformVert','dw'); n=b.get(vo,'MDeformVert','totweight'); ws=[]
    if p and n:
      wb=b.at(p)
      for k in range(n): ws.append((groups[b.get(wb[5]+k*8,'MDeformWeight','def_nr')], b.get(wb[5]+k*8,'MDeformWeight','weight')))
    W.append(ws)
  return [pos[i*3:i*3+3] for i in range(nv)], W, groups
if __name__=='__main__':
  import sys
  P,W,G=extract(sys.argv[1])
  import collections
  c=collections.Counter(len([w for w in ws if w[1]>1e-4]) for ws in W); print(sorted(c.items()))
  lost=[sum(sorted([w for _,w in ws],reverse=True)[4:])/max(1e-9,sum(w for _,w in ws)) for ws in W]; print('max lost frac',max(lost),'mean',sum(lost)/len(lost))

import numpy as _np, math as _m
def _eul(r):
  x,y,z=r; cx,sx,cy,sy,cz,sz=_m.cos(x),_m.sin(x),_m.cos(y),_m.sin(y),_m.cos(z),_m.sin(z)
  Rx=_np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]);Ry=_np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]);Rz=_np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
  return Rz@Ry@Rx
def _quat(q):
  w,x,y,z=q; return _np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def world(objblk):
  o=objblk[5]; L=b.layout('Object')
  rm=b.get(o,'Object','rotmode'); R=_quat(b.get(o,'Object','quat')) if rm==0 else _eul(b.get(o,'Object','rot'))
  M=_np.eye(4); M[:3,:3]=R@_np.diag(b.get(o,'Object','size')); M[:3,3]=b.get(o,'Object','loc')
  p=b.get(o,'Object','parent')
  if p:
    pb=b.byold[p]; PI=_np.array(b.get(o,'Object','parentinv')).reshape(4,4).T
    M=world(pb)@PI@M
  return M
