// xuất vị trí xe thật (toạ độ Blender) theo giây CITY để đổi máy quay runtime → bản đồ. node path.mjs out.json
import {writeFileSync} from 'fs'; import * as R from '../../../src/features/noel/route.js'; import * as T from '../../../src/features/noel/timeline.js';
const C = R.buildCurve(), M = R.buildMotion(C, T.KEYS, T.HOLD), P = R.buildPose(C, M), o = []; for (let i = 0; i <= T.LEN.city * 60; i++) { const t = i / 60, p = P.pos(t, [0, 0, 0]); o.push([...p, P.yaw(t), M.v(t), P.pitch(t), P.roll(t)].map(x => +x.toFixed(4))); }
writeFileSync(process.argv[2], JSON.stringify({dt: 1 / 60, rows: o, sheet: T.SHEET, len: T.LEN, events: T.buildEvents()}));
