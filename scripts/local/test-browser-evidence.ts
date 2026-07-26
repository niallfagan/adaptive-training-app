import assert from 'node:assert/strict';
import {isUploadedEvidencePath, requiredEmulatorsInitialized} from './browser-evidence';

const plain = [
  'i  emulators: Starting emulators: auth, functions, firestore',
  '✔  firestore: Firestore Emulator UI websocket is running on 9150.',
  '✔  functions[us-central1-coachingApi]: http function initialized (http://127.0.0.1:5001/demo-strength-ai-local/us-central1/coachingApi).',
  'i  Running script: npm run test:browser:inside',
].join('\n');
const colored = plain
  .replace('Starting emulators', 'Starting \u001b[1m\u001b[36memulators\u001b[39m\u001b[22m')
  .replace('Firestore Emulator', 'Firestore \u001b[32mEmulator\u001b[0m')
  .replace('http function initialized', 'http function \u001b[1minitialized\u001b[22m')
  .replace('Running script', 'Running \u001b[33mscript\u001b[0m');

assert.equal(requiredEmulatorsInitialized(plain), true, 'plain Firebase output must be recognized');
assert.equal(requiredEmulatorsInitialized(colored), true, 'ANSI-colored Firebase output must be normalized and recognized');
for (const requiredLine of plain.split('\n')) {
  assert.equal(requiredEmulatorsInitialized(plain.replace(requiredLine, '')), false, `missing initialization evidence must fail: ${requiredLine}`);
}

assert.equal(isUploadedEvidencePath('test-results/.last-run.json'), false);
assert.equal(isUploadedEvidencePath('test-results/nested/.diagnostic/file.json'), false);
assert.equal(isUploadedEvidencePath('test-results/failure/trace.zip'), true);
assert.equal(isUploadedEvidencePath('playwright-report/index.html'), true);

console.log('Browser evidence parsing and inventory regression checks passed.');
