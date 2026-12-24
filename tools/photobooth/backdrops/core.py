"""Bộ dựng phông photobooth: vải mô phỏng rủ + vật liệu Cycles + phụ kiện. Đơn vị mét. Khung hình rộng 4.0 × cao 2.25 m, tâm (0,0), vải ở y≈0, máy ảnh ở -y nhìn +y."""
import bpy,bmesh,math,random,numpy as np,os,sys
from mathutils import Vector,Matrix,Euler
W,H=4.0,2.25; OUT=os.environ.get('BD_OUT','./out/')
def reset(seed=1):
    bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(seed); np.random.seed(seed); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=96; c.use_adaptive_sampling=True; c.adaptive_threshold=.03; c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.max_bounces=6; c.diffuse_bounces=3; c.glossy_bounces=3; c.transmission_bounces=5; c.transparent_max_bounces=10; c.caustics_reflective=False; c.caustics_refractive=False; c.sample_clamp_indirect=6
    s.view_settings.view_transform='Khronos PBR Neutral'; s.view_settings.exposure=.25; s.render.film_transparent=False; s.render.threads_mode='AUTO'
    cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); s.collection.objects.link(o); s.camera=o; cam.type='PERSP'; d=9.; o.location=(0,-d,0); o.rotation_euler=(math.pi/2,0,0); cam.sensor_width=36; cam.lens=36*d/W; cam.clip_end=50
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.42,.38,.46,1); t=w.node_tree; bg=t.nodes['Background']; bg.inputs[1].default_value=.35; g2=t.nodes.new('ShaderNodeBackground'); g2.name='GL'; g2.inputs[1].default_value=1.; tc=t.nodes.new('ShaderNodeTexCoord'); sx=t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(tc.outputs['Generated'],sx.inputs[0]); cr=t.nodes.new('ShaderNodeValToRGB'); mr=t.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-1; t.links.new(sx.outputs[2],mr.inputs[0]); t.links.new(mr.outputs[0],cr.inputs[0]); e=cr.color_ramp.elements; e[0].color=(.75,.55,.42,1); e[1].color=(1.3,1.25,1.2,1); x=e.new(.48); x.color=(.30,.24,.24,1); x=e.new(.62); x.color=(.95,.88,.82,1); t.links.new(cr.outputs[0],g2.inputs[0]); lp=t.nodes.new('ShaderNodeLightPath'); mx=t.nodes.new('ShaderNodeMixShader'); t.links.new(lp.outputs['Is Glossy Ray'],mx.inputs[0]); t.links.new(bg.outputs[0],mx.inputs[1]); t.links.new(g2.outputs[0],mx.inputs[2]); t.links.new(mx.outputs[0],t.nodes['World Output'].inputs[0])
    return s
def area(loc,size,power,col=(1,1,1),target=(0,0,0),sy=None):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.color=col; l.size=size; 
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('a',l); o.location=loc; o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; bpy.context.scene.collection.objects.link(o); return o
def studio(k=1.,warm=1.):
    area((-4.2,-2.5,2.1),1.3,430*k,(1,.93,.84)); area((4.2,-2.3,.7),1.6,130*k,(.86,.92,1)); area((0,-6.5,1.6),2.4,90*k,(1,.97,.93))
def link(o,mat=None):
    bpy.context.scene.collection.objects.link(o)
    if mat: o.data.materials.append(mat)
    return o
def mesh(n,v,f,uv=None,mat=None,smooth=True):
    m=bpy.data.meshes.new(n); m.from_pydata([tuple(x) for x in v],[],[tuple(int(i) for i in x) for x in f]); m.update()
    if uv is not None:
        l=m.uv_layers.new(name='UVMap'); idx=np.zeros(len(m.loops),'i4'); m.loops.foreach_get('vertex_index',idx); l.data.foreach_set('uv',np.asarray(uv,'f4')[idx].ravel())
    if smooth: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    return link(bpy.data.objects.new(n,m),mat)
def grid(nx,ny): 
    i=np.arange((nx-1)*(ny-1)); a=i+i//(nx-1); return np.stack([a,a+1,a+nx+1,a+nx],1)
def noise1(x,seed,oct=3,f=1.):
    r=np.random.default_rng(seed); y=np.zeros_like(x,dtype='f8')
    for o in range(oct):
        for _ in range(4): y+=np.sin(x*f*(2**o)*r.uniform(.6,1.4)+r.uniform(0,6.28))*r.uniform(.4,1)/(2**o)/2
    return y
def n2(a,b,seed,f=1.,oct=3):
    r=np.random.default_rng(seed); y=np.zeros(np.broadcast(a,b).shape)
    for o in range(oct):
        for _ in range(4): y+=np.sin(a*f*2**o*r.uniform(.5,1.3)+b*f*2**o*r.uniform(-1,1)*.8+r.uniform(0,6.28))*r.uniform(.4,1)*.6**o/2
    return y
