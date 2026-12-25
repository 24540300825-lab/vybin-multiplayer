set -e; cd /home/claude/tripo; X=/home/claude/r3/tools/xmas
python3 $X/tripo_prop.py sofa.glb sofa_lo.npz ${DIM:-2.30,0.96,0.92} 12000 1024 sofa3 gain=1.12 soft=150 rmin=252 180
python3 $X/swap_prop.py base/map-xmasin.glb /home/claude/r3/assets/map-xmasin.glb Sofa sofa_lo.npz XM_Sofa_Red,XM_Beam_Dark ${AT:-5.70,0,-4.36} XM_Sofa_Velvet
python3 $X/fit_throw.py /home/claude/r3/assets/map-xmasin.glb sofa_lo.npz ${AT:-5.70,0,-4.36}; . /tmp/env.sh; ROOT=/home/claude/r3 MAP=xmasin STUBW=1 W=1100 H=700 PFX=sn timeout 400 node /home/claude/work/h.cjs in.js 2>&1 | grep -v "^l \[" | cut -c1-300
