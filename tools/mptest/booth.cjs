// Test photobooth ĐÔI: 2 trang (Bin, Vy) cùng phòng trên backend giả lập — mời, vào cùng, đồng bộ phông / màu / dáng / biểu cảm / zoom, chụp chung, chọn ảnh, rời cùng, mất kết nối.
// BASE=http://localhost:8124 node tools/mptest/booth.cjs "mocklat=80&mockjit=60"
const {chromium}=require('playwright');const BASE=process.env.BASE||'http://localhost:8124',NETQ=process.argv[2]||'';
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME,args:['--no-proxy-server','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const ctx=await b.newContext({viewport:{width:640,height:360}});if(process.env.THREE_DIR)await ctx.route(/^https:/,async r=>{const m=r.request().url().match(/three@0\.160\.0\/([^?]*)/);if(m)return r.fulfill({contentType:'application/javascript',headers:{'access-control-allow-origin':'*'},body:require('fs').readFileSync(process.env.THREE_DIR+'/'+m[1])});return r.abort()});
const room='pb'+Date.now().toString(36),t0=Date.now(),L=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',...a);let bad=0;const T=(n,ok,x='')=>{if(!ok)bad++;L(ok?'PASS':'FAIL',n,x)};
// chỉ nạp phần photobooth (không nạp cả game → nhẹ, chạy được trên máy 8 GB); kênh = BroadcastChannel có trễ + rung + rớt gói thường
const Q=new URLSearchParams(NETQ),HTML='<!DOCTYPE html><html><head><base href="/"><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}</script></head><body></body></html>';
await ctx.route('**/pbtest*',r=>r.fulfill({contentType:'text/html',body:HTML}));
const open=async as=>{const p=await ctx.newPage();p.on('pageerror',e=>{bad++;L('LỖI',as,e.message.slice(0,200))});p.on('console',m=>m.type()==='error'&&!/ERR_FAILED|404|Failed to load/.test(m.text())&&L('console',as,m.text().slice(0,200)));await p.goto(`${BASE}/pbtest`);
  await p.evaluate(async([as,room,lat,jit,loss])=>{const F=(await import('/src/features/photobooth.js')).default,bc=new BroadcastChannel(room),on={},S={mode:'photobooth'};let last=0,pf=null;const o=as==='bin'?'vy':'bin';
    bc.onmessage=e=>{const m=e.data;if(m.s===as)return;if(m.t==='hello'||m.t==='hi'){if(m.t==='hello')bc.postMessage({s:as,t:'hi'});pf&&pf({present:true});return}if(m.t!=='ra'&&m.t!=='r'&&Math.random()<loss)return;const t=Math.max(last,performance.now()+lat+Math.random()*jit);last=t;setTimeout(()=>(on[m.t]||[]).forEach(f=>f(m.d)),t-performance.now())};
    F.init({slot:as,other:o,on:(k,f)=>(on[k]||=[]).push(f),send:(t,d)=>bc.postMessage({s:as,t,d:JSON.parse(JSON.stringify(d))}),onPeer:f=>{pf=f},onVis(){},store:{get:(k,d)=>k in S?S[k]:d,set:(k,v)=>{S[k]=v}}});bc.postMessage({s:as,t:'hello'})},[as,room,+(Q.get('mocklat')||0),+(Q.get('mockjit')||0),+(Q.get('mockloss')||0)]);return p};
const A=await open('bin'),B=await open('vy'),a=A.mainFrame(),c=B.mainFrame();
const until=async(f,fn,s,arg)=>{for(let i=0;i<s*4;i++){try{if(await f.evaluate(fn,arg))return true}catch(e){}await A.waitForTimeout(250)}return false};
const click=(f,sel)=>f.evaluate(s=>{const e=document.querySelector(s);if(!e)return false;e.click();return true},sel);
for(const f of[a,c])await f.evaluate(()=>{window.__pbTimeScale=5;window.__pbNoPulse=1});
await a.evaluate(()=>__vyPhotobooth.open());await until(a,()=>!!document.querySelector('#pbUI .go'),20);await click(a,'#pbUI [data-g=who] [data-v=couple]');await click(a,'#pbUI [data-g=mode] [data-v=photobooth]');L('nút:',await a.evaluate(()=>document.querySelector('#pbUI .go').textContent));await click(a,'#pbUI .go');
T('Vy nhận lời mời',await until(c,()=>!!document.querySelector('#pbUI .inv .yes'),15));await click(c,'#pbUI .inv .yes');
const rdy=()=>!!document.querySelector('#pbUI .dock');const ra=await until(a,rdy,240),rb=await until(c,rdy,60);T('cả hai vào studio',ra&&rb);
await click(a,'#pbUI .bdbtn');await click(a,'#pbUI [data-c=midnight]');T('đổi phông → máy kia đổi theo',await until(c,()=>__pbStudio.curtainId==='midnight',30));
await a.evaluate(()=>{const q=document.querySelector('.bdpop [name=sh]');q.value='#ff2040';q.dispatchEvent(new Event('input'))});T('màu bóng đồng bộ',await until(c,()=>__pbStudio.backdrop.tint.midnight&&__pbStudio.backdrop.tint.midnight.sh==='#ff2040',15));
await click(a,'.bdpop .rst');T('về mặc định đồng bộ',await until(c,()=>!__pbStudio.backdrop.tint.midnight,15));
const tap=(f,n)=>f.evaluate(n=>document.querySelector(`#pbUI .pose[data-n="${n}"]`).onpointerdown({button:0}),n);
await tap(a,3);await A.waitForTimeout(400);await tap(c,3);const cur=()=>{const e=document.querySelector('#pbUI .pose.cur');return e&&e.dataset.n==='3'};T('cùng chạm dáng 3',await until(a,cur,10)&&await until(c,cur,10));
await click(c,'#pbUI .emo [data-e]:nth-child(4)');const em=await c.evaluate(()=>__pbStudio.emote('vy'));T('biểu cảm Vy hiện bên Bin',await until(a,x=>__pbStudio.emote('vy')===x,10,em),em);
await a.evaluate(()=>{const z=document.querySelector('#pbUI .zoom input');z.value=800;z.oninput()});const zz=await a.evaluate(()=>__pbStudio.zoom);T('zoom đồng bộ',await until(c,z=>Math.abs(__pbStudio.zoom-z)<.02,10,zz),zz.toFixed(2));
await click(c,'#pbUI .shoot');const pk=()=>!!document.querySelector('#pbUI .pick');const pa=await until(a,pk,200),pb=await until(c,pk,60);T('Vy bấm chụp → cả hai chụp đủ và tới màn chọn ảnh',pa&&pb,await a.evaluate(()=>document.querySelectorAll('#pbUI .thumbs button').length)+'/'+await c.evaluate(()=>document.querySelectorAll('#pbUI .thumbs button').length));
await a.evaluate(()=>[...document.querySelectorAll('#pbUI [data-f]')].slice(-1)[0].click());const fl=()=>[...document.querySelectorAll('#pbUI [data-f]')].slice(-1)[0].classList.contains('on');T('bộ lọc đồng bộ',await until(c,fl,10));
await click(c,'#pbUI .again');T('chụp tiếp cả hai',await until(a,rdy,20)&&await until(c,rdy,20));
await click(a,'#pbUI .exit');T('hỏi rời cùng',await until(c,()=>!!document.querySelector('#pbUI .ask .yes'),12));await click(c,'#pbUI .ask .yes');const out=()=>!document.querySelector('#pbUI')&&!window.__vyHold;T('cả hai về game',await until(a,out,12)&&await until(c,out,12));
// vào lại rồi Vy rớt mạng
await A.waitForTimeout(2000);await a.evaluate(()=>__vyPhotobooth.open());await until(a,()=>!!document.querySelector('#pbUI .go'),20);await click(a,'#pbUI [data-g=who] [data-v=couple]');await click(a,'#pbUI .go');T('mời lần 2',await until(c,()=>!!document.querySelector('#pbUI .inv .yes'),15));await click(c,'#pbUI .inv .yes');T('vào lại studio lần 2',await until(a,rdy,120)&&await until(c,rdy,60));
await B.close();T('báo mất kết nối',await until(a,()=>!!document.querySelector('#pbUI .with.lost'),20));await click(a,'#pbUI .exit');T('người còn lại rời được ngay',await until(a,out,12));
L(bad?'CÓ '+bad+' LỖI':'TẤT CẢ ĐẠT');await b.close();process.exit(bad?1:0)})().catch(e=>{console.log('ERR',e.stack);process.exit(2)});
