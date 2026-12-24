"""Đối chiếu 42 shot audit trong bible với cảnh thật của game (theo thời gian phim). python3 board.py → docs/noel/r3/SHOT_MAP.md"""
import csv
A="""01|0|2|HOME / establish|04 09 10
02|2|5|HOME / run|05 06 08
03|5|8|HOME / boarding|05 06 13 14
04|8|12|HOME / partners + reins|04 05 07 09 17
05|12|15|HOME / takeoff mechanics|04 06 09 14
06|15|21|HOME / forest and skyline|03 01 08 10 15
07|21|27|CITY / establish|01 02 03 09 10 15
08|27|31|CITY / vehicle enters|01 02 04 08 10
09|31|38|CITY / awe and gaze|05 07 08 09 17
10|38|42|CITY / rooftop reveal|01 02 08 10
11|42|47|CITY / tender exchange|04 07 09 14 17
12|47|50|WIND / notice|07 08 11 14
13|50|55|QTE 1 / wind brace|05 06 11 12 14
14|55|58|WIND / recover and glide|04 07 08 11 17
15|58|63|RIVER / aerial corridor|01 02 03 08 15
16|63|66|RIVER / bridge & garland|01 02 09 10
17|66|73|AVENUE / low flight|01 02 04 08 15
18|73|79|QTE 2 / direction|06 08 11 12
19|79|85|GIFT / prepare|02 05 06 07 13
20|85|90|QTE 3 / gift action|05 06 11 12 13
21|90|94|GIFT / reaction|05 07 09 17
22|94|98|CITY / moderate wide|01 02 10 15
23|98|103|PARK / empty neighborhood|01 03 13
24|103|108|DARK DISTRICT / establish|01 08 09 13
25|108|113|DARK DISTRICT / shared intent|05 07 08 13 17
26|113|119|QTE 4 / ignite|09 11 12 13
27|119|124|LIGHT WAVE / aftermath|07 09 10 11 13
28|124|130|CITY / route towards festival|01 03 08 10
29|130|135|CITY / moon silhouette|04 08 09 10
30|135|141|FESTIVAL / first glimpse|01 07 08 10
31|141|147|FESTIVAL / unlit tree|01 02 09 13
32|147|151|FESTIVAL / whole star prep|05 06 07 13
33|151|155|QTE 5 / throw star|06 08 11 12 13
34|155|159|STAR / attach and finish|09 11 13 14
35|159|165|FESTIVAL / hero reveal|01 02 09 10 11
36|165|169|FESTIVAL / emotional payoff|05 07 09 17
37|169|173|FESTIVAL / aerial plaza|01 03 10 12 14
38|173|177|FESTIVAL / OTS tree|08 09 10 11
39|177|187|FESTIVAL / departure|03 04 08 09 14
40|187|192|RETURN / map transition|03 10 14 15
41|192|195|HOME / landing|04 06 08 11
42|195|198.7|HOME / dismount and return|05 06 07 14 16"""
S=list(csv.DictReader(open('docs/noel/r3/shots_baseline.csv')))
o=['# Đối chiếu 42 shot audit ↔ cảnh trong game (baseline `b1310be`)','','Giây tính trên trục phim. Cảnh thuộc nhóm nào nếu chồng ≥ 40 % thời lượng của cảnh hoặc của nhóm.','','| Audit | Giây | Nội dung | Cảnh game | Department |','|---|---|---|---|---|']
for l in A.split('\n'):
    n,a,b,t,d=l.split('|');a,b=float(a),float(b);I=[]
    for s in S:
        x,y=float(s['t0']),float(s['t1']);ov=min(b,y)-max(a,x)
        if ov>0 and (ov/(y-x)>=.4 or ov/(b-a)>=.4): I.append(s['shot'])
    o.append(f'| {n} | {a:g}–{b:g} | {t} | {", ".join(I)} | {d} |')
open('docs/noel/r3/SHOT_MAP.md','w').write('\n'.join(o)+'\n'); print('\n'.join(o[6:]))
