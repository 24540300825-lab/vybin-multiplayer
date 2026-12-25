cd /home/claude/tripo; mkdir -p gp; X=/home/claude/r3/tools/xmas/tripo_prop.py
r(){ n=$1; src=$2; shift 2; python3 $X $src gp/$n.npz "$@" 2>&1 | grep "tam giác\|kéo" | tr '\n' ' '; echo "= $n"; }
r arcade arcade.glb 0.76,1.98,0.92 7000 1024 keep=1 -90
r foosball foosball.glb 1.30,0.95,1.08 7000 1024 keep=1
r hoops hoops.glb 0.94,2.40,1.75 9000 1024 keep=1 -90
r dance dance.glb 1.95,2.05,1.60 7000 1024 keep=1 -90
r podium podium.glb 0,1.10,0 2500 512 keep=1 -90
