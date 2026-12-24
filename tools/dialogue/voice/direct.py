"""BẢNG CHỈ ĐẠO DIỄN 159 câu. Mỗi câu: lớp cảm xúc + tách nhịp (|ms| = nghỉ thật giữa hai vế) + chỉnh riêng. Lời đọc = spokenText nguyên văn; dấu '...' thành khoảng nghỉ, không đọc."""
# lớp: tốc độ, dịch cao độ (nửa cung), biên độ lên xuống, dốc cuối câu (nửa cung), âm lượng (dB), pha giọng thì thầm
C={'plain':dict(sp=.95,sh=0,rg=1.0,en=-1.0,g=0,wh=0),'quiet':dict(sp=.87,sh=-.7,rg=.80,en=-1.8,g=-3.0,wh=.22),'dry':dict(sp=.93,sh=-.6,rg=.74,en=-1.6,g=-1,wh=0),'curious':dict(sp=.97,sh=.5,rg=1.12,en=2.4,g=0,wh=0),'muse':dict(sp=.90,sh=-.2,rg=.92,en=.8,g=-1.6,wh=.10),
'bright':dict(sp=1.0,sh=1.0,rg=1.28,en=.6,g=.6,wh=0),'delight':dict(sp=1.03,sh=1.7,rg=1.45,en=.8,g=1.2,wh=0),'tease':dict(sp=.99,sh=.4,rg=1.30,en=-1.2,g=0,wh=0),'warm':dict(sp=.91,sh=-.2,rg=1.0,en=-1.4,g=-1.2,wh=.12),'relief':dict(sp=.89,sh=-.4,rg=1.02,en=-2.6,g=-.8,wh=.10),'wonder':dict(sp=.92,sh=.5,rg=1.18,en=-.8,g=-.8,wh=.10),'give':dict(sp=.93,sh=-.8,rg=.85,en=-2.0,g=-1.5,wh=0)}
D={}
def L(pre,rows):
    for i,r in enumerate(rows,1):
        c,seg=(r if isinstance(r,tuple) else (r,None)); D[f'{pre}.{i:02d}.01']=(c,seg)
L('bin.idle',[('muse',['Wait,',380,'what was I gonna do?']),'give','dry',('quiet',['Mm.',420,'Nice and quiet.']),'muse','dry',('muse',['Hold on.',430,'What was it?']),('plain',['Okay.',260,'Break over?']),'plain',('give',['Oh, wait.',400,'Nah.']),'tease','quiet'])
L('vy.idle',[('curious',['Hmm.',420,'Where should I go?']),'quiet','tease',('curious',['Wait,',200,'what was I about to do?']),'quiet',('give',['Eh,',180,"it'll come to me."]),'warm','curious','muse','warm',('give',['Ugh,',200,"I don't feel like moving."]),('plain',['You know what?',260,"I'm good here."])])
L('bin.walk',['quiet','muse','curious','muse','plain','plain',('curious',['Wait,',220,'how long have I been walking?']),'warm'])
L('vy.walk',['bright',('bright',['Ooh,',160,"let's look over there."]),('curious',['Wait,',180,"there's more over here."]),'warm','quiet','plain','bright',('muse',['Hmm.',440,"Let's try this way."])])
L('bin.rooftop',['wonder',('warm',['Yeah,',180,'this was worth coming up for.']),'wonder',('give',['Yeah.',360,'Not a bad spot.'])])
L('vy.rooftop',['warm','wonder',('quiet',['Hang on.',320,'Just wanna look.']),'muse'])
L('bin.xmas_tree',[('wonder',['Wow,',180,"it's bigger up close."]),'warm','warm',('dry',['Huh.',360,"There's a lot going on in there."])])
L('vy.xmas_tree',[('delight',['Aw,',150,"that tree's so cute!"]),('delight',['Oh,',150,'look at the star!']),'bright','bright'])
L('bin.night',[('warm',["It's late,",220,'but I kinda like being out here.']),'wonder','quiet'])
L('vy.night',[('wonder',['Ooh,',170,"it's got such a vibe at night."]),'warm','quiet'])
L('bin.snow',[('wonder',['Oh,',240,"it's snowing."]),'quiet','tease'])
L('vy.snow',[('delight',['Oh!',230,'Snow!']),'delight','warm'])
L('bin.seat',['relief',('give',['Yeah,',200,'this works.']),('relief',['Ahh.',330,'Finally,',150,'a seat.'])])
L('vy.seat',['quiet','tease','warm'])
L('bin.photo_done',[('bright',['Hey,',170,'that actually turned out nice.']),('plain',['Alright,',170,'got the picture.'])])
L('vy.photo_done',[('delight',['Oh,',150,"that one's cute!"]),'warm'])
L('bin.ride_done',[('relief',['And,',420,'back on the ground.']),'bright'])
L('vy.ride_done',[('curious',['Wait,',180,"it's over already?"]),'warm'])
def U(p,rows):
    for i,r in enumerate(rows,1): D[f'{p}.{i:02d}']=r if isinstance(r,tuple) else (r,None)
