cd /home/claude/tripo; mkdir -p hp; X=/home/claude/r3/tools/xmas/tripo_prop.py
r(){ n=$1; src=$2; shift 2; python3 $X $src hp/$n.npz "$@" 2>&1 | grep -v Warn | grep "tam giác\|kéo\|lấy\|Error\|error" | tr '\n' ' '; echo "= $n"; }
r armchair armchair.glb 0,1.06,0 7000 1024 soft=40 rmin=240 keep=1 gain=1.15 -90
r easel easel.glb 0,1.76,0 5000 1024 keep=1
r ginger gingerbread.glb 0.90,0,0.27 9000 1024 keep=1 gain=1.15 -90
r gifts gifts.glb 0,0.72,0 5000 512 keep=1
r plant wallplant.glb 0,0.38,0 3500 512 keep=1
r stand console.glb 0.40,0.46,0.32 2200 512 keep=1
r basket ph_wicker_basket_01.glb 0.56,0.30,0.46 5500 512 keep=.6 gain=1.6
r table ph_round_wooden_table_01.glb 0.56,0.58,0.56 3500 512 keep=1 gain=1.35
r teapot ph_tea_set_01.glb 0,0.22,0 2600 512 tallest
