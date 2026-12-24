from core import *
D={}
def d(f): D[f.__name__]=f; return f
def gold(r=.18,c='#e8b04a'): return pbr('gold',c,r,1.)
def bulbs(): return pbr('bulb','#ffcf87',emit=9.)
R=np.random
@d
def santa():
    """nhung đỏ ông già Noel, viền lông trắng, chuông vàng"""
    studio(1.05); drape('v',velvet('v','#b3121c','#ff6a5c',body=.62),folds=17,seed=3)
    x=np.linspace(-2.3,2.3,200); z=.62+.05*np.cos(x*4.4)*1.; P=np.stack([x,np.full(200,-.2)-.02*np.sin(x*7),z],1); w=hairmat('f','#fffaf2','#efe4d6',.7,sheen=.5); tube('core',P,.062,pbr('c','#f4ece0',.9)); fur('fur',P,.058,w,150000,.052)
    g=gold(); dk=pbr('dk','#1a0c04',.6); rb=satin('rb','#c9963a',.3)
    for i,(bx,l,r) in enumerate([(-1.3,.23,.05),(-1.16,.36,.062),(-.99,.2,.044),(-.32,.17,.04),(-.2,.27,.05),(.2,.24,.046),(.33,.15,.038),(.98,.21,.046),(1.15,.38,.062),(1.31,.24,.05)]):
        z0=.55; tube('s',[(bx,-.235,z0),(bx,-.24,z0-l*.5),(bx,-.24,z0-l)],.004,rb,8); bell((bx,-.25,z0-l-r),r,g,dk)
    for bx in(-1.15,1.15): bow((bx,-.3,.6),.13,satin('rb2','#d9a441',.25),tail=.7)
@d
def emerald():
    """rạp nhung ngọc lục bảo vén hai bên, dây vàng tua rua, rèm đèn"""
    studio(.95); drape('b',velvet('vb','#0a5a40','#5fd0a4',body=.5),folds=22,depth=.06,seed=4,yo=.14)
    vm=velvet('vf','#0f6048','#8af0c6',body=.6)
    for sg in(-1,1):
        def sh(X,Y,Z,u,v,sg=sg):
            k=v*3.0; pin=np.exp(-((v*3.0-1.72)/.55)**2); edge=(u if sg<0 else 1-u); full=.98*(1-.72*pin)*np.where(v*3.<1.72,1.,1-.12*pin); out=np.where(v*3.<1.72,1-(1-np.cos(np.pi*np.clip(v*3./1.72,0,1)))/2*.30,.7+.12*np.clip((v*3-1.72)/1.2,0,1)); w=2.35*np.where(v*3<1.72,(1-.62*np.clip(v*3/1.72,0,1)**1.7),.38+.1*np.clip((v*3-1.72),0,1)); return sg*(2.35-edge*w)+0*X+.0*k,Y*(1+.5*pin)-.10-.05*pin,Z-(.10*np.sin(edge*np.pi/2))*(1-np.clip(v*3/1.72,0,1))-.16*edge*np.clip(v*3/1.72,0,1)
        drape('f%d'%sg,vm,w=2.4,folds=9,depth=.075,seed=7+sg,shape=sh,yo=0)
    g=gold(.25); hg=hairmat('hg','#e9b652','#b67d24',.35,.7)
    for sg in(-1,1):
        cx=sg*1.86; a=np.linspace(0,2*np.pi,60); 
        for k in range(3): tube('rope',np.stack([cx+np.cos(a)*.47,-.12-np.sin(a)*.24,-.28-.035*k-sg*np.cos(a)*-.10],1),.018,stripes('rp','#f0c062','#a8752a',60,3.,rough=.35),10)
        for q,l in((sg*1.44,.0),(sg*1.52,.07)): top=(q,-.3,-.42-l); tube('t',[(q,-.3,-.3),top],.009,g,8); v,f=sphere(); mesh('h',v*[.034,.034,.045],f,None,g).location=top; n=5000; th=R.rand(n)*6.28; rr=np.sqrt(R.rand(n)); c0=np.stack([np.cos(th)*rr*.024+q,-.3+np.sin(th)*rr*.024,np.full(n,top[2]-.03)],1); c2=np.stack([np.cos(th)*rr*.05+q,-.3+np.sin(th)*rr*.05,top[2]-.25+R.rand(n)*.012],1); hair('ts',np.stack([c0,(c0+c2)/2+[0,0,.02],c2],1),.0011,.0009,hg)
    P=[]; 
    for i,x in enumerate(np.linspace(-1.35,1.35,15)):
        zz=np.arange(1.0,-1.2,-.115)+R.uniform(-.03,.03); P+= [(x+R.normal()*.008,.02,z) for z in zz]; tube('w',np.stack([np.full(20,x),np.full(20,.03),np.linspace(1.2,-1.2,20)],1),.0014,pbr('wr','#6a4a20',.4,.8),6)
    lights(P,bulbs(),.0075,.10)
