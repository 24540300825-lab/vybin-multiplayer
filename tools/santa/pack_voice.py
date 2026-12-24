# Đóng gói giọng Secret Santa (Vy = V1, Bin = B2): python3 tools/santa/pack_voice.py <thư mục có santa/<id>.wav>  → assets/santa/vo/<id>.opus|.m4a + thời lượng thật trong vo.json
import sys,os,json,subprocess,wave
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); W=sys.argv[1]; O=R+'/assets/santa/vo'; J=json.load(open(O+'/vo.json')); miss=[]
for k,u in J['lines'].items():
    w=f'{W}/santa/{k}.wav'
    if not os.path.exists(w): miss.append(k); continue
    for e,c in(('opus',['-c:a','libopus','-b:a','56k']),('m4a',['-c:a','aac','-b:a','96k'])): subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,*c,'-ac','1',f'{O}/{k}.{e}'],check=True)
    f=wave.open(w); u['ms']=round(f.getnframes()/f.getframerate()*1000)
J['status']='đã chốt nhận dạng giọng 24.12.2026'; J['cast']='Vy = V1, Bin = B2 (ZipVoice-distill, Apache-2.0, giọng tổng hợp)'; json.dump(J,open(O+'/vo.json','w'),ensure_ascii=False,indent=0); print(len(J['lines']),'câu; thiếu',miss)