U('duo.idle.01',[('curious',['So,',220,'what now?']),('tease',["You're asking me?",300,'I was gonna ask you.']),'give'])
U('duo.idle.02',['curious','muse','tease']); U('duo.idle.03',['quiet',('warm',['Yeah.',320,'I like it, though.'])]); U('duo.idle.04',['warm','plain'])
U('duo.idle.05',[('plain',['Hey,',90,'Vy.']),'curious','dry','tease']); U('duo.idle.06',['quiet',('warm',['Sure.',280,"Nobody's rushing us."])]); U('duo.idle.07',['tease','tease',('give',['No, no,',150,"you're good."])]); U('duo.idle.08',['give',('dry',['Funny.',420,'Neither do I.'])])
U('duo.walk.01',['curious',('bright',['Wherever.',320,"We'll stop if we see something cool."])]); U('duo.walk.02',['curious',('plain',['Yeah, yeah.',220,"I'm right here."])]); U('duo.walk.03',['curious',('plain',['Sure,',170,'if you want.'])]); U('duo.walk.04',['bright',('warm',['Yeah.',280,'No schedule,',150,'nothing.'])]); U('duo.walk.05',['tease','tease']); U('duo.walk.06',['warm',('plain',['Yeah,',130,'I got you.'])])
U('duo.rooftop.01',[('wonder',["It's nice up here,",170,'huh?']),('warm',['Yeah.',380,'Feels so open.'])]); U('duo.rooftop.02',['curious',('plain',['Sometimes.',320,'I like the view.'])]); U('duo.rooftop.03',[('quiet',['Wait,',240,"let's stay here a second."]),('warm',['Sure.',280,'Take your time.'])]); U('duo.rooftop.04',['wonder',('bright',['Yeah!',200,'It looks so different from up here.'])])
U('duo.xmas_tree.01',[('delight',['Hey,',130,'look at the tree!']),('wonder',['I see it.',260,"Jeez, that's huge."])]); U('duo.xmas_tree.02',['curious',('delight',['I love it!',240,'We should take a picture here.'])]); U('duo.xmas_tree.03',['wonder',('warm',['Yeah,',170,"makes a huge difference when they're on."])]); U('duo.xmas_tree.04',['warm',('bright',['Oh, yeah!',220,"That's cute."])])
U('duo.snow.01',[('delight',['Bin,',120,"it's snowing!"]),('tease',['I see.',280,'You really like snow, huh?']),'delight']); U('duo.snow.02',['wonder','warm']); U('duo.night.01',['wonder',('warm',['Yeah,',180,'looks totally different.'])]); U('duo.night.02',[('quiet',['Pretty peaceful at night,',200,'huh?']),('quiet',['Mm.',440,'I like it.'])])
U('duo.seat.01',[('relief',['Ah,',200,'finally,',130,'a seat.']),'tease',('give',['Yeah,',180,'fair point.'])]); U('duo.seat.02',['quiet',('warm',['Yeah,',170,'okay.'])])
U('duo.photo_done.01',['bright',('dry',['Sure.',330,"It's not bad."]),('tease',['Not bad?',260,"That's all?"])]); U('duo.photo_done.02',[('plain',['Well,',220,'we got our picture.']),('bright',['Yep,',160,'one for the collection.'])])
U('duo.ride_done.01',[('curious',['Wait,',160,"we're back already?"]),('plain',['Yep.',300,'Wanna go again?']),'tease']); U('duo.ride_done.02',[('bright',['Man,',160,'that was fun.']),('warm',['Yeah.',300,'I loved the part with the tree.'])])
U('duo.finale_good.01',['delight',('bright',['Hey,',170,'we actually timed that right.'])]); U('duo.finale_partial.01',[('warm',['Our timing was a little off,',220,'but we made it.']),('warm',['Yeah.',300,'Still had fun.'])])
