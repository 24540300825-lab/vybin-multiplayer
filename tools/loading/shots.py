from drv import *; import cv2,numpy as np
G='map-game';X='map-xmasin';K='assets/xmas-garden/kit.glb';H='season-christmas-house';E='map-exterior-l2'
def o(a,*n,ry=0,**k): return dict(parts=[dict(asset=a,nodes=list(n),local=True,ry=ry,**k)])
S={}
for n in ['Air_Hockey','Foosball','Quiz_Booth','Dartboard','Basketball_1','Arcade_Pong','Arcade_Tetris','Arcade_Snake','Dance_Machine','Score_Board','Caro_Table','Card_Table','Connect4','Spiral_Stair','Stair','P_TV_Unit','P_Sofa','P_Pouf','P_Pendant_1','P_Plant_Desk','P_Plant_Loft_A']: S['g_'+n]=o(G,n)
for n in ['XM_In_Shell','XM_In_Windows','XM_In_Fireplace','XM_In_Tree','XM_In_GiftBench','Sofa','XM_In_CoffeeTable','XM_In_Easel','XM_In_CardDresser','XM_In_Shelves','XM_In_Armchair','XM_In_Garland','XMD5_Candle_Window_Console','XMD5_Winter_Village_Console','XMD5_Cocoa_Bar','XMD5_Pendant_Lanterns','XMD5_Hanging_Stars','XMD5_Winter_Wall_Art','XMD4_Tree_Gifts']: S['x_'+n]=o(X,n)
for n in ['WG_01_Grand_Christmas_Fir','WG_02_Winter_Gateway','WG_03_Cozy_Bench','WG_04_Twin_Lantern_Post','WG_05_Snow_Path_Lantern','WG_06_Winter_Urn','WG_07_Cedar_Flower_Trough','WG_08_Christmas_Gifts','WG_09_Snowman','WG_10_Illuminated_Reindeer','WG_11_Candy_Cane_Stake','WG_12_Fence_Garland_2m','WG_14_Starlight_Stake','WG_16_Snowy_Evergreen_Bundle','WG_17_Festive_Sleigh']: S['k_'+n]=o(K,n+'__L0')
S['e_house']=dict(parts=[dict(asset=E,nodes=['HOUSE_L1','HOUSE_L2'],not_=None),dict(asset=H,nodes=['exterior@L2-2','/XMD/'])],ppm=60)
S['e_house']['parts'][0].pop('not_'); S['e_house']['parts'][0]['not']='^(L2_Greenhouse|L2_Roof_Lounge|L2_Roof_Rail|L2_Roof_StairCap)'
S['e_fence']=dict(parts=[dict(asset=E,nodes=['FENCE','GATE'])],ppm=60)
S['x_room']=dict(parts=[dict(asset=X,nodes=['/./'],**{'not':'^COL_|XM_In_Porch'})],ppm=150)
S['g_room']=dict(parts=[dict(asset=G,nodes=['/./'],**{'not':'Neon|Glass'})],ppm=150)
if __name__=='__main__':
  with sync_playwright() as p:
    b,pg=page(p); pg.wait_for_function('window.ready')
    for k,s in S.items():
        s={'ppm':150,'pitch':.1,**s}
        r=pg.evaluate('s=>shot(s)',s)
        if not r: print('EMPTY',k); continue
        for i,d in enumerate(r.pop('out')): save(d,f'raw/{k}.{i}.png')
        json.dump(r,open(f'raw/{k}.json','w')); print(k,r['w'],r['h'],r['tris'])
