#!/usr/bin/env bash
# Builds the offline Windows install folder (CR-LOCAL-DB-01):
#   dist/AzzamMarine/{app, node, data/azzam.db, data/legacy-archive.db, Azzam.vbs, install.bat, ...}
# usage: scripts/offline/package-windows.sh <path-to-win-x64 node.exe> <seeded azzam.db | -> [legacy-archive.db]
# Pass "-" for an UPDATE package: it carries no azzam.db, so extracting it over an
# installed folder can never replace the client's live data.
set -euo pipefail
cd "$(dirname "$0")/../.."
NODE_EXE=${1:?path to Windows node.exe (node-v22.x-win-x64)}
DB=${2:?seeded azzam.db, or - for an update package}
ARCHIVE=${3:-}
OUT=dist/AzzamMarine

rm -rf .next/standalone dist  # old packages must not be traced into the new one
AZZAM_STANDALONE=1 npm run build
mkdir -p "$OUT/node" "$OUT/data"
cp -R .next/standalone "$OUT/app"
cp -R .next/static "$OUT/app/.next/static"
rm -rf "$OUT/app/node_modules/@img/"*darwin* "$OUT/app/node_modules/@img/"*linux*
cp "$NODE_EXE" "$OUT/node/node.exe"
if [ "$DB" != "-" ]; then cp "$DB" "$OUT/data/azzam.db"; fi
if [ -n "$ARCHIVE" ]; then cp "$ARCHIVE" "$OUT/data/legacy-archive.db"; fi
cp scripts/offline/windows/* "$OUT/"
du -sh "$OUT"
