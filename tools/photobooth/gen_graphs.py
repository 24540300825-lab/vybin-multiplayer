import json,sys,re
sys.path.insert(0,'/home/claude/pbtool')
from nodec import build_all
r=json.load(open(sys.argv[1]))
imgs={'SKIN Layer 1.002': 'SKIN.002_tex', 'MAKE UP.001': 'Material.013_tex','Sphere.001_Bake1_PBR_Diffuse':'eye','Sphere.001_Bake1_PBR_Diffuse.004':'eye','V2-0001_PHOTOBOOTH00000000.mp4.001':'video'}
mats=[m for m in r['materials'] if isinstance(r['materials'][m],dict) and m not in('Fluffy Velvet.006',)]
g,o=build_all(r,mats,imgs)
canon={};G2={}
for k,v in g.items():
    body=v['src'].replace('BLG_'+k,'BLG')
    if body not in canon: canon[body]='G%d'%len(canon); G2[canon[body]]={'src':body.replace('vec4 BLG()','vec4 BLG_'+canon[body]+'()'),'n':v['n']}
    v['canon']=canon[body]
for m,v in o.items():
    if 'group' in v: v['group']=g[v['group']]['canon']
    v['images']=[list(x) for x in v['images']]
js='// Tự sinh từ HANA_GRAPH_REPORT.json (tools/photobooth/nodec.py + gen_graphs.py): graph shader HANA của Blender dịch nguyên văn sang GLSL. Không sửa tay.\nexport const BL_GROUPS = '+json.dumps(G2)+';\nexport const BL_MATS = '+json.dumps(o)+';\n'
open(sys.argv[2],'w').write(js)
print(len(js),list(G2))
