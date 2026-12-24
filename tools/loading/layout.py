# Toạ độ MÉT trong từng phòng: [mảnh, x, cao so với sàn, tỉ lệ, lật]. Trong nhà: x = đúng toạ độ map (lò sưởi 5,7 nằm giữa 2 cửa sổ 3,3 và 8,1).
from scenes import P
L={
'garden':dict(name='Vườn Giáng sinh',map='exterior',kind='out',w=13.8,H=0,snow=14,post='stone',obj=['fgFir',-.95,.66],planes=[
 dict(k='sky',loop=230,it=[['spruceS',x,0,s,f] for x,s,f in [(-60,13,0),(-47,9,1),(-33,15,0),(-20,10,1),(-6,14,0),(8,9.5,1),(22,16,0),(37,11,1),(52,14,0),(66,10,1),(80,15,0),(96,12,1),(112,14,0),(128,10,1),(144,15,0),(158,11,1)]]),
 dict(k='far',loop=130,veil=.10,it=[['spruceF',-24,0,7.4,0],['spruceF',-16,0,5.2,1],['house',5,0,1,0],['spruceF',-11.2,0,4.2,0],['spruceF',30,0,6.8,1],['spruceF',36.5,0,4.9,0],['spruceF',46,0,7.6,0],['spruceF',60,0,5.6,1]]),
 dict(k='back',loop=16.4,veil=.22,it=[['fence',5,0,1,0]]),
 dict(k='mid',loop=27,veil=.20,it=[['post',-3.9,0,1,0],['spruceM',-1.6,0,2.2,0],['snowman',1.2,0,1,0],['fir',4.7,0,1,0],['bench',7.6,0,1,0],['post',9.7,0,1,1],['deer',12.1,0,1,1],['sleigh',15.0,0,1,1],['spruceM',18.4,0,2.3,1],['snowman',20.8,0,1,1]]),
 dict(k='near',loop=24,veil=.10,it=[['lamp',-1.6,0,1,0],['gifts',2.6,0,1,0],['gate',6.3,0,1,0],['urn',9.6,0,1,0],['cane',11.6,0,1,0],['gifts',14.2,0,1,1],['lamp',17,0,1,1]])],
 front=[['fgSpruce',2.4,0,.62,0],['fgSpruce',8.3,0,.7,1]]),
'game':dict(name='Phòng Game',map='game',kind='in',w=10.4,H=5.6,floor='tile',post='wood',obj=['fgArcade',-.62],planes=[
 dict(k='back',it=[['wall',0,0,1,0],['board',5.25,3.22,1,0],['garl',2.75,3.17,1,0],['garl',7.75,3.17,1,0]]+[['bball',1.05,0,1,0],['pong',3.6,0,1,0],['pong',4.85,0,1,0],['pong',6.1,0,1,0],['dance',8.25,0,1,0]]),
 dict(k='mid',veil=.42,it=[['quiz',1.7,0,1,0],['hockey',4.75,0,1,0],['foos',7.5,0,1,0],['pouf',9.35,0,1,0]])],
 front=[['fgPlant',2.9,0,.8,0],['fgPlant',7.1,0,.85,1]]),
'xmasin':dict(name='Nhà Giáng sinh',map='xmasin',kind='in',w=11.4,H=3.3,floor='wood',post='stone',obj=['fgDresser',-1.0],planes=[
 dict(k='back',it=[['wall',0,0,1,0],['decor',0,0,1,0],['furn',0,0,1,0]]),
 dict(k='mid',veil=.36,it=[['hang',0,0,1,0],['bench',2.6,0,1,0],['table',5.7,0,1,0],['arm',8.7,0,1,0],['wrap',10.6,0,1,0]])],
 front=[['fgGifts',3.4,0,.8,0],['fgGifts',7.6,0,.72,1]]),
}
ORDER=['garden','game','xmasin']
