import {$} from './shared.js';
import {houseLevel} from './house.js';
import {MAP_LIST, mapReplacedBy} from './maps.js';
import {activeSeason} from './season/calendar.js';
import {SFX} from './sfx.js';
import {Lofi as Lofi0} from './lofi.js';
import {createYTMusic} from './music-yt.js';
import {mountYtUi} from './ui/music-ui.js';
import {ic, paintIcons} from './ui/icons.js';
import {Notify} from './ui/notify.js';
import {mountShortcuts} from './ui/shortcuts.js';
import {mountKeyHints} from './ui/keyhints.js';
import {Fx} from './ui/fx.js';
import {mountSettings} from './ui/vl-settings.js';
import {mountMotion} from './ui/vl-motion.js';
import {mountOrbit} from './ui/orbit.js';
import {mountHudFx} from './ui/hud-fx.js';
// ===== HUD / UI mới (kiểu game) =====
(function buildHUD(){
  const $=id=>document.getElementById(id),V=()=>window.VY;
  const toast=m=>window.__vlOverlay.toast(m,1800);
  // icon thời tiết (SVG, tên trong ui/icons.js) — dùng cho đồng hồ; emoji chỉ còn dùng ở chip chọn thời tiết trong Cài đặt
  const WI={clear:'☀️',cloudy:'🌤️',overcast:'☁️',drizzle:'🌦️','light rain':'🌦️',rain:'🌧️','heavy rain':'🌧️',storm:'⛈️',snow:'🌨️',blizzard:'❄️',fog:'🌫️',windy:'🍃'};
  const WSVG={clear:'w_clear',cloudy:'w_cloudy',overcast:'w_overcast',drizzle:'w_drizzle','light rain':'w_drizzle',rain:'w_rain','heavy rain':'w_heavy',storm:'w_storm',snow:'w_snow',blizzard:'w_blizzard',fog:'w_fog',windy:'w_wind'};
  paintIcons(document);
  mountSettings();
  const WV={clear:'Trời quang',cloudy:'Ít mây',overcast:'Nhiều mây',drizzle:'Mưa phùn','light rain':'Mưa nhẹ',rain:'Mưa','heavy rain':'Mưa lớn',storm:'Giông bão',snow:'Tuyết',blizzard:'Bão tuyết',fog:'Sương mù',windy:'Gió lớn'};
  const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},load=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}};
  // --- settings DOM: chuyển panel cũ vào "Nâng cao" + điều khiển cũ vào "Điều khiển"
  const tp=$('tp');$('sAdv').appendChild(tp);
  const ctl=$('sCtl');['sW','sR','sWA','sRA','cCol'].forEach(id=>{const e=$(id);if(e&&e.parentElement&&e.parentElement.tagName==='LABEL')ctl.appendChild(e.parentElement)});
  $('iSet').onclick=()=>$('hSet').classList.add('on');$('sX').onclick=()=>$('hSet').classList.remove('on');$('hSet').onclick=e=>{if(e.target.id==='hSet')$('hSet').classList.remove('on')};

  $('sWho').textContent=(window.LOCAL_SLOT==='bin')?'Bin':'Vy';
  // bản tài khoản: nút này = Đăng xuất (để đăng nhập Gmail khác). Chơi một mình (?solo): đổi nhân vật như cũ.
  {const acc=()=>{const s=window.VYNET&&window.VYNET.sess;return s&&s.account?s:null};
   if(!window.CONFIG_SOLO&&!/[?&]solo/.test(location.search)&&!/[?&]mock=/.test(location.search)&&!window.__VL_RV)$('sChg').textContent='Đăng xuất';
   $('sChg').onclick=async()=>{if(window.__VL_REVIEW){window.__VL_REVIEW.switchChar();return}const s=acc();
    if(s){if(!confirm('Đăng xuất khỏi tài khoản này? Tiến trình vẫn được lưu — đăng nhập lại là vào đúng nhân vật.'))return;await s.signOut();(window.top||window).location.reload();return}
    if(!confirm('Đổi nhân vật? Trang sẽ tải lại và hiện màn chọn Bin / Vy.'))return;try{localStorage.removeItem('vyChar')}catch(e){}const W=window.top||window,u=new URL(W.location.href);u.searchParams.delete('as');u.searchParams.delete('g');W.location.href=u.toString()}}
  {const MAPID=window.MAPID,MI={living:['home','Phòng khách','Phòng khách 2 tầng, cửa sang phòng Vy & Bin'],vy:['home','Phòng Vy','Studio của Vy (gác lửng)'],bin:['home','Phòng Bin','Studio của Bin (gác lửng)'],exterior:['building','Vườn ngoài nhà','Sân vườn quanh nhà, cổng & hàng rào'],
     game:['home','Phòng Game','Tầng 2 · arcade, bi lắc, cờ, sofa xem TV'],workshop:['home','Xưởng thủ công','Tầng 2 · chế tạo, vẽ tranh + hiên ăn ngoài trời'],memory:['home','Phòng kỷ niệm','Tầng 2 · tường ảnh, hộp thư, quỹ chung'],greenhouse:['home','Vườn kính','Sân thượng · trồng cây + góc nghe nhạc'],
     karaoke:['home','Karaoke & phòng nhạc','Nhà vườn · sân khấu, màn hình, đàn'],spa:['home','Spa / onsen','Nhà vườn · bồn onsen, massage'],library:['home','Thư viện','Tháp · kệ sách, góc đọc, sân ngắm sao'],cinema:['home','Rạp phim','Tầng hầm · màn chiếu lớn, bắp nước'],master:['home','Phòng ngủ master','Tháp · giường đôi, ban công, bồn tắm'],pets:['home','Phòng thú cưng','Nhà vườn · ổ nằm, bát ăn, sân chơi'],cafe:['home','Café bên hồ','Nhà vườn · quầy, tủ bánh, hiên trên hồ'],bowling:['home','Hầm bowling & bể cá','Tầng hầm · 2 làn bowling, bể cá'],
     xmasin:['home','Nhà Giáng sinh','Sân thượng · lò sưởi, cây thông, bàn gói quà'],xmasdeck:['building','Sân thượng Giáng sinh','Ban công · góc photobooth, bãi tuần lộc']};
   {const L=document.createElement('div');L.id='lmLoc';L.className='lm-scrim';L.innerHTML='<i class="ic">'+ic('mappin')+'</i><b></b>';L.querySelector('b').textContent=(MI[MAPID]||[])[1]||'';const c=$('hClock');if(c){const d=document.createElement('i');d.className='sep';L.appendChild(d);L.appendChild(c)}$('hProf').after(L);$('hProf').classList.add('lm-scrim')}   // LUMINA: vị trí + giờ + thời tiết gom vào cụm trạng thái trái trên
   const HL=houseLevel(),NEED={game:2,workshop:2,memory:2,greenhouse:2,karaoke:3,spa:3,library:3,cinema:3,master:4,pets:4,cafe:4,bowling:4,xmasin:2,xmasdeck:2};
   // mùa lễ: map theo mùa chỉ hiện khi mùa bật (và đúng cấp nhà); map bị thay (Vườn kính → Nhà Giáng sinh) ẩn khỏi danh sách
   const vis=k=>{const M=MAP_LIST[k];if(!M)return true;if(M.season&&activeSeason()!==M.season)return false;if(M.maxHouse&&HL>M.maxHouse)return false;return !mapReplacedBy(k)};
   const FLOOR=[['Tầng trệt',['living','vy','bin']],['Tầng 2',['game','workshop','memory']],['Sân thượng',['greenhouse','xmasin','xmasdeck']],['Tháp',['library','master']],['Tầng hầm',['cinema','bowling']],['Ngoài trời',['exterior','karaoke','spa','pets','cafe']]];
   const row=k=>{const lk=(NEED[k]||1)>HL,cur=k===MAPID,ds=MI[k][2].replace(/^(Tầng 2|Sân thượng|Tháp|Tầng hầm) · /,'');return `<button type="button" class="mapc${cur?' cur':''}${lk?' lock':''}" data-m="${k}"${lk?' aria-disabled="true"':''}${cur?' aria-current="true"':''}><img src="assets/ui/maps/${k}.v1.webp" alt="" width="64" height="36" loading="lazy" decoding="async"><div><b>${MI[k][1]}</b><small>${ds.charAt(0).toUpperCase()+ds.slice(1)}</small></div>${cur?'<em class="here">'+ic('mappin')+'Đang ở đây</em>':lk?'<span class="lk">'+ic('lock')+'Cần nhà L'+NEED[k]+'</span>':''}</button>`};
   $('mpList').innerHTML=FLOOR.map(([f,ks])=>{const v=ks.filter(k=>MI[k]&&vis(k));return v.length?`<h4>${f}</h4>`+v.map(row).join(''):''}).join('');
   $('iMap').onclick=()=>$('hMap').classList.add('on');$('mX').onclick=()=>$('hMap').classList.remove('on');$('hMap').onclick=e=>{if(e.target.id==='hMap')$('hMap').classList.remove('on')};
   $('mpList').onclick=e=>{const c=e.target.closest('.mapc');if(!c||c.classList.contains('cur'))return;const m=c.dataset.m;$('hMap').classList.remove('on');window.__switchMap&&window.__switchMap(m)}
   $('mpList').onmouseover=e=>{const c=e.target.closest('.mapc');if(c&&window.__prefetchMap)window.__prefetchMap(c.dataset.m)}}
  addEventListener('keydown',e=>{if(e.code==='Escape'){$('hMap').classList.remove('on')}if(e.code==='Escape')$('hSet').classList.remove('on')});
  // --- preset đồ họa
  const GFX={'Tiết kiệm':{quality:'low',post:false,rays:0,motes:0,bloom:0,garden:true,ao:0},'Cân bằng':{quality:'medium',post:true,rays:0.6,motes:0.5,bloom:0.15,ao:0.6},'Đẹp':{quality:'high',post:true,rays:1,motes:1,bloom:0.22,ao:0.75},'Điện ảnh':{quality:'ultra',post:true,rays:1.7,motes:1.6,bloom:0.4,vig:0.3,ao:0.85},'Tự động':{quality:'auto',post:true,rays:1,motes:1,bloom:0.22,ao:0.7}};
  const gfxCur=load('vyGfx','Tự động');
  function chips(el,items,cur,fn){el.innerHTML='';items.forEach(([k,l])=>{const c=document.createElement('button');c.type='button';c.className='chip'+(k===cur?' on':'');c.textContent=l;c.onclick=()=>{[...el.children].forEach(x=>x.classList.remove('on'));c.classList.add('on');fn(k)};el.appendChild(c)})}
  function syncOld(){try{window.__tpSync&&window.__tpSync()}catch(e){}}
  const AOV=[['0','Tắt'],['0.4','Nhẹ'],['0.7','Vừa'],['1','Mạnh']];
  function aoChips(){const cur=AOV.reduce((b,x)=>Math.abs(+x[0]-(window.TPX.ao==null?0.7:window.TPX.ao))<Math.abs(+b[0]-(window.TPX.ao==null?0.7:window.TPX.ao))?x:b,AOV[0])[0];chips($('sAO'),AOV,cur,k=>{window.TPX.ao=+k;syncOld();window.__applyToon()})}
  function setGfx(n){Object.assign(window.TPX,GFX[n]);save('vyGfx',n);syncOld();window.__applyToon();aoChips()}
  chips($('sGfx'),Object.keys(GFX).map(k=>[k,k]),gfxCur,setGfx);aoChips();
  {const FXH={lite:'Nhẹ: mọi thứ đổi tức thì, tắt làm mờ nền kính và animation — hợp máy yếu / muốn phản hồi nhanh nhất.',high:'Đồ họa cao (Smart Animate): chữ, biểu tượng, avatar, thẻ và panel chuyển trạng thái có chuyển động mượt (chỉ dùng hiệu ứng nhẹ cho GPU).'};
   const showFx=()=>{$('sFxH').textContent=FXH[Fx.mode]};
   chips($('sFx'),[['lite','Nhẹ (tức thì)'],['high','Đồ họa cao (Smart Animate)']],Fx.mode,k=>{Fx.set(k);showFx()});showFx()}
  if(gfxCur!==load('vyGfxApplied',null)){}
  setGfx(gfxCur);
  chips($('sWea'),Object.keys(WI).map(k=>[k,WV[k]]),window.TPX.weather,k=>{window.TPX.weather=k;syncOld();window.__applyToon();window.__envChanged&&window.__envChanged()});
  chips($('sLook'),Object.keys(window.TOON_PRESETS).map(k=>[k,k]),null,k=>{const keep={quality:window.TPX.quality,post:window.TPX.post};Object.assign(window.TPX,window.TOON_DEF,window.TOON_PRESETS[k],keep);syncOld();window.__applyToon();$('sWea').querySelectorAll('.chip').forEach(c=>c.classList.toggle('on',c.textContent.slice(2).trim()===WV[window.TPX.weather]))});
  const sT=$('sTime');sT.value=window.TPX.time;$('sTimeV').textContent=fmt(window.TPX.time);
  function fmt(h){h=((h%24)+24)%24;const H=Math.floor(h),M=Math.floor((h-H)*60);return String(H).padStart(2,'0')+':'+String(M).padStart(2,'0')}
  sT.oninput=()=>{window.TPX.time=+sT.value;window.__syncTime&&window.__syncTime();window.__applyToon(false);window.__envChanged&&window.__envChanged()};
  $('sAuto').checked=!!window.TPX.auto;$('sAuto').onchange=e=>{window.TPX.auto=e.target.checked;syncOld();window.__applyToon();window.__envChanged&&window.__envChanged()};
  // --- đồng hồ
  const days=['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'];
  // Giờ thật theo múi giờ chọn (mặc định Hà Nội). Thời tiết vẫn đổi tự do. Tắt "Giờ thật" => quay về giờ chỉnh tay như cũ.
  const TZS=[['Asia/Ho_Chi_Minh','Hà Nội / TP.HCM (UTC+7)'],['Asia/Bangkok','Bangkok (UTC+7)'],['Asia/Singapore','Singapore (UTC+8)'],['Asia/Tokyo','Tokyo (UTC+9)'],['Asia/Seoul','Seoul (UTC+9)'],['Australia/Sydney','Sydney'],['Asia/Kolkata','Ấn Độ (UTC+5:30)'],['Europe/Moscow','Moscow (UTC+3)'],['Europe/Paris','Paris / Berlin'],['Europe/London','London'],['UTC','UTC'],['America/New_York','New York'],['America/Chicago','Chicago'],['America/Los_Angeles','Los Angeles']];
  let tz=load('vyTz','Asia/Ho_Chi_Minh');if(!TZS.some(x=>x[0]===tz))tz='Asia/Ho_Chi_Minh';
  let real=load('vyReal',true)!==false;window.__realTime=real;
  const sTz=$('sTz');sTz.innerHTML=TZS.map(([k,l])=>`<option value="${k}"${k===tz?' selected':''}>${l}</option>`).join('');
  const dtf=z=>{try{return new Intl.DateTimeFormat('en-GB',{timeZone:z,hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23',weekday:'short',day:'numeric',month:'numeric',year:'numeric'})}catch(e){return null}};
  let F=dtf(tz);
  function nowIn(){const o={};const d=new Date();if(F)F.formatToParts(d).forEach(p=>o[p.type]=p.value);else{o.hour=d.getHours();o.minute=d.getMinutes();o.second=d.getSeconds();o.weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d.getDay()];o.day=d.getDate();o.month=d.getMonth()+1;o.year=d.getFullYear()}
    return {h:(+o.hour%24)+(+o.minute)/60+(+o.second)/3600,wd:{Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[o.weekday]||0,day:o.day,mon:o.month,yr:o.year}}
  function setReal(v){real=!!v;window.__realTime=real;save('vyReal',real);if(real){window.TPX.auto=false;syncOld();window.__applyToon&&window.__applyToon(false)}sT.disabled=real;$('sAuto').disabled=real;$('sReal').checked=real;clk()}
  $('sReal').onchange=e=>setReal(e.target.checked);
  sTz.onchange=e=>{tz=e.target.value;save('vyTz',tz);F=dtf(tz);clk()};
  function clk(){const T=window.TPX,N=nowIn();if(real&&T.auto)T.auto=false;if(real&&Math.abs(T.time-N.h)>1e-4){T.time=N.h;window.__syncTime&&window.__syncTime()}
    const shown=real?N.h:T.time;$('cT').textContent=fmt(shown);$('cDw').textContent=days[N.wd];$('cDd').textContent=String(N.day).padStart(2,'0')+'/'+String(N.mon).padStart(2,'0')+'/'+N.yr;$('cWt').textContent=WV[T.weather]||'';
    const night=T.time<5.5||T.time>19.3;const wk=T.weather==='clear'?(night?'w_night':'w_clear'):(WSVG[T.weather]||'w_clear');if($('cW').dataset.w!==wk){$('cW').dataset.w=wk;$('cW').innerHTML=ic(wk)}
    if(document.activeElement!==sT){sT.value=T.time;$('sTimeV').textContent=fmt(T.time)}if(!real)$('sAuto').checked=!!T.auto}
  setInterval(clk,1000);setReal(real);
  // --- hồ sơ: bấm đổi nhân vật
  const LS=()=>window.LOCAL_SLOT||'vy';
  function prof(){const bin=LS()==='bin';$('pNm').textContent=bin?'Bin':'Vy';$('pAv').src=bin?'assets/ui/avatars/bin.v1.png':'assets/ui/avatars/vy.v1.png';$('pLv').textContent=''}
  prof();
  // --- thu gọn / mở rộng (nhớ lại; màn nhỏ mặc định thu gọn)
  const compact=()=>matchMedia('(max-width:1180px),(max-height:640px)').matches;
  const ui=load('vyUi',{});const saveUi=()=>save('vyUi',ui);
  const setProf=min=>{$('hProf').classList.toggle('min',min);$('pTog').setAttribute('aria-expanded',String(!min));$('pTog').setAttribute('aria-label',min?'Mở rộng hồ sơ':'Thu gọn hồ sơ');setTimeout(()=>window.dispatchEvent(new Event('resize')),300)};
  setProf(ui.profMin!=null?!!ui.profMin:compact());
  $('pTog').onclick=()=>{const m=!$('hProf').classList.contains('min');ui.profMin=m;saveUi();setProf(m)};
  // --- chỉ số
  const S={hp:98,st:68,fo:72,mo:78};
  function setB(k,id,txt){$('b'+id).style.width=Math.max(2,S[k])+'%';$('v'+id).textContent=txt!=null?txt:Math.round(S[k])}
  window.__vyStats={get:()=>({...S}),set:(k,v)=>{if(!(k in S))return;S[k]=Math.min(100,Math.max(0,+v||0));setB(k,{hp:'Hp',st:'St',fo:'Fo',mo:'Mo'}[k])}};   // UI Review Mode (F8): xem hiệu ứng tụt / thấp của thanh chỉ số
  setInterval(()=>{const v=V();if(!v)return;const c=v.local;const clip=c.cur?c.cur.getClip().name:'',mode=c.P.mode;const dt=.5;
    const run=/RUN/.test(clip),walk=/WALK/.test(clip),typ=/TYPING/.test(clip),slp=/SLEEP/.test(clip)||mode==='bed';
    S.st=Math.min(100,Math.max(0,S.st+(run?-2.2:walk?-.3:slp?3:.8)*dt));
    S.fo=Math.min(100,Math.max(0,S.fo+(typ?1.2:slp?-.3:-.15)*dt));
    S.mo=Math.min(100,Math.max(10,S.mo+(slp?.5:0)*dt+((window.TPX.weather.includes('rain')||window.TPX.weather==='storm')?-.02:.02)*dt+(Lofi.on?.15:0)*dt));
    S.hp=Math.min(100,S.hp+(slp?.3:0)*dt);
    setB('hp','Hp');setB('st','St');setB('fo','Fo');setB('mo','Mo');
    $('rHp').title='Sức khỏe: '+Math.round(S.hp);$('rSt').title='Thể lực: '+Math.round(S.st);$('rFo').title='Tập trung: '+Math.round(S.fo);$('rMo').title='Tâm trạng: '+(S.mo>70?'Vui':S.mo>40?'Ổn':'Buồn')+' ('+Math.round(S.mo)+')';
  },500);
  { const sc = mountShortcuts({toast}); try { mountKeyHints(sc.keys); } catch (e) { console.warn('keyhints', e); } }
  // --- task
  // Việc hôm nay: không còn danh sách mẫu (dữ liệu minh hoạ). Bản tài khoản đồng bộ lên máy chủ qua window.__vyTasks (main.js).
  const DEMO=['Hoàn thiện storyboard','Render test animation','Chỉnh thiết kế poster','Đọc tài liệu','Uống nước (2L)'];
  let tasks=load('vyTasks',[]);if(!Array.isArray(tasks))tasks=[];
  if(tasks.length===DEMO.length&&tasks.every((k,i)=>k&&k.t===DEMO[i]))tasks=[];
  const TK={get:()=>tasks.map(k=>({t:k.t,h:k.h,d:k.d?1:0})),set:l=>{tasks=Array.isArray(l)?l.filter(k=>k&&typeof k.t==='string').map(k=>({t:String(k.t).slice(0,120),h:String(k.h||'--:--').slice(0,5),d:k.d?1:0})):[];save('vyTasks',tasks);rt()},onChange:null};
  window.__vyTasks=TK;
  const saveT=v=>{save('vyTasks',v);try{TK.onChange&&TK.onChange(TK.get())}catch(e){}};
  function rt(){const L=$('tkList');L.innerHTML='';if(!tasks.length){L.innerHTML='<div class="tk-empty">Chưa có việc nào — bấm + để thêm.</div>';return}tasks.forEach((k,i)=>{const r=document.createElement('div');r.className='tk'+(k.d?' done':'');const c=document.createElement('input');c.type='checkbox';c.checked=!!k.d;c.onchange=()=>{k.d=c.checked?1:0;saveT(tasks);rt()};
    const s=document.createElement('span');s.textContent=k.t;const e=document.createElement('em');e.textContent=k.h;const u=document.createElement('u');u.innerHTML=ic('x');u.title='Xoá';u.onclick=()=>{SFX.play('del');tasks.splice(i,1);saveT(tasks);rt()};r.append(c,s,e,u);L.appendChild(r)})}
  rt();
  // panel bên phải: chỉ mở 1 cái một lúc (Việc / Thông báo); trạng thái "Việc" được nhớ
  const setTasks=v=>{$('hTasks').classList.toggle('on',v);$('iTask').classList.toggle('on',v);ui.tasks=v;saveUi();if(v)Notify.close()};
  Notify.init({onOpen:()=>{$('hTasks').classList.remove('on');$('iTask').classList.remove('on')}});
  $('iTask').onclick=()=>setTasks(!$('hTasks').classList.contains('on'));$('tkX').onclick=()=>setTasks(false);
  if(ui.tasks)setTasks(true);
  $('tkPlus').onclick=()=>{const a=$('tkAdd');a.hidden=!a.hidden;if(!a.hidden)$('tkTx').focus()};
  const addT=()=>{const t=$('tkTx').value.trim();if(!t)return;tasks.push({t,h:$('tkTm').value||'--:--',d:0});$('tkTx').value='';saveT(tasks);rt()};
  $('tkOk').dataset.nosfx='1';$('tkOk').onclick=addT;$('tkTx').onkeydown=e=>{if(e.key==='Enter')addT()};
  // --- chụp ảnh
  $('iCam').onclick=()=>{window.__shot=()=>{const a=document.createElement('a');a.download='vy-bin-'+Date.now()+'.png';a.href=V().renderer.domElement.toDataURL('image/png');a.click();SFX.play('shutter');toast('Đã lưu ảnh')}};
  // --- nhạc: 2 nguồn — Lofi (tạo trong game) và YouTube (phát nhúng + thư viện playlist)
  // có trang vỏ: nhạc sống ở vỏ (đổi map không ngắt) — HUD này chỉ điều khiển + vẽ lại theo trạng thái của vỏ
  const SHM=window.__vyShell&&window.__vyShell.ytm?window.__vyShell:null,Lofi=SHM?SHM.Lofi:Lofi0;
  const T=Lofi.tracks;let playing=!!Lofi.on,src=load('vyMusicSrc','lofi')==='yt'?'yt':'lofi';
  let ytUi=null;
  const YTM=SHM?SHM.ytm:createYTMusic({toast,onChange:()=>{ytUi&&ytUi.render();showT()},auth:async()=>{const s=window.VYNET&&window.VYNET.sess;return s?{token:await s.token(),room:s.room}:null}});
  if(SHM)YTM.on('change',()=>{playing=!!Lofi.on;ytUi&&ytUi.render();showT()});
  // nhạc nền game (src/bgm.js, sống ở vỏ): khi người chơi KHÔNG bật nhạc riêng → trình nhạc hiện bài nhạc nền đang phát như 1 bài bình thường (⏯ / ⏮ ⏭ điều khiển nhạc nền)
  const BG=()=>window.__vyShell&&window.__vyShell.bgm||null;
  const userOn=()=>src==='yt'?!!YTM.playing:!!playing;
  const gameMode=()=>!userOn()&&!!BG()&&!!BG().info.id;
  let bgHooked=false;const hookBg=()=>{if(bgHooked||!BG())return;bgHooked=true;BG().on('change',()=>showT())};
  const showT=()=>{
    hookBg();
    if(gameMode()){const I=BG().info;$('mTt').textContent=I.title;$('mSt').textContent=I.sub;$('mPlay').innerHTML=ic(I.playing?'pause':'play');$('mCv').classList.remove('yt');$('mCv').classList.toggle('spin',I.playing);[...$('mList').children].forEach(d=>d.classList.remove('cur'));return}
    if(src==='yt'){const it=YTM.curItem;$('mTt').textContent=YTM.title||'YouTube';$('mSt').textContent='YouTube · '+YTM.lib.pls[YTM.lib.pl].name;$('mPlay').innerHTML=ic(YTM.playing?'pause':'play');$('mCv').classList.add('yt');$('mCv').classList.toggle('spin',!!YTM.playing);[...$('mList').children].forEach(d=>d.classList.remove('cur'));return}
    const t=T[Lofi.idx];$('mTt').textContent=t.name;$('mSt').textContent=t.sub+' · '+t.bpm+' BPM';$('mPlay').innerHTML=ic(playing?'pause':'play');$('mCv').classList.remove('yt');$('mCv').classList.toggle('spin',!!playing);[...$('mList').children].forEach((d,i)=>d.classList.toggle('cur',i===Lofi.idx))};
  const stopLofi=async()=>{if(Lofi.on){await Lofi.toggle();playing=false}};
  const useSrc=async s=>{if(s===src)return;src=s;save('vyMusicSrc',s);if(s==='yt')await stopLofi();else YTM.pause();showT()};
  T.forEach((t,i)=>{const d=document.createElement('div');d.textContent=(i+1)+'. '+t.name+' — '+t.sub;d.onclick=async()=>{await useSrc('lofi');Lofi.setTrack(i);if(!playing)await play();saveLofi();showT()};$('mList').appendChild(d)});
  const saveLofi=()=>save('vyLofi',{on:playing?1:0,idx:Lofi.idx});
  async function play(){if(src==='yt'){const on=await YTM.toggle();SFX.play(on?'musicPlay':'musicPause');showT();return}playing=await Lofi.toggle();SFX.play(playing?'musicPlay':'musicPause');saveLofi();showT()}
  ['mPlay','mNext','mPrev'].forEach(i=>$(i).dataset.nosfx='1');
  $('mPlay').onclick=()=>{if(gameMode()){const on=BG().toggle();SFX.play(on?'musicPlay':'musicPause');showT();return}play()};
  $('mNext').onclick=()=>{if(gameMode()){BG().skip(1);SFX.play('musicSkip');return}if(src==='yt')YTM.next();else{Lofi.setTrack(Lofi.idx+1);saveLofi();showT()}};
  $('mPrev').onclick=()=>{if(gameMode()){BG().skip(-1);SFX.play('musicSkip');return}if(src==='yt')YTM.prev();else{Lofi.setTrack(Lofi.idx-1);saveLofi();showT()}};
  setTimeout(showT,1500);setTimeout(showT,5000);   // nhạc nền bắt đầu sau cú bấm đầu tiên → vẽ lại
  $('mLs').onclick=()=>{const o=$('hMusic').classList.toggle('open');$('mLs').setAttribute('aria-expanded',String(o))};
  ytUi=mountYtUi(YTM,{onPick:async i=>{await useSrc('yt');await YTM.playAt(i)},onToggleOpen:o=>$('hMusic').classList.toggle('ytopen',o)});
  const yb=$('mYtB');yb.onclick=()=>{ytUi.open();if(ytUi.isOpen&&src!=='yt'&&YTM.lib.pls[YTM.lib.pl].items.length)useSrc('yt')};
  $('mCv').onclick=()=>yb.click();
  const mv=$('mVol'),sv=$('sVolS'),v0=SHM?SHM.vol:0.5;mv.value=sv.value=v0;const setVol=v=>{if(SHM)SHM.setVol(v);else{Lofi.vol(v);YTM.vol(v)}};if(!SHM)YTM.vol(0.5);mv.oninput=()=>{sv.value=mv.value;setVol(+mv.value)};sv.oninput=()=>{mv.value=sv.value;setVol(+sv.value)};
  // ---- đổi map / F5 = tải lại trang → nghe tiếp đúng bài, đúng chỗ (không phát lại từ đầu) ----
  if(SHM){}     // vỏ đã tự nghe tiếp sau F5; đổi map thì nhạc vốn không dừng
  else if(src==='yt'){YTM.restore().then(ok=>{if(!ok&&YTM.lib.pls[YTM.lib.pl].items.length)showT()}).catch(()=>{})}
  else{const L=load('vyLofi',null);if(L&&L.idx>=0&&L.idx<T.length){Lofi.setTrack(L.idx);
    if(L.on){const go=async()=>{['pointerdown','keydown','touchstart'].forEach(ev=>removeEventListener(ev,go,true));if(!playing&&src==='lofi'){playing=await Lofi.toggle();showT()}};
      ['pointerdown','keydown','touchstart'].forEach(ev=>addEventListener(ev,go,true));toast('Bấm vào đâu đó để nhạc chạy tiếp')}}}
  showT();
  setTimeout(()=>{try{mountMotion();mountOrbit();mountHudFx()}catch(e){console.warn('[ui]',e)}},0);
})();
// ===== thanh công cụ gọn theo nhóm + cửa sổ nổi kéo/đổi cỡ được =====
import('./ui/toolbar.js').then(m=>m.organizeToolbar()).catch(e=>console.warn('[toolbar]',e));
import('./ui/float.js').then(({float})=>{
  // [id, chỗ nắm kéo, phóng to/nhỏ đều?] — khung phim nhỏ đổi cỡ bằng góc riêng (giữ tỉ lệ video) nên chỉ cần kéo
  const L=[['hChat','.ph',1],['hTasks','.ph',1],['hNote','.ph',1],['hYt','.ph',1],['fcPill',null,1],['cine','.cMiniBar',0]];
  const bind=()=>{let left=0;L.forEach(([id,h,sc])=>{const el=document.getElementById(id);if(!el){left++;return}if(el._fl)return;
    if(h&&!el.querySelector(h)){left++;return}float(el,{key:id,handle:h,scale:!!sc})});return left};
  if(bind()){let q=0;const mo=new MutationObserver(()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;if(!bind())mo.disconnect()})});mo.observe(document.body,{childList:true,subtree:true});setTimeout(()=>mo.disconnect(),120000)}
}).catch(e=>console.warn('[float]',e));
// ===== công tắc đèn nhà (chỉ map trong nhà): bật/tắt toàn bộ đèn — tắt thì nắng/ánh trời nổi hơn. Phím tắt: L =====
(function(){const A=()=>window.VY&&VY.api&&VY.api.lamps;let tries=0;
  const t=setInterval(()=>{if(A()||++tries>200)clearInterval(t);if(!A())return;
    if(window.VY.EXT){clearInterval(t);return}   // map ngoài vườn: không có đèn nhà
    const top=document.getElementById('hTop');if(!top||document.getElementById('iLamp'))return;
    const b=document.createElement('button');b.className='ib';b.id='iLamp';b.setAttribute('aria-label','Đèn trong nhà');b.innerHTML='<i class="ic">'+ic('bulb')+'</i>';top.appendChild(b);
    // bấm nút → bảng nhỏ 2 công tắc: "Ánh đèn chung" và "Đèn bàn · đèn cây · đèn thả" (+ tắt/bật hết). Phím L: bật/tắt tất cả
    const pop=document.createElement('div');pop.id='lampPop';pop.className='hud panel';pop.setAttribute('role','menu');pop.hidden=true;
    pop.innerHTML='<b class="lpT">Đèn trong nhà</b><button class="lpR" data-g="a" role="menuitemcheckbox"><span>Ánh đèn chung</span><i class="lpS"></i></button><button class="lpR" data-g="b" role="menuitemcheckbox"><span>Đèn bàn · đèn cây · đèn thả</span><i class="lpS"></i></button><button class="lpAll"></button>';
    document.body.appendChild(pop);
    const paint=()=>{const on=VY.api.lamps(),ga=VY.api.lampGroup('a'),gb=VY.api.lampGroup('b');b.classList.toggle('lampOff',!on);b.classList.toggle('lampHalf',on&&!(ga&&gb));b.title='Đèn trong nhà (L: bật/tắt hết)';b.setAttribute('aria-expanded',!pop.hidden);
      pop.querySelectorAll('.lpR').forEach(r=>{const v=VY.api.lampGroup(r.dataset.g);r.classList.toggle('on',v);r.setAttribute('aria-checked',v)});pop.querySelector('.lpAll').textContent=on?'Tắt hết (phòng tối)':'Bật hết'};paint();
    const place=()=>{const r=b.getBoundingClientRect(),w=pop.offsetWidth||260;pop.style.top=Math.round(r.bottom+8)+'px';pop.style.left=Math.round(Math.max(8,Math.min(innerWidth-w-8,r.left+r.width/2-w/2)))+'px'};
    const open=v=>{pop.hidden=!v;if(v)place();paint()};
    const say=m=>{window.__vyToast&&window.__vyToast(m);try{SFX.play('click')}catch(e){}};
    const tog=()=>{VY.api.lamps(!VY.api.lamps());paint();say(VY.api.lamps()?'Đã bật hết đèn':'Đã tắt hết đèn — phòng tối, chỉ còn ánh sáng tự nhiên')};
    pop.addEventListener('click',e=>{const r=e.target.closest('.lpR');if(r){const g=r.dataset.g,v=!VY.api.lampGroup(g);VY.api.lampGroup(g,v);paint();say((v?'Bật ':'Tắt ')+(g==='a'?'ánh đèn chung':'đèn bàn · đèn cây · đèn thả'));return}
      if(e.target.closest('.lpAll'))tog()});
    b.onclick=e=>{e.stopPropagation();open(pop.hidden)};addEventListener('vylamps',paint);
    addEventListener('pointerdown',e=>{if(!pop.hidden&&!pop.contains(e.target)&&!b.contains(e.target))open(false)},true);
    addEventListener('keydown',e=>{if(e.code==='Escape'&&!pop.hidden)open(false)});addEventListener('resize',()=>{if(!pop.hidden)place()});
    addEventListener('keydown',e=>{if(e.code!=='KeyL'||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;const T=e.target;if(T&&(/INPUT|TEXTAREA|SELECT/.test(T.tagName)||T.isContentEditable))return;if(document.querySelector('.modal.on,#mpGate.on,#cine.on'))return;tog()});
  },300)})();

