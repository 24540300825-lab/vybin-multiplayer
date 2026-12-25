set -e; cd /home/claude/tripo; X=/home/claude/r3/tools/xmas; O=/home/claude/r3/assets/map-xmasin.glb
[ -s sofa_ok.npz ] || cp sofa_lo.npz sofa_ok.npz
python3 $X/swap_prop.py base/map-xmasin.glb h1.glb Sofa sofa_lo.npz XM_Sofa_Red,XM_Beam_Dark 5.70,0,-4.36 XM_Sofa_Velvet
python3 $X/fit_throw.py h1.glb sofa_lo.npz 5.70,0,-4.36
python3 $X/house_swap.py h1.glb h2.glb hp; python3 $X/retex.py h2.glb $O pht