@d
def bows():
    """satin ngà xếp ly, tường nơ nhung đỏ"""
    studio(.72); drape('v',satin('v','#fbead6',.34,.7),folds=30,depth=.045,seed=5,gather=.18,wander=.25)
    v=velvet('b','#b20f1d','#ff7a70',body=.7,crush=0); 
    for j,z in enumerate((.98,.56,.14,-.28,-.70,-1.1)):
        for i in range(8): x=(i-3.5)*.56+(.28 if j%2 else 0); bow((x,-.15,z+R.normal()*.012),.135+R.uniform(-.01,.01),v,R.normal()*.09,.75)
@d
def goldsequin():
    """sequin vàng champagne mật độ cao"""
    studio(.55); f=lambda x,z:.035*n2(x*3.2,z*.5,3,1.2)+.02*np.sin(x*9+n2(x*2,z*1.5,5)*1.2); sequins('s',metal('m','#e2b56a',.17,spark=.10,film=['#8a5413','#c98a2c','#f2c063','#d99d3e','#9c6420']),surf=f,tilt=.2); mesh('bk',[(-3,.09,-2),(3,.09,-2),(3,.09,2),(-3,.09,2)],[(0,1,2,3)],None,pbr('bk','#5a3a18',.8))
@d
def icesequin():
    """sequin băng ánh ngọc trai, bông tuyết bạc treo"""
    studio(.36); f=lambda x,z:.04*n2(x*2.6,z*.5,8,1.2)+.018*np.sin(x*8+n2(x*2,z*1.5,5)); sequins('s',metal('m','#d9e6f5',.15,spark=.10,film=['#2f57b8','#4f8fdc','#8f8fe6','#c07fcf','#3fb3bd','#3a6ad2']),surf=f,tilt=.18); mesh('bk',[(-3,.1,-2),(3,.1,-2),(3,.1,2),(-3,.1,2)],[(0,1,2,3)],None,pbr('bk','#5f7594',.8))
    g=glitmat('g','#ffffff','#ffffff',.5,330); g.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value=0; g.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value=(.85,.93,1,1); g.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=.45; s=pbr('st','#dfe6ee',.2,1.)
    for i,(x,z,r) in enumerate([(-1.27,.48,.15),(-.98,.08,.09),(-1.33,-.18,.10),(-.7,.62,.085),(-.28,.60,.06),(.24,.66,.075),(.72,.55,.10),(1.0,.18,.08),(1.28,.5,.13),(1.3,-.1,.12),(-1.05,-.55,.12),(1.05,-.5,.09),(-1.72,.2,.14),(1.75,.15,.13)]):
        v,f2=flake(r,i); o=mesh('fl',v,f2,None,g,False); o.location=(x,-.22,z); o.scale=(1.15,)*3; o.rotation_euler=(R.normal()*.12,R.normal()*.3,R.normal()*.3); tube('l',[(x,-.16,z+r*.9),(x,-.16,1.4)],.0012,s,6)
