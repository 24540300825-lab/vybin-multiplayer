import {chromium} from '/opt/npm-tools/node_modules/playwright/index.mjs';import fs from 'fs';
const [,,page,qs,out]=process.argv;
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:+(process.env.W||1280),height:+(process.env.H||720)}});p.on('pageerror',e=>console.log('ERR',e.message));let nerr=0;p.on('console',m=>{const t=m.text();if(t.startsWith('INFO'))console.log(t.slice(0,3000));else if((m.type()==='error'||m.type()==='warning')&&nerr++<6)console.log(t.slice(0,1500))});
await p.route('**/*',r=>{const u=new URL(r.request().url());let f;if(u.pathname.startsWith('/three/'))f='/home/claude/three-r160/'+u.pathname.slice(7);else if(u.pathname.startsWith('/repo/'))f='/home/claude/24540300825-lab/vybin-multiplayer/'+decodeURIComponent(u.pathname.slice(6));else f='/home/claude/pbtool'+decodeURIComponent(u.pathname);
 if(fs.existsSync(f)&&fs.statSync(f).isFile()){const ct=f.endsWith('.js')?'text/javascript':f.endsWith('.html')?'text/html':f.endsWith('.mp4')?'video/mp4':f.endsWith('.png')?'image/png':f.endsWith('.webp')?'image/webp':'application/octet-stream';return r.fulfill({body:fs.readFileSync(f),contentType:ct,headers:{'Accept-Ranges':'bytes'}})}return r.fulfill({status:404,body:''})});
await p.goto('http://t.test/'+page+'?'+qs);await p.waitForFunction(()=>document.title==='READY',null,{timeout:600000});await p.waitForTimeout(300);
await p.screenshot({path:out});await b.close();
