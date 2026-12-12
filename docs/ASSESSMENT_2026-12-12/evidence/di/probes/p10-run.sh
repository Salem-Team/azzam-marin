#!/bin/bash
cd /private/tmp/claude-501/s/427329593722/scratchpad/assess/di-clone; W=audit/work; rm -f $W/rt-*.json
STEP=write SNAP=$W/rt-snap.json STORE_OUT=$W/rt-1.json npx tsx audit/p10-roundtrip.ts 2>/dev/null
STEP=reload SNAP=$W/rt-snap.json STORE_IN=$W/rt-1.json STORE_OUT=$W/rt-2.json npx tsx audit/p10-roundtrip.ts 2>/dev/null