@d
def tinsel():
    """rèm kim tuyến sợi vàng-champagne, sao vàng"""
    studio(.8); g=R.default_rng(3); n=1500; 
    def strips(n,y,mat,seed,w=.0085):
        g=R.default_rng(seed); X=g.uniform(-2.3,2.3,n); m=70; z=np.linspace(1.4,-1.4,m); ph=g.uniform(0,6.28,n); tw=g.normal(0,1.4,n); V=np.zeros((n,m,2,3)); a=ph[:,None]*.25+tw[:,None]*(1.4-z)[None]*.55+.5*np.sin(z[None]*g.uniform(2,6,n)[:,None]+ph[:,None]); cx=X[:,None]+.012*np.sin(z[None]*g.uniform(1,3,n)[:,None]+ph[:,None])*(1.4-z)[None]; cy=y+g.normal(0,.022,n)[:,None]+.01*np.sin(z[None]*4+ph[:,None])
        for k,s in enumerate((-1,1)): V[:,:,k,0]=cx+s*w/2*np.cos(a); V[:,:,k,1]=cy+s*w/2*np.sin(a); V[:,:,k,2]=z[None]
        bf=np.array([(2*j,2*j+1,2*j+3,2*j+2) for j in range(m-1)]); F=(bf[None]+(np.arange(n)*2*m)[:,None,None]).reshape(-1,4); o=mesh('st',V.reshape(-1,3),F,None,mat); at=o.data.attributes.new('rnd','FLOAT','POINT'); at.data.foreach_set('value',np.repeat(g.random(n),2*m).astype('f4'))
    G=['#a8702a','#e4b058','#ffe6b0','#f4cf95','#d79c4a']; strips(n,.05,metal('m1','#e2b56a',.2,film=G),1); strips(900,-.02,metal('m2','#e2b56a',.14,film=['#c08a44','#ffe9bd','#fff6e2','#f0c27a']),2); mesh('bk',[(-3,.12,-2),(3,.12,-2),(3,.12,2),(-3,.12,2)],[(0,1,2,3)],None,pbr('bk','#3e230c',.8))
    gm=glitmat('g','#b06a10','#ffd070',.8,300); 
    for i,(x,z,r) in enumerate([(-1.26,.5,.15),(-.95,.12,.08),(-1.3,-.2,.1),(-.6,.63,.075),(.02,.66,.05),(.58,.6,.085),(1.0,.2,.09),(1.28,.52,.13),(1.3,-.15,.11),(-1.7,.0,.12),(1.72,.1,.12)]): v,f=star(r); o=mesh('s',v,f,None,gm,False); o.location=(x,-.13,z); o.rotation_euler=(0,R.normal()*.25,R.normal()*.35); tube('l',[(x,-.13,z+r),(x,-.13,1.4)],.0012,gold(),6)
@d
def coquette():
    """satin hồng phấn vắt võng, chuỗi ngọc trai, nơ hồng"""
    studio(.74); drape('v',satin('v','#f6aeb8',.3,.75),folds=24,depth=.055,seed=8,gather=.25)
    sm=satin('sw','#fbcad0',.27,.75); pm=pbr('pearl','#fff3ea',.18,.0,coat=1.); v,f=sphere(20,14); bm=satin('bw','#fbe6e2',.26)
    for i in range(4):
        x0=-2.2+i*1.1; nx,ny=160,70; u=np.linspace(0,1,nx)[None]; q=np.linspace(0,1,ny)[:,None]; sagz=.12+.30*q; Z=.80-sagz*4*u*(1-u)*(1+.0*q)-.03*q; X=x0+u*1.1; Y=-.20-.05*np.sin(q*np.pi*7+n2(u*4,q*2,i)*.7)*(.35+4*u*(1-u)*.65)-.05*np.sin(np.pi*q); P=np.stack(np.broadcast_arrays(X,Y,Z),-1); uv=np.stack(np.broadcast_arrays(q*.6,u*1.2),-1); o=mesh('sw',P.reshape(-1,3),grid(nx,ny),uv.reshape(-1,2),sm); m=o.modifiers.new('s','SUBSURF'); m.levels=0; m.render_levels=1
        for sg,r,k in((.50,.0115,1),(.60,.009,1)): 
            t=np.linspace(0,1,int(1.35/(r*2.02))); p=np.stack([x0+t*1.1,np.full_like(t,-.30),.78-sg*4*t*(1-t)],1); merged('pl',(v,f),p,r,None,pm)
    for i in range(5): bow((-2.2+i*1.1,-.33,.80),.15,bm,0,1.05)
    for i in range(46): x=R.uniform(-2,2); z=R.uniform(-1.1,.1); merged('pp',(v,f),[(x,-.085,z)],R.uniform(.007,.013),None,pm)
