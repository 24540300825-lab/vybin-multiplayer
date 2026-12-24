// Máy chủ tĩnh cho bộ bake loading: / = repo, /nm/ = node_modules có three@0.160.0 (NM=đường dẫn). Dùng: NM=... node tools/loading/server.mjs [port]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const H = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(H, '../..'), NM = process.env.NM || path.join(ROOT, 'node_modules');
const T = {html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', css: 'text/css', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', wasm: 'application/wasm', svg: 'image/svg+xml', mp4: 'video/mp4'};
http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = p.startsWith('/nm/') ? path.join(NM, p.slice(4)) : /^\/(bake|preview|index0)\.html$/.test(p) ? path.join(H, p) : path.join(ROOT, p);
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); return r.end(); } r.writeHead(200, {'content-type': T[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store'}); r.end(b); });
}).listen(+process.argv[2] || 8123, '127.0.0.1');
