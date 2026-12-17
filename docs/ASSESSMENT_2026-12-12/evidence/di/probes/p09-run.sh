#!/bin/bash
# successive page loads share a file-backed localStorage
cd /private/tmp/claude-501/s/427329593722/scratchpad/assess/di-clone; W=audit/work; rm -f $W/ls.json $W/real-1.json
STEP=real STORE_OUT=$W/ls.json REAL_SNAPSHOT_OUT=$W/real-1.json npx tsx audit/p09-isolation.ts 2>/dev/null | grep '^{'
for s in demo demo exit check; do STEP=$s STORE_IN=$W/ls.json STORE_OUT=$W/ls.json REAL_SNAPSHOT_CMP=$W/real-1.json npx tsx audit/p09-isolation.ts 2>/dev/null | grep '^{'; done
