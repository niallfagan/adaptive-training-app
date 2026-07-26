import assert from 'node:assert/strict';
import {assertSafeAdminEmulatorEnvironment} from './assert-emulator-environment';
import {
  assertSafeLocalFirebaseEnvironment,
  LOCAL_FIREBASE_PROJECT_ID,
} from '../../src/localFirebaseSafety';

const safe = {
  LOCAL_FIREBASE_MODE: 'true',
  GCLOUD_PROJECT: LOCAL_FIREBASE_PROJECT_ID,
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
  FIREBASE_FUNCTIONS_EMULATOR_HOST: '127.0.0.1:5001',
};

assert.doesNotThrow(() => assertSafeAdminEmulatorEnvironment(safe));

for (const [description, environment] of [
  ['production project', {...safe, GCLOUD_PROJECT: 'adaptive-training-app-48892'}],
  ['missing Firestore route', {...safe, FIRESTORE_EMULATOR_HOST: ''}],
  ['remote Auth host', {...safe, FIREBASE_AUTH_EMULATOR_HOST: 'identitytoolkit.googleapis.com:443'}],
  ['production credentials', {...safe, GOOGLE_APPLICATION_CREDENTIALS: '/tmp/credential.json'}],
  ['disabled local mode', {...safe, LOCAL_FIREBASE_MODE: 'false'}],
] as const) {
  assert.throws(() => assertSafeAdminEmulatorEnvironment(environment), undefined, description);
}

assert.throws(() => assertSafeLocalFirebaseEnvironment({
  enabled: true,
  projectId: LOCAL_FIREBASE_PROJECT_ID,
  hostname: 'example.com',
  authHost: '127.0.0.1:9099',
  firestoreHost: '127.0.0.1:8080',
  functionsHost: '127.0.0.1:5001',
}), /loopback application origin/);

console.log('Production-isolation negative tests passed (production, remote, incomplete, credentialed, and disabled configurations rejected).');
