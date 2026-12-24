# Đóng gói giọng thoại: wav đã duyệt → opus 56k + m4a (AAC 96k) + manifest thời lượng thật.   python3 tools/dialogue/pack_voice.py <thư mục wav + rep.json>
import json,sys,os,subprocess,hashlib,wave
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); W=sys.argv[1]; B=json.load(open(R+'/src/dialogue/bank.en-vo.json')); rep=json.load(open(W+'/rep.json')); out=R+'/assets/dialogue/en'
C={}; miss=[]
for e in B['entries']:
    for u in e['turns']:
        k,s=u['audioKey'],u['speaker']; w=f'{W}/wav/{k}.wav'
        if not os.path.exists(w): miss.append(k); continue
        os.makedirs(f'{out}/{s}',exist_ok=True); o=f'{out}/{s}/{k}'
        subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-c:a','libopus','-b:a','56k','-ac','1',o+'.opus'],check=True); subprocess.run(['ffmpeg','-y','-loglevel','error','-i',w,'-c:a','aac','-b:a','96k','-ac','1',o+'.m4a'],check=True)
        f=wave.open(w); d=round(f.getnframes()/f.getframerate()*1000); r=rep.get(u['lineId'],{})
        C[u['lineId']]={'speaker':s,'url':{'opus':f'assets/dialogue/en/{s}/{k}.opus','m4a':f'assets/dialogue/en/{s}/{k}.m4a'},'durationMs':d,'cls':r.get('cls','plain'),'sha':hashlib.sha256(open(o+'.opus','rb').read()).hexdigest()[:16]}
json.dump({'version':B['version'],'locale':'en-US','status':'đã chốt nhận dạng giọng 24.12.2026','cast':{'bin':'B2 (ZipVoice-distill, Apache-2.0, giọng tổng hợp)','vy':'V1 (ZipVoice-distill, Apache-2.0, giọng tổng hợp)'},'count':len(C),'missing':miss,'clips':C},open(out+'/manifest.json','w'),ensure_ascii=False,indent=0)
print(len(C),'clip; thiếu',len(miss),miss[:5])
