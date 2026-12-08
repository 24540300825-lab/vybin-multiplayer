import sys, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
def trs(n):
    t = np.array(n.get('translation', [0, 0, 0]), float); q = np.array(n.get('rotation', [0, 0, 0, 1]), float); s = np.array(n.get('scale', [1, 1, 1]), float)
    x, y, z, w = q; R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M
def worlds(J):
    N = J['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; W = {}
    def w(i):
        if i in W: return W[i]
        W[i] = (w(par[i]) if i in par else np.eye(4)) @ trs(N[i]); return W[i]
    for i in range(len(N)): w(i)
    return W, par
def ibms(g, s):
    return g.read(s['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)   # glTF column-major
if __name__ == '__main__':
    g = GLB(sys.argv[1]); J = g.j; N = J['nodes']; W, par = worlds(J)
    for s in J['skins']:
        if 'BrowRig' not in s['name']: continue
        arm = [i for i, n in enumerate(N) if n.get('name') == s['name'] and 'skin' not in n][0]
        I = ibms(g, s); A = W[arm]
        root = [k for k, j in enumerate(s['joints']) if N[j]['name'].startswith('LZB_root')][0]
        print(s['name'], 'A_exp^-1 * W_root * IBM_root =\n', np.round(np.linalg.inv(A) @ W[s['joints'][root]] @ I[root], 4))
        print(' W_root*IBM_root =\n', np.round(W[s['joints'][root]] @ I[root], 4))
