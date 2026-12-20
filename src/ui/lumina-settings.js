// Lumina: present existing live settings on discrete pages. Existing DOM controls/IDs
// are moved, not cloned, so listeners, local storage and gameplay callbacks stay intact.
import {ic} from './icons.js';
export function mountLuminaSettings() {
  const box = document.getElementById('sBox');
  const content = document.getElementById('luminaSettingsContent');
  const nav = box?.querySelector('.lumina-nav');
  if (!content || !nav || nav.children.length) return;
  const sections = [...content.querySelectorAll(':scope > details.sec')];
  const help = content.querySelector(':scope > .help');
  const pages = [
    {name:'Hình ảnh',icon:'screen',title:'Hình ảnh & hiệu suất',ids:[0,1,4]},
    {name:'Không gian',icon:'w_clear',title:'Ánh sáng & thời tiết',ids:[3]},
    {name:'Âm thanh',icon:'vol',title:'Âm thanh',ids:[7]},
    {name:'Điều khiển',icon:'grip',title:'Điều khiển & phím tắt',ids:[5,6],help:true},
    {name:'Giao diện',icon:'stars',title:'Giao diện & chuyển động',ids:[2]},
    {name:'Thông báo',icon:'bell',title:'Thông báo',ids:[8]},
    {name:'Tài khoản',icon:'person',title:'Tài khoản của bạn',ids:[9]},
    {name:'Nâng cao',icon:'gear',title:'Tinh chỉnh nâng cao',ids:[10]}
  ];
  const panels = [], buttons = [];
  function select(index, focus = false) {
    panels.forEach((p, i) => { p.hidden = i !== index; buttons[i].setAttribute('aria-selected', String(i === index)); buttons[i].tabIndex = i === index ? 0 : -1; });
    content.scrollTop = 0;
    if (focus) buttons[index].focus();
  }
  nav.setAttribute('role', 'tablist'); nav.setAttribute('aria-orientation','vertical');
  pages.forEach((page,i) => {
    const panel = document.createElement('section'); panel.className = 'lumina-setting-page'; panel.id = 'lumina-settings-page-'+i; panel.setAttribute('role','tabpanel'); panel.setAttribute('aria-labelledby','lumina-settings-tab-'+i);
    const title = document.createElement('h3'); title.textContent = page.title; panel.append(title);
    for (const j of page.ids) { const section=sections[j]; if(section) { section.open=true; panel.append(section); } }
    if(page.help && help) panel.append(help);
    content.append(panel); panels.push(panel);
    const b=document.createElement('button'); b.type='button'; b.id='lumina-settings-tab-'+i; b.className='lumina-nav-item'; b.setAttribute('role','tab'); b.setAttribute('aria-controls',panel.id);
    b.innerHTML='<span class="ic">'+ic(page.icon)+'</span><span>'+page.name+'</span>';
    b.onclick=()=>select(i);
    b.onkeydown=e=>{const k={ArrowDown:1,ArrowUp:-1,ArrowRight:1,ArrowLeft:-1}[e.key]; if(k){e.preventDefault();select((i+k+pages.length)%pages.length,true);}else if(e.key==='Home'||e.key==='End'){e.preventDefault();select(e.key==='Home'?0:pages.length-1,true);}};
    nav.append(b); buttons.push(b);
  });
  select(0);
  document.getElementById('luminaDone').addEventListener('click',()=>document.getElementById('sX').click());
}
