const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(process.env.NR,'react-icons/lu/index.js'),'utf8');
const get=n=>{const i=src.indexOf('module.exports.Lu'+n+' = ');if(i<0)return null;const a=src.indexOf('GenIcon(',i)+8;let d=0,j=a;for(;j<src.length;j++){if(src[j]==='{')d++;else if(src[j]==='}'){d--;if(!d){j++;break}}}return JSON.parse(src.slice(a,j))};
const M=JSON.parse(fs.readFileSync(path.join(__dirname,'lucide_map.json'),'utf8'));
const out={},miss=[];
const ser=c=>c.map(e=>'<'+e.tag+Object.entries(e.attr).map(([k,v])=>' '+k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())+'="'+v+'"').join('')+(e.child&&e.child.length?'>'+ser(e.child)+'</'+e.tag+'>':'/>')).join('');
for(const [k,n] of Object.entries(M)){const g=get(n);if(!g){miss.push(k+':'+n);continue}out[k]=ser(g.child)}
console.log('missing',miss.join(' '));
let js=`// Bộ icon DUY NHẤT của VIBE LAB: Lucide (https://lucide.dev, ISC License — phần gốc Feather © Cole Bemis, MIT).
// Sinh tự động từ react-icons/lu ${require(path.join(process.env.NR,'react-icons/package.json')).version} (dữ liệu Lucide) bằng /tools/ui/gen_icons.cjs — sửa map tên ở đó, không sửa tay.
// Quy chuẩn LUMINA: viewBox 24, stroke 1.75, round cap/join, currentColor; cỡ = font-size của phần tử (1em): 14 inline, 16/18 action.
const B = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">';
const P = ${JSON.stringify(out,null,0).replace(/","/g,'",\n  "')};
export const ICONS = {};
for (const k in P) ICONS[k] = B + P[k] + '</svg>';
export const ic = n => ICONS[n] || '';
// Điền icon cho mọi phần tử có data-ic="tên" trong root.
export function paintIcons(root = document) {
  root.querySelectorAll('[data-ic]').forEach(e => { if (!e.dataset.icOk) { e.innerHTML = ic(e.dataset.ic); e.dataset.icOk = '1'; } });
}
`;
fs.writeFileSync(process.env.OUT,js);console.log(Object.keys(out).length,'icons');
