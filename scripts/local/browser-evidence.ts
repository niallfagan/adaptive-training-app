import {stripVTControlCharacters} from 'node:util';

export function requiredEmulatorsInitialized(log: string): boolean {
  const normalized = stripVTControlCharacters(log);
  return normalized.includes('Starting emulators: auth, functions, firestore') &&
    normalized.includes('Firestore Emulator UI websocket is running') &&
    normalized.includes('functions[us-central1-coachingApi]: http function initialized') &&
    normalized.includes('Running script: npm run test:browser:inside');
}

export function isUploadedEvidencePath(file: string): boolean {
  return !file.split(/[\\/]/).some((segment) => segment.startsWith('.'));
}
