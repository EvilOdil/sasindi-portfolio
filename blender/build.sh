#!/bin/bash
# Rebuild all 3D assets. usage: blender/build.sh [samples]  (both halves bake in parallel)  or: build.sh cast  (character and props)
set -e; cd "$(dirname "$0")/.."
half() { blender -b --python-exit-code 1 -P blender/world.py -- "$1" "$2" > "build/$2.log" 2>&1 || { tail -20 "build/$2.log"; return 1; }
  npx gltf-transform meshopt "build/$2.glb" "build/$2.min.glb" --level high --quantize-position 16 > /dev/null; }
mkdir -p build public/world
if [ "$1" = cast ]; then blender -b --python-exit-code 1 -P blender/character.py > build/cast.log 2>&1 && npx gltf-transform meshopt build/cast.glb build/cast.min.glb --level high > /dev/null && gzip -9nc build/cast.min.glb > public/world/cast.bin; exit; fi
half "${1:-256}" ext & a=$!; half "${1:-256}" int & b=$!
wait $a; wait $b; node blender/tiles.mjs; ls -la public/world
