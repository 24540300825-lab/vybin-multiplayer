// Vị trí xe (B space) mỗi mẫu của máy quay: node los_survey.mjs cams.json rig.json  → dùng cùng los_survey.py
import {readFileSync, writeFileSync} from 'fs'; import * as R from '../../src/features/noel/route.js'; import * as T from '../../src/features/noel/timeline.js';
const C = R.buildCurve(), M = R.buildMotion(C, T.KEYS, T.HOLD), P = R.buildPose(C, M); writeFileSync(process.argv[3], JSON.stringify(JSON.parse(readFileSync(process.argv[2])).map(r => { const p = P.pos(r[1], [0, 0, 0]); return [p[0], p[1], p[2], P.yaw(r[1])]; })));