@d
def snowtulle():
    """voan trắng mỏng, rèm đèn đom đóm, bông tuyết kim tuyến"""
    studio(.36); drape('b',satin('b','#4d80dd',.45,.4),folds=20,depth=.05,seed=3,yo=.22)
    P=[]
    for i,x in enumerate(np.linspace(-1.95,1.95,24)):
        zz=np.arange(1.15,-1.15,-.125)+R.uniform(-.05,.05); P+=[(x+R.normal()*.01,.07,z) for z in zz]
    lights(P,bulbs(),.0085,.16,(1,.76,.45))
    t=M('tl'); t.set(Base_Color=srgb('#f6f9ff'),Roughness=.7,Transmission_Weight=0.,Sheen_Weight=.6); tr=t.n('ShaderNodeBsdfTransparent'); tl=t.n('ShaderNodeBsdfTranslucent'); tl.inputs[0].default_value=(.9,.94,1,1); a=t.n('ShaderNodeMixShader'); a.inputs[0].default_value=.5; t.l(t.b.outputs[0],a.inputs[1]); t.l(tl.outputs[0],a.inputs[2]); lw=t.n('ShaderNodeLayerWeight'); lw.inputs[0].default_value=.35; mr=t.n('ShaderNodeMapRange'); t.l(lw.outputs['Facing'],mr.inputs[0]); mr.inputs[3].default_value=.10; mr.inputs[4].default_value=.62; mx=t.n('ShaderNodeMixShader'); t.l(mr.outputs[0],mx.inputs[0]); t.l(tr.outputs[0],mx.inputs[1]); t.l(a.outputs[0],mx.inputs[2]); t.l(mx.outputs[0],t.o.inputs['Surface'])
    drape('t',t.m,folds=26,depth=.045,seed=11,yo=-.04); g=glitmat('g','#ffffff','#ffffff',.5,330); q=g.node_tree.nodes['Principled BSDF']; q.inputs['Metallic'].default_value=0; q.inputs['Emission Color'].default_value=(.9,.95,1,1); q.inputs['Emission Strength'].default_value=.35
    for i,(x,z,r) in enumerate([(-1.22,.45,.17),(-.88,.02,.09),(-1.32,-.2,.11),(-.62,.62,.10),(-.1,.66,.06),(.38,.62,.08),(.82,.36,.11),(1.24,.52,.14),(1.18,-.05,.13),(-1.0,-.55,.13),(1.32,-.5,.1),(-1.75,.1,.15),(1.72,.2,.16),(.0,-.9,.1)]):
        v,f=flake(r,i); o=mesh('fl',v,f,None,g,False); o.location=(x,-.16,z); o.rotation_euler=(0,R.normal()*.4,R.normal()*.25)
@d
def baubles():
    """nhung rêu, quả châu thuỷ tinh treo ruy băng"""
    studio(.9); drape('v',velvet('v','#17512c','#8fc79a',body=.6),folds=18,seed=12)
    ms=[pbr('r','#b3101c',.1,.85,coat=1.),pbr('g','#e6b04c',.13,1.),pbr('c','#f0dcc0',.2,.75,coat=1.),glitmat('gg','#b06a10','#ffd070',.8,330),glitmat('gr','#8f0c16','#ff9c8c',.75,330),pbr('gs','#ffffff',.02,0,.96),velvet('vv','#7c0c18','#ff8078',body=.9)]; cap=gold(.2); rb=satin('rb','#a3101d',.3); 
    L=[(-1.33,.10,.115,0),(-1.10,.45,.085,1),(-.90,.18,.07,3),(-1.18,-.28,.09,2),(-.68,.55,.065,4),(-.45,.64,.05,1),(-.16,.62,.055,6),(.12,.66,.048,2),(.42,.58,.062,0),(.68,.50,.075,3),(.92,.12,.075,2),(1.12,.42,.095,4),(1.34,.06,.11,1),(1.16,-.32,.085,0),(-1.62,.42,.1,6),(1.65,.40,.1,3),(-1.70,-.2,.11,1),(1.72,-.3,.11,4),(-.95,-.62,.08,5),(.98,-.72,.07,6)]
    for i,(x,z,r,k) in enumerate(L):
        y=-.2-r*.6; bauble((x,y,z),r,ms[k],cap); q=np.linspace(z+1.3*r,1.42,10); ribbon('rb',np.stack([np.full(10,x),np.full(10,y),q],1),(1,0,0),.011,rb,4); 
        if r>.08: bow((x,y-.02,z+r*1.42),r*.62,rb,R.normal()*.1,.8)
