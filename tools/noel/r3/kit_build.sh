#!/bin/bash
# kit_build.sh <worldDump> <bake dir> <meshoptimizer dir> <node_modules ktx2-encoder + sharp> <cache dir> <world gốc dir>
set -e; H=$(dirname "$0"); T=$(mktemp -d); python3 $H/kit_map.py $1 $2 $T; node $H/kit_lod2.mjs $T $3 garland_b:480 garland:560; node $H/kit_pack.mjs $T $3; node $H/kit_ktx.mjs $T $4 $5 2>/dev/null; node $H/world_prune.mjs $6/world.json $6/world.bin; rm -r "$T"
python3 $H/terrain_grid.py $1 $H/../../../assets/noel/terrain.bin
