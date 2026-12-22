// Kiểm máy quay S11–S51: khoảng hở tới mái / nhà (bản đồ 1 m/px), vận tốc và gia tốc góc trong cảnh, trục 180°. node cam_survey.mjs out.json
import {writeFileSync} from 'fs'; import * as R from '../../src/features/noel/route.js'; import * as T from '../../src/features/noel/timeline.js'; import * as S from '../../src/features/noel/shots.js';
const C = R.buildCurve(), M = R.buildMotion(C, T.KEYS, T.HOLD), P = R.buildPose(C, M), pose = t => ({p: P.pos(t, [0, 0, 0]), yaw: P.yaw(t)});
const env = {pose, park: pose(0), t50: T.HOLD[1] - .5, poseLag: t => { const p = pose(t), s = M.s(t) - Math.max(1, M.v(t)) * .3, a = C.at(s - 7, [0, 0, 0]), b = C.at(s + 7, [0, 0, 0]); p.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); return p; }, star: () => [-20, 3795, 40], runners: () => null}, out = [];
for (const c of T.SHEET.city) for (let t = c.t0; t < c.t1 - 1e-6; t += 1 / 30) { const d = S.shotPose(c, t, env, {}); out.push([c.id, +t.toFixed(3), ...d.p.map(x => +x.toFixed(3)), ...d.l.map(x => +x.toFixed(3)), +d.fov.toFixed(2)]); }
writeFileSync(process.argv[2], JSON.stringify(out)); console.log(out.length, 'mẫu');