@d
def pinegarland():
    """vải lanh kem, vòng lá thông, quả mọng, nơ và đèn vàng"""
    studio(.68); m=M('ln'); u=m.n('ShaderNodeUVMap'); m.set(Base_Color=srgb('#f2e0c6'),Roughness=.85,Sheen_Weight=.35); b0=None
    for dr in('X','Y'):
        w=m.n('ShaderNodeTexWave',bands_direction=dr); w.inputs['Scale'].default_value=190; w.inputs['Distortion'].default_value=1.2; w.inputs['Detail Scale'].default_value=30; m.l(u.outputs[0],w.inputs[0]); b=m.n('ShaderNodeBump'); b.inputs['Strength'].default_value=.35; b.inputs['Distance'].default_value=.001; m.l(w.outputs[0],b.inputs['Height']); 
        if b0: m.l(b0.outputs[0],b.inputs['Normal'])
        b0=b
    m.l(b0.outputs[0],m.b.inputs['Normal']); drape('v',m.m,folds=20,depth=.06,seed=14)
    gm=hairmat('pn','#2f6b38','#174425',.5); wd=pbr('wd','#4a3018',.8); v,f=sphere(18,12); red=pbr('be','#c1121f',.16,coat=1.); gb=pbr('gb','#e3ae4e',.15,1.); LP=[]
    for x0,x1,sg in((-2.3,-1.12,.12),(-1.12,0,.17),(0,1.12,.17),(1.12,2.3,.12)): 
        P=sagline(x0,x1,.66,sg,-.17); pine('g',P,gm,wd,.115,1.15,int(x0*10)+40); n=26; i=R.randint(2,58,n); merged('be',(v,f),P[i]+R.normal(size=(n,3))*[.02,.0,.045]+[0,-.09,0],R.uniform(.010,.016,n),None,red); LP+=[tuple(P[j]+[0,-.10,R.normal()*.045]) for j in range(3,58,6)]; i=R.randint(4,56,4); [bauble(tuple(P[j]+[0,-.10,-.06]),R.uniform(.026,.036),gb if k%2 else red,gb) for k,j in enumerate(i)]
    for x,l in((-1.12,.95),(1.12,.95),(-2.0,.8),(2.0,.8)):
        q=np.linspace(0,1,40); P=np.stack([x+.03*np.sin(q*7),np.full(40,-.16),.66-l*q],1); pine('dr',P,gm,wd,.105,1.05,int(x*9)+60); merged('be',(v,f),P[R.randint(4,39,20)]+R.normal(size=(20,3))*[.045,0,.02]+[0,-.09,0],R.uniform(.010,.016,20),None,red); LP+=[tuple(P[j]+[R.normal()*.04,-.10,0]) for j in range(4,40,6)]
    lights(LP,bulbs(),.0085,.10); vb=velvet('vb','#a80f1c','#ff7a70',body=.75); [bow((x,-.32,.66),.17,vb,0,1.1) for x in(-1.12,0,1.12)]
