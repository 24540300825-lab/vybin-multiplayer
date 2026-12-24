import asyncio,base64,json,sys,os
from playwright.sync_api import sync_playwright
def page(p,url='http://127.0.0.1:8123/bake.html',w=1920,h=1080):
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    pg=b.new_page(viewport={'width':w,'height':h}); pg.set_default_timeout(400000)
    pg.on('console',lambda m:print('[c]',m.text[:300],flush=True) if m.type in('error','warning') and 'GPU stall' not in m.text else None); pg.on('pageerror',lambda e:print('[e]',str(e)[:500],flush=True))
    pg.goto(url); return b,pg
def save(d,p): open(p,'wb').write(base64.b64decode(d.split(',')[1]))
