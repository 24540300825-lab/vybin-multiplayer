fg('S04A',1.0,'Belfry • chapel',(3.1,3.1,18.8),30,-13,-1.5,smax=2.3)
fg('S05A',.5,'Spruce 07',(1.8,1.8,6.5),7,-5.5,7,smax=2.2)
for i in range(7):
    k=C['S11B'][len(C['S11B'])*i//7]; x,y=k[2][0],k[2][1]; yw=k[3]; put(GL,x+math.cos(yw)*7.5,y-math.sin(yw)*7.5,0,1.5,half=GLH,lamps=GLL,tag='S11B hàng đèn băng',onice=True)
fg('S11B',.5,'SRC • snow fence with evergreen swag',(1.7,.2,1.3),4.6,-1.4,-9,smax=1.4,onice=True)
fg('S13E',.5,DL,DLH,6.5,-7.5,13,lamps=DLL,smax=1.5); fg('S13E',.5,'Gifts • boxes, lids & ribbons',(1.8,1,2.4),7,4.2,8,smax=1.0,smin=.3)
