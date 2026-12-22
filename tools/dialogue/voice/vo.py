import os,sys
import numpy as np, soundfile as sf, sherpa_onnx, re, parselmouth, pyloudnorm, os, difflib
from kokoro_onnx import Kokoro
K=None
def kok():
    global K
    if K is None: K=Kokoro('k.onnx','kv.bin')
    return K
def voice(spec,row=None):
    k=kok(); v=sum(w*k.get_voice_style(n) for n,w in spec.items())/sum(spec.values())
    if row is not None: v=np.repeat(v[row:row+1],v.shape[0],0)
    return v.astype(np.float32)
def ksay(text,spec,speed=1.,row=None):
    a,sr=kok().create(text,voice=voice(spec,row),speed=speed,lang='en-us',trim=False); return np.asarray(a,np.float32),sr
_p=None
def pocket():
    global _p
    if _p is None:
        d='sherpa-onnx-pocket-tts-2026-01-26/'
        c=sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(pocket=sherpa_onnx.OfflineTtsPocketModelConfig(lm_flow=d+'lm_flow.onnx',lm_main=d+'lm_main.onnx',encoder=d+'encoder.onnx',decoder=d+'decoder.onnx',text_conditioner=d+'text_conditioner.onnx',vocab_json=d+'vocab.json',token_scores_json=d+'token_scores.json'),num_threads=2)); _p=sherpa_onnx.OfflineTts(c)
    return _p
def psay(text,ref,rsr,temp=.7,steps=4,seed=1):
    g=sherpa_onnx.GenerationConfig(); g.reference_audio=ref; g.reference_sample_rate=rsr; g.num_steps=steps; g.extra={'temperature':str(temp),'seed':str(seed),'max_reference_audio_len':'14'}
    r=pocket().generate(text,g); return np.asarray(r.samples,np.float32),r.sample_rate
_w=None
def asr(a,sr):
    global _w
    if _w is None: d='wh/sherpa-onnx-whisper-base.en/base.en-'; _w=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=d+'encoder.int8.onnx',decoder=d+'decoder.int8.onnx',tokens=d+'tokens.txt',language='en',task='transcribe',num_threads=2,tail_paddings=800)
    s=_w.create_stream(); s.accept_waveform(sr,np.concatenate([np.zeros(sr//5,np.float32),a,np.zeros(sr//2,np.float32)])); _w.decode_stream(s); return s.result.text.strip()
norm=lambda t:re.sub(r"[^a-z' ]",' ',t.lower().replace('’',"'")).split()
def wer(t,h):
    a,b=norm(t),norm(h); return 1-difflib.SequenceMatcher(None,a,b).ratio()
_s=None
def emb(a,sr):
    global _s
    if _s is None: _s=sherpa_onnx.SpeakerEmbeddingExtractor(sherpa_onnx.SpeakerEmbeddingExtractorConfig(model='spk.onnx',num_threads=2))
    s=_s.create_stream(); x=a if len(a)>sr else np.tile(a,3); s.accept_waveform(sr,x); s.input_finished(); e=np.array(_s.compute(s)); return e/np.linalg.norm(e)
def pros(a,sr):
    p=parselmouth.Sound(a.astype(float),sr).to_pitch(0.01,75,520); f=p.selected_array['frequency']; v=f[f>0]
    if len(v)<5: return dict(f0=0,sd=0,rng=0,end=0)
    st=12*np.log2(v/np.median(v)); return dict(f0=float(np.median(v)),sd=float(st.std()),rng=float(np.percentile(st,95)-np.percentile(st,5)),end=float(st[-12:].mean()-st[:12].mean()))
def trim(a,sr,thr=-46):
    n=sr//100; e=np.array([20*np.log10(np.sqrt((a[i:i+n]**2).mean())+1e-9) for i in range(0,len(a)-n,n)]); m=e.max(); ix=np.where(e>m+thr+0)[0]
    return a[max(0,ix[0]*n):min(len(a),(ix[-1]+1)*n)] if len(ix) else a
