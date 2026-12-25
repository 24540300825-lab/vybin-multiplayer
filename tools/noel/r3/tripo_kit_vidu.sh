set -e; cd /home/claude/tripo; B=/home/claude/r3/tools/noel/r3
python3 $B/meshy_bake.py fence.glb bk fence 5000,1100 512,256 128 0; python3 $B/meshy_bake.py phonebooth.glb bk phonebooth 8000,2400 1024,512 160 0
rm -rf rk; mkdir rk; python3 $B/kit_add.py bk rk fence phonebooth; node $B/kit_add.mjs rk - base /home/claude/work/node_modules/meshoptimizer; node $B/kit_ktx.mjs rk /home/claude/work/node_modules ktxc --keep
MAP=fac.jpg python3 $B/facilities.py /home/claude/r3ev/01/ground.npy /home/claude/r3ev/01/occ.npy /tmp/sp/kit.f32 base/street_in.json /home/claude/r3/assets/noel/street.json 980 1340
