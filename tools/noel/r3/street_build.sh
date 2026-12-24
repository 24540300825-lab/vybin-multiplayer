#!/bin/bash
# placement → street_gen → pack: street_build.sh <worldDump> <scanDir> <gbuf log.json> <meshoptimizer dir>
set -e; H=$(dirname "$0"); T=$(mktemp -d)
python3 $H/placement.py $1 $2 $3 $T/fix.json; python3 $H/street_gen.py $1 $2 $3 $T/fix.json $T/npz
python3 - $T <<'P'
import sys,glob,numpy as np,os,shutil
T=sys.argv[1]; os.makedirs(T+'/raw'); 
for f in glob.glob(T+'/npz/*.npz'):
    z=np.load(f); n=os.path.basename(f)[:-4]; [np.ascontiguousarray(z[k].astype(t)).tofile(f'{T}/raw/{n}.{k}') for k,t in(('P','f4'),('N','f4'),('M','u1'),('I','u4'))]
for k in('street_add.json','bulbs.f32'): shutil.copy(T+'/npz/'+k,T+'/raw/')
P
[ -f $T/npz/fix2.json ] && F=$T/npz/fix2.json || F=$T/fix.json
node $H/street_pack.mjs $T/raw $F $4
SJ=$H/../../../assets/noel/street.json; python3 $H/relight.py $1 $SJ $H/../../../assets/noel/light.webp $2/maps.npz
