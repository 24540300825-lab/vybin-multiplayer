# Toạ độ nghỉ đúng của 4 mesh lông mày LazyRig (đỉnh .blend → world Y-up), cùng thứ tự đỉnh với GLB
import json, numpy as np, sys
from ext import extract, world, mesh_of_object
out = {}
for nm in ['Retopo_DATA 1', 'Retopo_DATA 1.001', 'Retopo_DATA 1.002', 'Retopo_DATA 1.003']:
    Pb, W, G = extract(nm); me, ob = mesh_of_object(nm); M = world(ob); Pb = np.array(Pb)
    Pw = (M @ np.c_[Pb, np.ones(len(Pb))].T).T[:, :3]
    out[nm] = np.stack([Pw[:, 0], Pw[:, 2], -Pw[:, 1]], 1).round(7).tolist()
json.dump(out, open(sys.argv[1], 'w'))