@d
def candy():
    """satin sọc kẹo gậy đỏ trắng, kẹo gậy thật, dây pompom"""
    studio(.76); drape('v',stripes('st','#c8142a','#fbf3ea',1/.30,duty=.5),folds=24,depth=.045,seed=15,gather=.15,wander=.2)
    cm=stripes('cc','#d0112b','#fffaf4',14,1.,.5,False,.12); vb=satin('vb','#1f7a4a',.3); t=np.linspace(0,1,40)
    def cane(x,z,s,rot,fl=1): 
        a=np.linspace(np.pi,-.15,26); P=np.concatenate([np.stack([np.full(20,0.),np.zeros(20),np.linspace(-1.5,0,20)],1)[:-1],np.stack([.34+.34*np.cos(a),0*a,.34*np.sin(a)],1)])*s; P[:,0]*=fl; o=tube('cane',P,np.full(len(P),.10*s),cm,18,uvk=.25/s); o.location=(x,-.17,z); o.rotation_euler=(0,rot,0); E=bow((x+math.sin(rot)*-.5*s,-.17-.12*s,z-.45*s*math.cos(rot)),.24*s*1.35,vb,rot,.7)
    for x,z,s,r,fl in[(-1.30,.42,.24,.25,1),(-1.12,-.30,.19,-.2,-1),(1.30,.42,.24,-.25,-1),(1.14,-.30,.19,.2,1),(-1.75,.0,.24,.1,1),(1.75,.0,.24,-.1,-1)]: cane(x,z,s,r,fl)
    C=[hairmat('p%d'%i,a,b,.8) for i,(a,b) in enumerate([('#fffaf2','#f0e4d6'),('#cf1630','#a80d22'),('#2a8f58','#1c6b40'),('#f4c04e','#d79a2a')])]; k=0
    for x0,x1 in((-2.25,-.75),(-.75,.75),(.75,2.25)):
        P=sagline(x0,x1,.80,.17,-.17,140); tube('ln',P,.0025,pbr('l','#f4e6d0',.8),6)
        for j in range(4,138,9): c=P[j]; n=5200; q=runit(n); r=.036; hair('pom',np.stack([c+q*r*.15,c+q*r*.6,c+(q+R.normal(size=(n,3))*.08)*r*R.uniform(.92,1.05,n)[:,None]],1),.0011,.0008,C[k%4]); k+=1
