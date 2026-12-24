// PNG → KTX2 (ETC1S, có mip) + bộ nhớ đệm theo nội dung: node kit_ktx.mjs <raw dir> <node_modules có ktx2-encoder + sharp> <cache dir>
import fs from 'fs'; import path from 'path'; import {createHash} from 'crypto'; import {createRequire} from 'module'; import {pathToFileURL} from 'url';
const [, , IN, NM, CA] = process.argv, rq = createRequire(path.resolve(NM, 'x.js')), sharp = rq('sharp'), {encodeToKTX2} = await import(pathToFileURL(path.resolve(NM, 'ktx2-encoder/dist/node/index.js')).href).catch(() => import(pathToFileURL(rq.resolve('ktx2-encoder')).href));
const OUT = path.resolve(import.meta.dirname, '../../../assets/noel/kit'); fs.mkdirSync(CA, {recursive: true}); if (!process.argv.includes('--keep')) fs.rmSync(OUT, {recursive: true, force: true}); fs.mkdirSync(OUT, {recursive: true}); let tot = 0, neu = 0; const log = console.log; console.log = () => {};
const dec = async b => { const {data, info} = await sharp(b).ensureAlpha().raw().toBuffer({resolveWithObject: true}); return {data: new Uint8Array(data), width: info.width, height: info.height}; };
for (const f of fs.readdirSync(IN + '/tex').filter(f => f.endsWith('.png'))) { const b = fs.readFileSync(IN + '/tex/' + f), n = f.slice(0, -4), k = n.split('_').pop(), nor = k === 'n' || k === 'j', q = nor ? 225 : k === 'i' ? 200 : 190, c = CA + '/' + createHash('sha1').update(b).update('v2' + q).digest('hex') + '.ktx2';
  if (!fs.existsSync(c)) { fs.writeFileSync(c, await encodeToKTX2(new Uint8Array(b), {isUASTC: false, qualityLevel: q, compressionLevel: 2, generateMipmap: true, isNormalMap: false, isPerceptual: !nor, isSetKTX2SRGBTransferFunc: false, imageDecoder: dec})); neu++; }
  fs.copyFileSync(c, `${OUT}/${n}.ktx2`); tot += fs.statSync(c).size; }
log('ktx2', neu, 'mới, tổng KB', tot >> 10); process.exit(0);