def drape(name,mat,w=4.9,h=3.0,top=1.42,folds=15,depth=.11,seed=1,gather=.35,nx=900,ny=260,wander=.5,flare=.25,yo=0.,x0=0.,second=.05,shape=None,omega=.03,sub=1):
    """rèm treo: nếp tròn dạng omega, bề rộng / độ sâu từng nếp khác nhau, trôi và nhập dần khi rủ xuống, nếp phụ nhỏ. shape(X,Y,Z,u,v) sửa dáng (buộc hông, vén…)"""
    r=np.random.default_rng(seed); t=np.linspace(0,1,nx)[None]; v=np.linspace(0,1,ny)[:,None]; wd=r.uniform(1-gather,1+gather,folds); e=np.concatenate([[0],np.cumsum(wd)])/wd.sum(); cw=np.interp(t[0],(e[1:]+e[:-1])/2,wd/wd.mean()*w/folds)[None]
    ph=np.interp(t[0],e,np.arange(folds+1))[None]*2*np.pi+wander*(.25+v)*n2(t*9,v*1.6,seed+1); am=np.interp(t[0],np.linspace(0,1,folds+1),r.uniform(.65,1.25,folds+1))[None]*(1+.25*n2(t*11,v*2.2,seed+2,oct=2))*(1+flare*v)
    X=(t-.5)*w+x0-np.sin(2*ph)*cw*omega*np.clip(am,.4,1.2); Y=-np.cos(ph)*depth*am-second*depth*np.sin(ph*2.0+n2(t*13,v*2,seed+4)*1.5)*am+.02*n2(t*22,v*5,seed+5)*(.3+v); Z=top-h*v+0*t; X=X+.02*v*n2(t*7,v*2,seed+6); Y=Y+yo
    if shape: X,Y,Z=shape(X,Y,Z,t,v)
    P=np.stack(np.broadcast_arrays(X,Y,Z),-1); arc=np.cumsum(np.concatenate([[0],np.linalg.norm(np.diff(P[ny//3],axis=0),axis=1)])); uv=np.stack([np.tile(arc,(ny,1)),np.tile((h*(1-v)),(1,nx))],-1)
    o=mesh(name,P.reshape(-1,3),grid(nx,ny),uv.reshape(-1,2),mat)
    if sub: m=o.modifiers.new('s','SUBSURF'); m.levels=0; m.render_levels=sub
    return o
def bake(o):
    dg=bpy.context.evaluated_depsgraph_get(); m=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=m; m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
# ---------- vật liệu
def srgb(h): h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1,)
class M:
    def __init__(s,name): s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.b=s.t.nodes['Principled BSDF']; s.o=s.t.nodes['Material Output']
    def n(s,ty,**k):
        x=s.t.nodes.new(ty)
        for a,b in k.items(): setattr(x,a,b)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def set(s,**k):
        for a,v in k.items(): s.b.inputs[a.replace('_',' ')].default_value=v
        return s
def aov(mt,name,sock):
    n=mt.n('ShaderNodeOutputAOV'); n.aov_name=name; mt.l(sock,n.inputs['Value'])
def velvet(name,col,sheen=None,glit=0.,gcol='#fff2d0',crush=0.,rough=.55,sw=1.,body=.5):
    """nhung: thân tối, sống nếp / mép nghiêng bắt sáng (sheen sợi), tuyết vải miết nhẹ theo chiều dọc"""
    m=M(name); c=srgb(col); u=m.n('ShaderNodeUVMap'); mp=m.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(9,1.1,1); m.l(u.outputs[0],mp.inputs[0])
    n1=m.n('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=2; n1.inputs['Detail'].default_value=5; m.l(mp.outputs[0],n1.inputs['Vector'])
    mx=m.n('ShaderNodeMix',data_type='RGBA'); mx.inputs[6].default_value=tuple(x*body*.82 for x in c[:3])+(1,); mx.inputs[7].default_value=tuple(min(1,x*body*1.18) for x in c[:3])+(1,); r=m.n('ShaderNodeMapRange'); r.inputs[1].default_value=.35; r.inputs[2].default_value=.65; m.l(n1.outputs[0],r.inputs[0]); m.l(r.outputs[0],mx.inputs[0]); m.l(mx.outputs[2],m.b.inputs['Base Color'])
    m.set(Roughness=rough,Specular_IOR_Level=.25,Sheen_Weight=sw,Sheen_Roughness=.32); m.b.inputs['Sheen Tint'].default_value=srgb(sheen) if sheen else tuple(min(1,x*1.6+.1) for x in c[:3])+(1,)
    f=m.n('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=900; f.inputs['Detail'].default_value=2; m.l(u.outputs[0],f.inputs['Vector']); b=m.n('ShaderNodeBump'); b.inputs['Strength'].default_value=.35; b.inputs['Distance'].default_value=.0015; m.l(f.outputs[0],b.inputs['Height']); last=b
    if crush:
        w=m.n('ShaderNodeTexNoise'); w.inputs['Scale'].default_value=5; w.inputs['Detail'].default_value=2; w.inputs['Distortion'].default_value=.9; m.l(u.outputs[0],w.inputs['Vector']); b2=m.n('ShaderNodeBump'); b2.inputs['Strength'].default_value=crush; b2.inputs['Distance'].default_value=.03; m.l(w.outputs[0],b2.inputs['Height']); m.l(b.outputs[0],b2.inputs['Normal']); last=b2
    m.l(last.outputs[0],m.b.inputs['Normal'])
    if glit: glitter(m,glit,gcol,u,last)
    return m.m
def glitter(m,dens,gcol,u,nrm=None,scale=420,rough=.18):
    """hạt kim tuyến: ô Voronoi, mỗi hạt một hướng riêng → hạt nào hướng về đèn thì loé"""
    v=m.n('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=scale; m.l(u.outputs[0],v.inputs['Vector']); sep=m.n('ShaderNodeSeparateColor'); m.l(v.outputs['Color'],sep.inputs[0])
    lt=m.n('ShaderNodeMath',operation='LESS_THAN'); m.l(sep.outputs[0],lt.inputs[0]); lt.inputs[1].default_value=dens; ds=m.n('ShaderNodeMath',operation='LESS_THAN'); m.l(v.outputs['Distance'],ds.inputs[0]); ds.inputs[1].default_value=.42; k=m.n('ShaderNodeMath',operation='MULTIPLY'); m.l(lt.outputs[0],k.inputs[0]); m.l(ds.outputs[0],k.inputs[1])
    g=m.n('ShaderNodeNewGeometry'); vm=m.n('ShaderNodeVectorMath',operation='SUBTRACT'); m.l(v.outputs['Color'],vm.inputs[0]); vm.inputs[1].default_value=(.5,.5,.5); vs=m.n('ShaderNodeVectorMath',operation='SCALE'); m.l(vm.outputs[0],vs.inputs[0]); vs.inputs['Scale'].default_value=1.1; va=m.n('ShaderNodeVectorMath',operation='ADD'); m.l(g.outputs['Normal'],va.inputs[0]); m.l(vs.outputs[0],va.inputs[1]); vn=m.n('ShaderNodeVectorMath',operation='NORMALIZE'); m.l(va.outputs[0],vn.inputs[0])
    gl=m.n('ShaderNodeBsdfAnisotropic') if False else m.n('ShaderNodeBsdfGlossy'); gl.inputs['Color'].default_value=srgb(gcol); gl.inputs['Roughness'].default_value=rough; m.l(vn.outputs[0],gl.inputs['Normal']); ms=m.n('ShaderNodeMixShader'); m.l(k.outputs[0],ms.inputs[0]); m.l(m.b.outputs[0],ms.inputs[1]); m.l(gl.outputs[0],ms.inputs[2]); m.l(ms.outputs[0],m.o.inputs['Surface']); aov(m,'spark',k.outputs[0]); ph=m.n('ShaderNodeMath',operation='MULTIPLY'); m.l(k.outputs[0],ph.inputs[0]); m.l(sep.outputs[1],ph.inputs[1]); aov(m,'phase',ph.outputs[0])
def satin(name,col,rough=.28,aniso=.75,glit=0.,gcol='#fff6e0',spec=.6):
    m=M(name); c=srgb(col); u=m.n('ShaderNodeUVMap'); m.set(Base_Color=c,Roughness=rough,Specular_IOR_Level=spec,Anisotropic=aniso,Sheen_Weight=.25,Sheen_Roughness=.4); m.b.inputs['Specular Tint'].default_value=tuple(.45+.55*x for x in c[:3])+(1,); tg=m.n('ShaderNodeTangent',direction_type='UV_MAP'); m.l(tg.outputs[0],m.b.inputs['Tangent'])
    wv=m.n('ShaderNodeTexWave',wave_type='BANDS',bands_direction='DIAGONAL'); wv.inputs['Scale'].default_value=260; m.l(u.outputs[0],wv.inputs['Vector']); b=m.n('ShaderNodeBump'); b.inputs['Strength'].default_value=.06; b.inputs['Distance'].default_value=.0006; m.l(wv.outputs[0],b.inputs['Height'])
    n=m.n('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=3.2; n.inputs['Detail'].default_value=3; m.l(u.outputs[0],n.inputs['Vector']); b2=m.n('ShaderNodeBump'); b2.inputs['Strength'].default_value=.25; b2.inputs['Distance'].default_value=.03; m.l(n.outputs[0],b2.inputs['Height']); m.l(b.outputs[0],b2.inputs['Normal']); m.l(b2.outputs[0],m.b.inputs['Normal'])
    if glit: glitter(m,glit,gcol,u,b2)
    return m.m
def pbr(name,col,rough=.4,metal=0.,trans=0.,coat=0.,emit=0.,**k):
    m=M(name); c=srgb(col); m.set(Base_Color=c,Roughness=rough,Metallic=metal,Transmission_Weight=trans,Coat_Weight=coat); 
    if emit: m.b.inputs['Emission Color'].default_value=c; m.b.inputs['Emission Strength'].default_value=emit; v=m.n('ShaderNodeValue'); v.outputs[0].default_value=1; aov(m,'bulb',v.outputs[0]); oi=m.n('ShaderNodeObjectInfo'); aov(m,'phase',oi.outputs['Random'])
    return m.m
def render(name,rx=2560,samples=None,aovs=True):
    s=bpy.context.scene; s.render.resolution_x=rx; s.render.resolution_y=round(rx*H/W); vl=s.view_layers[0]; vl.use_pass_diffuse_color=True; vl.use_pass_glossy_color=True
    if samples: s.cycles.samples=samples
    for a in('spark','phase','bulb'): x=vl.aovs.add(); x.name=a; x.type='VALUE'
    s.render.image_settings.file_format='OPEN_EXR_MULTILAYER' if False else 'PNG'; s.render.image_settings.color_mode='RGB'; s.render.filepath=OUT+name+'.png'
    if aovs:
        ng=bpy.data.node_groups.new('cmp','CompositorNodeTree'); s.compositing_node_group=ng; rl=ng.nodes.new('CompositorNodeRLayers'); fo=ng.nodes.new('CompositorNodeOutputFile'); fo.directory=OUT; fo.file_name=name+'_m'; fo.format.media_type='IMAGE'; fo.format.file_format='PNG'; fo.format.color_mode='RGB'; fo.format.color_management='OVERRIDE'; fo.format.view_settings.view_transform='Raw'; cb=ng.nodes.new('CompositorNodeCombineColor'); ng.links.new(rl.outputs['spark'],cb.inputs[0]); ng.links.new(rl.outputs['phase'],cb.inputs[1]); ng.links.new(rl.outputs['bulb'],cb.inputs[2]); fo.file_output_items.new('RGBA','m'); ng.links.new(cb.outputs[0],fo.inputs[0]); ng.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor'); 
        for q,nm in(('Diffuse Color','d'),('Glossy Color','g')):
            f2=ng.nodes.new('CompositorNodeOutputFile'); f2.directory=OUT; f2.file_name=name+'_'; f2.format.media_type='IMAGE'; f2.format.file_format='PNG'; f2.format.color_mode='RGB'; f2.format.color_depth='16'; f2.format.color_management='OVERRIDE'; f2.format.view_settings.view_transform='Raw'; f2.file_output_items.new('RGBA',nm); ng.links.new(rl.outputs[q],f2.inputs[0])
        go=ng.nodes.new('NodeGroupOutput'); ng.links.new(rl.outputs['Image'],go.inputs[0])
    import time; t=time.time(); bpy.ops.render.render(write_still=True); print('RENDER',name,round(time.time()-t),'s',flush=True)

# ---------- phụ kiện
def merged(name,base,locs,scales,rots,mat,smooth=True,uvper=False):
    """nhân 1 mesh gốc (verts,faces) thành nhiều bản trong 1 mesh"""
    bv,bf=base; bv=np.asarray(bv,'f8'); bf=np.asarray(bf); n=len(locs); R=np.asarray(rots) if rots is not None else np.tile(np.eye(3),(n,1,1)); S=np.asarray(scales,'f8').reshape(n,-1,1) if np.ndim(scales) else np.full((n,1,1),scales)
    V=np.einsum('nij,vj->nvi',R,bv)*S.reshape(n,1,-1)+np.asarray(locs)[:,None]; F=(bf[None]+(np.arange(n)*len(bv))[:,None,None]).reshape(-1,bf.shape[1]); m=bpy.data.meshes.new(name); m.vertices.add(n*len(bv)); m.vertices.foreach_set('co',V.ravel()); k=bf.shape[1]; m.loops.add(F.size); m.loops.foreach_set('vertex_index',F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start',np.arange(len(F))*k); m.polygons.foreach_set('use_smooth',[smooth]*len(F)); m.update(calc_edges=True)
    a=m.attributes.new('rnd','FLOAT','POINT'); a.data.foreach_set('value',np.repeat(np.random.rand(n),len(bv)).astype('f4')); return link(bpy.data.objects.new(name,m),mat)
def sphere(nu=24,nv=16):
    v=[];f=[]
    for j in range(nv+1):
        t=math.pi*j/nv
        for i in range(nu): p=2*math.pi*i/nu; v.append((math.sin(t)*math.cos(p),math.sin(t)*math.sin(p),math.cos(t)))
    for j in range(nv):
        for i in range(nu): f.append((j*nu+i,(j+1)*nu+i,(j+1)*nu+(i+1)%nu,j*nu+(i+1)%nu))
    return np.array(v),np.array(f)
def tube(name,P,rad,mat,ns=14,flat=1.,uvk=1.):
    P=np.asarray(P,'f8'); n=len(P); rad=np.broadcast_to(np.asarray(rad,'f8'),(n,)); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; N=np.zeros_like(P); u=np.array([0,-1.,0]) if abs(T[0,1])<.9 else np.array([1.,0,0])
    for i in range(n): u=u-T[i]*u.dot(T[i]); u/=np.linalg.norm(u); N[i]=u
    B=np.cross(T,N); a=np.linspace(0,2*np.pi,ns+1); V=P[:,None]+(N[:,None]*np.cos(a)[None,:,None]*flat+B[:,None]*np.sin(a)[None,:,None])*rad[:,None,None]; L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))])*uvk; uv=np.stack(np.broadcast_arrays(L[:,None],(a/(2*np.pi))[None]),-1); return mesh(name,V.reshape(-1,3),grid(ns+1,n),uv.reshape(-1,2),mat)
def hair(name,curves,r0,r1,mat):
    """curves: (N,k,3) → sợi tóc Cycles thật"""
    C=np.asarray(curves,'f4'); n,k,_=C.shape; h=bpy.data.hair_curves.new(name); h.add_curves([k]*n); h.attributes['position'].data.foreach_set('vector',C.ravel()); r=h.attributes.get('radius') or h.attributes.new('radius','FLOAT','POINT'); r.data.foreach_set('value',np.tile(np.linspace(r0,r1,k),n).astype('f4')); return link(bpy.data.objects.new(name,h),mat)
def hairmat(name,c1,c2,rough=.6,metal=0.,sheen=.3):
    m=M(name); i=m.n('ShaderNodeHairInfo'); mx=m.n('ShaderNodeMix',data_type='RGBA'); mx.inputs[6].default_value=srgb(c1); mx.inputs[7].default_value=srgb(c2); m.l(i.outputs['Random'],mx.inputs[0]); m.l(mx.outputs[2],m.b.inputs['Base Color']); m.set(Roughness=rough,Metallic=metal,Sheen_Weight=sheen); return m.m
def runit(n): v=np.random.normal(size=(n,3)); return v/np.linalg.norm(v,axis=1)[:,None]
def fur(name,P,rad,mat,n=60000,ln=.05,r=.0007,curl=.5):
    """lông quanh trục P"""
    P=np.asarray(P); t=np.random.rand(n)*(len(P)-1.001); i=t.astype(int); f=(t-i)[:,None]; c=P[i]*(1-f)+P[i+1]*f; T=P[i+1]-P[i]; T/=np.linalg.norm(T,axis=1)[:,None]; d=runit(n); d-=T*(d*T).sum(1)[:,None]; d/=np.linalg.norm(d,axis=1)[:,None]; L=ln*np.random.uniform(.6,1.15,n)[:,None]; j=runit(n)*curl; g=np.array([0,0,-.35]); c0=c+d*rad; clump=n2(c[:,0]*40,c[:,2]*40,3)[:,None]*np.array([1,0,.3])*.35
    return hair(name,np.stack([c0,c0+(d+clump*.5+j*.4)*L*.45,c0+(d*.85+clump+j*.8+g)*L*.95],1),r,r*.25,mat)
def ribbon(name,P,Wd,w,mat,nw=14,wr=0.,k=3):
    P=np.asarray(P,'f8'); n=len(P); Wd=np.broadcast_to(np.asarray(Wd,'f8'),(n,3)); w=np.broadcast_to(np.asarray(w,'f8'),(n,)); s=np.linspace(-.5,.5,nw); T=np.gradient(P,axis=0); N=np.cross(T,Wd); N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; wrk=np.broadcast_to(np.asarray(wr,'f8'),(n,)); V=P[:,None]+Wd[:,None]*(s[None]*w[:,None])[...,None]+N[:,None]*(np.cos(s*2*np.pi*k)[None]*wrk[:,None])[...,None]; L=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); uv=np.stack(np.broadcast_arrays(s[None]*w[:,None],L[:,None]),-1); o=mesh(name,V.reshape(-1,3),grid(nw,n),uv.reshape(-1,2),mat); m=o.modifiers.new('t','SOLIDIFY'); m.thickness=.0025; m.offset=0; m=o.modifiers.new('s','SUBSURF'); m.levels=0; m.render_levels=1; return o
def bow(loc,s,mat,rot=0.,tail=1.,tails=True):
    """nơ thật: 2 quai xếp nếp ở nút, nút vải phồng, 2 đuôi cắt chữ V"""
    E=bpy.data.objects.new('bow',None); bpy.context.scene.collection.objects.link(E); t=np.linspace(0,1,40); O=[]
    for sg in(-1,1):
        x=sg*np.sin(np.pi*t)**.85*1.0; y=-.32*np.sin(2*np.pi*t)*(.6+.4*np.sin(np.pi*t))-.06; z=.2*np.sin(np.pi*t)**1.2; pin=np.sin(np.pi*t); O.append(ribbon('loop',np.stack([x,y,z],1),(0,0,1),.24+.62*pin**.7,mat,26,.05*(1-pin)**1.2+.012,3.5))
        if tails: q=np.linspace(0,1,36); px=sg*(.08+.62*q**.8*(1+.12*np.sin(q*5))); pz=-1.55*tail*q; py=-.02-.10*np.sin(q*6+sg)*q; Pt=np.stack([px,py,pz],1); r=ribbon('tail',Pt,(np.cos(.25)*1.,0,sg*.25),.2+.34*np.minimum(1,q*1.6),mat,18,.05*(1-q)**2+.012,2.5); O.append(r); vs=r.data.vertices; nw=18; [setattr(vs[35*nw+j],'co',vs[35*nw+j].co+Vector((0,0,.22*(1-abs(j/(nw-1)*2-1))))) for j in range(nw)]; [setattr(vs[34*nw+j],'co',vs[34*nw+j].co+Vector((0,0,.11*(1-abs(j/(nw-1)*2-1))))) for j in range(nw)]
    a=np.linspace(-1,1,16); O.append(ribbon('knot',np.stack([a*.17,-.16-.1*np.sqrt(1-a*a*.98),a*0],1),(0,0,1),.3+.03*a*a,mat,16,.018,2.5))
    for o in O: o.parent=E
    E.location=loc; E.scale=(s,s,s); E.rotation_euler=(0,rot,0); return E
def bauble(loc,r,mat,cap,string=None,top=1.4):
    v,f=sphere(48,32); o=mesh('b',v*r,f,None,mat); o.location=loc; tube('cap',np.array([[0,0,0],[0,0,.0],[0,0,.18*r],[0,0,.2*r]])+np.array([[0,0,-.02*r]]+[[0,0,0]]*3)+np.array(loc)+(0,0,.96*r),[.01*r,.24*r,.22*r,.01*r],cap); a=np.linspace(0,2*np.pi,20); tube('ring',np.stack([np.cos(a)*.1*r,0*a,np.sin(a)*.1*r],1)+np.array(loc)+(0,0,1.24*r),.016*r+.0006,cap,8)
    if string: tube('str',np.stack([np.full(12,loc[0]),np.full(12,loc[1]),np.linspace(loc[2]+1.3*r,top,12)],1),.0018,string,6)
    return o
def bell(loc,r,mat,dark):
    v,f=sphere(40,28); mesh('bl',v*r,f,None,mat).location=loc; a=np.linspace(0,2*np.pi,40); tube('rim',np.stack([np.cos(a)*r*1.02,np.sin(a)*r*1.02,0*a],1)+np.array(loc),.055*r,mat,8); tube('ring',np.stack([np.cos(a)*.17*r,0*a,np.sin(a)*.17*r],1)+np.array(loc)+(0,0,1.12*r),.045*r,mat,8)
    q=np.linspace(-1.15,1.15,16); tube('slit',np.stack([np.sin(q)*r*1.0,-np.sqrt(np.maximum(0,1-.5**2))*r*np.cos(q)*1.0,-.5*np.cos(q)*r],1)+np.array(loc),.05*r,dark,8); [mesh('h',v*.12*r,f,None,dark).__setattr__('location',(loc[0]+x*r*.92,loc[1]-r*.38,loc[2]-r*.3)) for x in(-.9,.9)]
def lights(P,mat,r=.008,power=.12,col=(1,.72,.38)):
    """đèn đom đóm: bóng phát sáng thật + nguồn sáng nhỏ hắt lên vải"""
    v,f=sphere(12,8); 
    for i,p in enumerate(P):
        o=mesh('bulb',v*np.array([r,r,r*1.5]),f,None,mat); o.location=tuple(p); o.visible_shadow=False
        l=bpy.data.lights.new('p','POINT'); l.energy=power; l.color=col; l.shadow_soft_size=.015; q=bpy.data.objects.new('p',l); q.location=(p[0],p[1]-.012,p[2]); bpy.context.scene.collection.objects.link(q)
def star(r,ri=.45,th=.22,n=5):
    v=[(0,-th*r,0),(0,th*r,0)]; f=[]
    for i in range(2*n): a=math.pi*i/n+math.pi/2; q=r if i%2==0 else r*ri; v.append((math.cos(a)*q,0,math.sin(a)*q))
    for i in range(2*n): a=2+i;b=2+(i+1)%(2*n); f+=[(0,b,a),(1,a,b)]
    return np.array(v),np.array(f)
def flake(r,seed=0):
    """bông tuyết 6 cánh có nhánh"""
    rg=np.random.default_rng(seed); br=[(.32,.30),(.52,.26),(.74,.17)] if seed%2 else [(.28,.2),(.48,.36),(.7,.22),(.86,.1)]; V=[];F=[]
    def bar(a,b,w):
        a=np.array(a);b=np.array(b); d=(b-a)/np.linalg.norm(b-a); n=np.array([-d[1],d[0]])*w/2; q=[a-n,a+n,b+n*.6,b-n*.6]; k=len(V)
        for y in(-w*.35,w*.35): V.extend([(p[0],y,p[1]) for p in q])
        F.extend([(k,k+1,k+2,k+3),(k+7,k+6,k+5,k+4),(k,k+4,k+5,k+1),(k+1,k+5,k+6,k+2),(k+2,k+6,k+7,k+3),(k+3,k+7,k+4,k)])
    for i in range(6):
        a=math.pi/3*i+math.pi/6; d=np.array([math.cos(a),math.sin(a)]); bar((0,0),d*r,.07*r)
        for p,l in br:
            for s in(-1,1): e=np.array([math.cos(a+s*1.05),math.sin(a+s*1.05)]); bar(d*r*p,d*r*p+e*r*l,.055*r)
    return np.array(V),np.array(F)
def pine(name,P,mat,wood=None,width=.11,dens=1.,seed=1):
    """vòng lá thông: nhánh con toả quanh trục, lá kim mọc nghiêng dọc từng nhánh"""
    r=np.random.default_rng(seed); P=np.asarray(P,'f8'); L=np.linalg.norm(np.diff(P,axis=0),axis=1).sum(); nb=int(L*260*dens); t=np.sort(r.random(nb))*(len(P)-1.001); i=t.astype(int); f=(t-i)[:,None]; c=P[i]*(1-f)+P[i+1]*f; T=P[i+1]-P[i]; T/=np.linalg.norm(T,axis=1)[:,None]; d=r.normal(size=(nb,3)); d-=T*(d*T).sum(1)[:,None]; d/=np.linalg.norm(d,axis=1)[:,None]; d=d+T*.7*r.choice([-1,1],nb,p=[.25,.75])[:,None]; d[:,1]=np.where(d[:,1]>.25,-d[:,1],d[:,1]); d/=np.linalg.norm(d,axis=1)[:,None]; bl=width*r.uniform(.55,1.25,nb); q=34; s=np.tile(np.linspace(.12,1,q),(nb,1)); base=c[:,None]+d[:,None]*(s*bl[:,None])[...,None]; base[...,2]-=(s**2*bl[:,None])*.18
    e=r.normal(size=(nb,q,3)); e-=d[:,None]*(e*d[:,None]).sum(-1)[...,None]; e/=np.linalg.norm(e,axis=-1)[...,None]; nd=e*.8+d[:,None]*.62; nl=width*.26*r.uniform(.7,1.2,(nb,q))*(1.05-.45*s); a=base.reshape(-1,3); b=(base+nd*nl[...,None]).reshape(-1,3); m=(a+b)/2+r.normal(size=a.shape)*.0012; hair(name,np.stack([a,m,b],1),.0011,.0004,mat)
    hair(name+'w',np.stack([c,c+d*bl[:,None]*.5,c+d*bl[:,None]],1),.0018,.0008,wood or mat); return c
def sagline(x0,x1,z,sag,y=-.12,n=60,k=1): x=np.linspace(x0,x1,n); u=(x-x0)/(x1-x0)*k%1.; u[-1]=1; return np.stack([x,np.full(n,y),z-sag*4*u*(1-u)],1)
def sequins(name,mat,r=.0125,dx=.0165,dz=.0155,w=4.4,h=2.6,surf=None,tilt=.22,yo=0.,seed=1):
    g=np.random.default_rng(seed); nx=int(w/dx); nz=int(h/dz); X,Z=np.meshgrid(np.arange(nx)*dx-w/2,np.arange(nz)*dz-h/2); X=X+(np.arange(nz)%2)[:,None]*dx/2; X=X.ravel()+g.normal(size=X.size)*.0007; Z=Z.ravel()+g.normal(size=Z.size)*.0007; s=surf or (lambda x,z:0*x); e=.004; Y=s(X,Z); gx=(s(X+e,Z)-s(X-e,Z))/(2*e); gz=(s(X,Z+e)-s(X,Z-e))/(2*e); N=np.stack([gx+g.normal(size=X.size)*tilt*.55,-np.ones_like(X),gz+g.normal(size=X.size)*tilt*.55+.28],1); N/=np.linalg.norm(N,axis=1)[:,None]; A=np.cross(N,np.array([0,0,1.])); A/=np.linalg.norm(A,axis=1)[:,None]; B=np.cross(A,N); R=np.stack([A,B,N],2); k=10; a=np.arange(k)*2*np.pi/k
    bv=np.concatenate([[[0,0,-.18]],np.stack([np.cos(a),np.sin(a),0*a],1)]); bf=np.array([(0,1+i,1+(i+1)%k) for i in range(k)]); return merged(name,(bv,bf),np.stack([X,Y+yo,Z],1),r,R,mat)
def metal(name,col,rough=.2,var=.0,film=False,spark=0.):
    m=M(name); m.set(Metallic=1.,Roughness=rough,Base_Color=srgb(col)); a=m.n('ShaderNodeAttribute',attribute_name='rnd')
    if film:
        r=m.n('ShaderNodeValToRGB'); lw=m.n('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35; g=m.n('ShaderNodeNewGeometry'); sp=m.n('ShaderNodeSeparateXYZ'); m.l(g.outputs['Normal'],sp.inputs[0]); ad=m.n('ShaderNodeMath',operation='MULTIPLY_ADD'); m.l(sp.outputs[0],ad.inputs[0]); ad.inputs[1].default_value=.9; ad.inputs[2].default_value=.45; a2=m.n('ShaderNodeMath',operation='MULTIPLY_ADD'); m.l(a.outputs['Fac'],a2.inputs[0]); a2.inputs[1].default_value=.25; m.l(ad.outputs[0],a2.inputs[2]); m.l(a2.outputs[0],r.inputs[0]); e=r.color_ramp.elements; cs=film; e[0].color=srgb(cs[0]); e[1].color=srgb(cs[-1])
        for i,c in enumerate(cs[1:-1]): x=e.new((i+1)/(len(cs)-1)); x.color=srgb(c)
        m.l(r.outputs[0],m.b.inputs['Base Color'])
    if spark: lt=m.n('ShaderNodeMath',operation='LESS_THAN'); m.l(a.outputs['Fac'],lt.inputs[0]); lt.inputs[1].default_value=spark; aov(m,'spark',lt.outputs[0]); ml=m.n('ShaderNodeMath',operation='FRACT'); mm=m.n('ShaderNodeMath',operation='MULTIPLY'); m.l(a.outputs['Fac'],mm.inputs[0]); mm.inputs[1].default_value=57.; m.l(mm.outputs[0],ml.inputs[0]); aov(m,'phase',ml.outputs[0])
    return m.m
def glitmat(name,col,gcol,dens=.75,scale=300,obj=True):
    m=M(name); m.set(Base_Color=srgb(col),Roughness=.45,Metallic=.5); u=m.n('ShaderNodeTexCoord'); 
    class U: outputs=[u.outputs['Object']]
    glitter(m,dens,gcol,U,scale=scale,rough=.22); return m.m
def stripes(name,c1,c2,k,twist=0.,duty=.5,sat=True,rough=.3):
    m=M(name); u=m.n('ShaderNodeUVMap'); s=m.n('ShaderNodeSeparateXYZ'); m.l(u.outputs[0],s.inputs[0]); a=m.n('ShaderNodeMath',operation='MULTIPLY'); m.l(s.outputs[0],a.inputs[0]); a.inputs[1].default_value=k; b=m.n('ShaderNodeMath',operation='MULTIPLY_ADD'); m.l(s.outputs[1],b.inputs[0]); b.inputs[1].default_value=twist; m.l(a.outputs[0],b.inputs[2]); f=m.n('ShaderNodeMath',operation='FRACT'); m.l(b.outputs[0],f.inputs[0]); g=m.n('ShaderNodeMath',operation='LESS_THAN'); m.l(f.outputs[0],g.inputs[0]); g.inputs[1].default_value=duty; mx=m.n('ShaderNodeMix',data_type='RGBA'); m.l(g.outputs[0],mx.inputs[0]); mx.inputs[6].default_value=srgb(c2); mx.inputs[7].default_value=srgb(c1); m.l(mx.outputs[2],m.b.inputs['Base Color']); m.set(Roughness=rough,Coat_Weight=.0 if sat else .7,Sheen_Weight=.2 if sat else 0.,Anisotropic=.6 if sat else 0.)
    if sat: tg=m.n('ShaderNodeTangent',direction_type='UV_MAP'); m.l(tg.outputs[0],m.b.inputs['Tangent'])
    return m.m
def image(name,arr,data=False):
    h,w,_=arr.shape; im=bpy.data.images.new(name,w,h,float_buffer=data,is_data=data); im.pixels.foreach_set(np.concatenate([arr,np.ones((h,w,1))],2).astype('f4').ravel()); im.pack() if not data else None; return im