@d
def tartan():
    """len dạ caro đỏ-xanh, chỉ vàng, nơ nhung lớn, chuông"""
    studio(.95); n=1400; w=np.zeros((n,3)); 
    def c(h): return np.array(srgb(h)[:3])
    base=c('#bb101e'); w[:]=base; S=[(0,.10,'#123b26'),(.13,.155,'#123b26'),(.28,.292,'#f2e7d2'),(.31,.42,'#0f2f3a'),(.44,.452,'#e7b345'),(.60,.612,'#e7b345'),(.72,.80,'#123b26'),(.88,.892,'#f2e7d2')]
    for a,b,h in S: w[int(a*n):int(b*n)]=c(h)
    i=np.arange(n); tw=((i[:,None]+i[None])//3)%2; A=np.where(tw[...,None]==1,w[None],w[:,None])*(.86+.14*((i[:,None]+i[None])%6<3)[...,None]); A=np.where(A<=.0031308,A*12.92,1.055*np.maximum(A,1e-6)**(1/2.4)-.055); im=image('tt',A)
    m=M('tw'); u=m.n('ShaderNodeUVMap'); mp=m.n('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1/.62,1/.62,1); m.l(u.outputs[0],mp.inputs[0]); t=m.n('ShaderNodeTexImage'); t.image=im; m.l(mp.outputs[0],t.inputs[0]); m.l(t.outputs[0],m.b.inputs['Base Color']); m.set(Roughness=.9,Sheen_Weight=.6,Sheen_Roughness=.5); f=m.n('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=500; m.l(u.outputs[0],f.inputs[0]); b=m.n('ShaderNodeBump'); b.inputs['Strength'].default_value=.5; b.inputs['Distance'].default_value=.002; m.l(f.outputs[0],b.inputs['Height']); m.l(b.outputs[0],m.b.inputs['Normal'])
    drape('v',m.m,folds=11,depth=.055,seed=16,gather=.4); vb=velvet('vb','#0f4a33','#7fd8b0',body=.75); g=gold(); dk=pbr('dk','#1a0c04',.6)
    gm=hairmat('pn','#2f6b38','#174425',.5); P=sagline(-2.3,2.3,.80,.0,-.17,200); P[:,2]=.68+.05*np.cos(P[:,0]*5.6); pine('g',P,gm,None,.10,1.1,3); lights([tuple(p+[0,-.09,R.normal()*.04]) for p in P[4::7]],bulbs(),.0085,.10)
    for x in(-1.12,1.12,0,-2.2,2.2):
        bow((x,-.32,.64),.19 if x else .14,vb,0,1.25); 
        for q,l in((-.045,.20),(.05,.27)): tube('s',[(x+q*.3,-.36,.62),(x+q,-.37,.62-l)],.003,g,6); bell((x+q,-.38,.62-l-.036),.036,g,dk)
@d
def midnight():
    """nhung xanh đêm, trăng sao vàng kim tuyến"""
    studio(.9); drape('v',velvet('v','#1a2f8a','#86a0ff',body=.6,glit=.07,gcol='#fff0c8'),folds=17,seed=18)
    gm=glitmat('g','#b06a10','#ffd070',.8,300); g=gold(.2)
    def hang(x,z,r): tube('l',[(x,-.2,z+r),(x,-.2,1.4)],.0013,g,6)
    a=np.linspace(-2.25,2.25,60); th=np.linspace(0,1,60); r=.20; P=np.stack([r*.78*np.cos(a),0*a,r*.78*np.sin(a)],1); o=tube('moon',P,.004+.058*np.sin(np.pi*th)**.8,gm,20,.6); o.location=(-1.14,-.2,.36); o.rotation_euler=(0,math.pi+.35,0); hang(-1.14,.36,.15)
    for i,(x,z,r) in enumerate([(-.78,.60,.065),(-1.34,-.08,.075),(-.88,.06,.05),(-.42,.66,.045),(-.05,.62,.06),(.36,.67,.045),(.70,.52,.085),(1.0,.18,.06),(1.27,.50,.13),(1.32,.0,.075),(1.1,-.42,.09),(-1.08,-.48,.10),(-1.7,.45,.1),(1.72,.3,.1),(-1.75,-.2,.08)]): v,f=star(r); o=mesh('s',v,f,None,gm if i%3 else g,False); o.location=(x,-.2,z); o.rotation_euler=(0,R.normal()*.25,R.normal()*.4); hang(x,z,r)
@d
def winecrystal():
    """nhung nghiền đỏ rượu, chuỗi pha lê"""
    studio(1.); drape('v',velvet('v','#7c0a2c','#ff7a9a',body=.8,crush=.55,rough=.42,glit=.02,gcol='#ffd9d0'),folds=15,seed=19)
    m=metal('cr','#ffffff',.04,film=['#ffd7ec','#ffffff','#d5e8ff','#fff1d0','#ffffff'],spark=.45); v,f=sphere(6,4); L=[];S=[]
    for x in np.arange(-2.1,2.11,.145):
        x=x+R.normal()*.01; e=.42-.72*min(1,abs(x)/1.35)**1.6+R.uniform(-.08,.08); z=1.3
        while z>e: big=R.random()<.16; r=.0165 if big else .0085; L.append((x,-.2,z-r)); S.append(r); z-=2*r+.010
        L.append((x,-.2,z-.03)); S.append(.026)
    n=len(L); S=np.array(S); SS=np.stack([S,S,S*np.where(S>.02,1.6,1.05)],1); merged('c',(v,f),L,SS,None,m,False); 
    for x in sorted({round(l[0],5) for l in L}): zs=[l[2] for l in L if round(l[0],5)==x]; tube('s',[(x,-.2,1.4),(x,-.2,min(zs))],.001,pbr('sl','#cfd3da',.2,1.),5)
@d
def knit():
    """len vặn thừng kem, dây tất Noel và pompom"""
    studio(.8); nx,nz=1500,850; x=np.linspace(-2.1,2.1,nx); z=np.linspace(1.2,-1.2,nz); X,Z=np.meshgrid(x,z); pit=.42; u=((X+2.1)/pit)%1.; c=(u-.5)*pit; H=np.zeros_like(X); per=.36; 
    for k in range(3):
        ph=2*np.pi*(Z/per+k/3.); cx=.060*np.sin(ph); dp=.5+.5*np.cos(2*ph); H=np.maximum(H,(.55+.45*dp)*np.sqrt(np.maximum(0,1-((c-cx)/.034)**2))*(np.abs(c)<.11))
    rib=(np.abs(c)>=.11); s=(np.abs(c)-.11)/.10; H=np.where(rib,np.maximum(H,.45*np.abs(np.sin(s*np.pi*2))**.6),H); st=.0125; sx=.0105; Y1=(Z/st+np.abs(((X/sx)%1.)-.5)*1.1)%1.; H=H+.13*np.sqrt(np.maximum(0,1-(2*Y1-1)**2))
    y=-H*.05+.02*n2(X*1.5,Z*1.5,4); P=np.stack([X,y,Z],-1); m=M('k'); m.set(Base_Color=srgb('#f5e8d8'),Roughness=.95,Sheen_Weight=.55,Sheen_Roughness=.5); tc=m.n('ShaderNodeUVMap'); f=m.n('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=420; f.inputs['Detail'].default_value=4; m.l(tc.outputs[0],f.inputs[0]); b=m.n('ShaderNodeBump'); b.inputs['Strength'].default_value=.6; b.inputs['Distance'].default_value=.002; m.l(f.outputs[0],b.inputs['Height']); m.l(b.outputs[0],m.b.inputs['Normal']); mesh('kn',P.reshape(-1,3),grid(nx,nz),np.stack([X,Z],-1).reshape(-1,2),m.m)
    n=26000; i=R.randint(0,nx*nz,n); c0=P.reshape(-1,3)[i]; q=runit(n)*[1,.6,1]; q[:,1]=-abs(q[:,1]); hair('fz',np.stack([c0,c0+q*.007,c0+q*.012+R.normal(size=(n,3))*.003],1),.00028,.00012,hairmat('fz','#fff8ec','#efe4d2',.8))
    w=hairmat('wf','#fffaf2','#f1e6d8',.8); cols=[('#b0121f','#ff7a70'),('#1f5a3a','#8fe0b4'),('#d9b98a','#fff0d0')]; P=sagline(-2.3,-0.0,.80,.15,-.10,100); P2=sagline(0,2.3,.80,.15,-.10,100); rp=stripes('rp','#c99a5b','#8a6231',70,3.,rough=.6)
    for Q in(P,P2): tube('r',Q,.007,rp,8)
    A=np.concatenate([P,P2]); 
    def at(x): return A[np.argmin(abs(A[:,0]-x))]
    for i,x in enumerate((-1.75,-1.28,-.86,.86,1.28,1.75)):
        o=at(x); t=np.linspace(0,1,30); s=.30; fl=1 if x<0 else -1; px=np.where(t<.6,0,((t-.6)/.4)**1.15*.52)*fl; pz=np.where(t<.6,-t/.6*.78,-.78-.16*np.sin((t-.6)/.4*np.pi*.5)); rad=np.interp(t,[0,.45,.62,.8,.95,1],[.20,.185,.20,.17,.13,.02]); C=np.stack([px,0*px,pz],1)*s+[o[0],o[1]-.055,o[2]-.05]; a,bb=cols[i%3]; tube('sock',C,rad*s,velvet('sk%d'%i,a,bb,body=.9),20,.55); cf=np.stack([np.linspace(-.17,.17,12)*s+o[0],np.full(12,o[1]-.075),np.full(12,o[2]-.065)],1); tube('cf',cf,.03,pbr('cw','#f6eee2',.9)); fur('cff',cf,.026,w,14000,.022,.0006)
    for i,x in enumerate((-2.0,-1.52,-1.07,-.6,-.32,-.06,.06+.26,.6,1.07,1.52,2.0)): o=at(x)+[0,-.04,-.045]; n=6500; q=runit(n); r=.045; a,b=[('#b0121f','#8e0c18'),('#fffaf2','#eadfcd'),('#2c6e48','#1f5236')][i%3]; hair('pom',np.stack([o+q*r*.15,o+q*r*.6,o+(q+R.normal(size=(n,3))*.08)*r*R.uniform(.9,1.05,n)[:,None]],1),.0011,.0008,hairmat('pm%d'%i,a,b,.85))
if __name__=='__main__':
    rx=int(sys.argv[1]); sp=int(sys.argv[2])
    for n in(sys.argv[3:] or D):
        try: reset(sum(map(ord,n))); D[n](); render(n,rx,sp)
        except Exception as e: import traceback; print('LOI',n); traceback.print_exc()
