#!/usr/bin/env bash
set -uo pipefail

evidence_dir="artifacts/browser-evidence"
mkdir -p "$evidence_dir"
log_file="$evidence_dir/browser-emulator.log"

set +e
npm run test:browser 2>&1 | tee "$log_file"
browser_status=${PIPESTATUS[0]}
set -e

emulators_initialized=false
if grep -q "Starting emulators: auth, functions, firestore" "$log_file" &&
   grep -q "functions\[us-central1-coachingApi\]: http function initialized" "$log_file" &&
   grep -q "Running script: npm run test:browser:inside" "$log_file"; then
  emulators_initialized=true
fi

teardown_completed=true
for port in 3000 5001 8080 9099; do
  if node -e 'const net=require("node:net"); const socket=net.connect(Number(process.argv[1]), "127.0.0.1"); socket.on("connect",()=>process.exit(1)); socket.on("error",()=>process.exit(0)); setTimeout(()=>process.exit(0),1000)' "$port"; then
    :
  else
    teardown_completed=false
  fi
done

node - "$browser_status" "$emulators_initialized" "$teardown_completed" <<'NODE'
const fs = require('node:fs');
const [status, initialized, teardown] = process.argv.slice(2);
const summary = {
  browserTestOutcome: status === '0' ? 'passed' : 'failed',
  browserExitCode: Number(status),
  requiredEmulatorsInitialized: initialized === 'true',
  teardownCompleted: teardown === 'true',
};
fs.writeFileSync('artifacts/browser-evidence/run-summary.json', `${JSON.stringify(summary, null, 2)}\n`);
NODE

if [[ "$browser_status" -ne 0 || "$emulators_initialized" != true || "$teardown_completed" != true ]]; then
  exit 1
fi
