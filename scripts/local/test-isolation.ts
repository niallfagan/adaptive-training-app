import assert from 'node:assert/strict';
import {assertSafeAdminEmulatorEnvironment} from './assert-emulator-environment';
import {
  assertSafeLocalFirebaseEnvironment,
  LOCAL_FIREBASE_PROJECT_ID,
} from '../../src/localFirebaseSafety';
import {assertSafeFunctionsEmulatorEnvironment} from '../../functions/src/localEmulatorSafety';

const safe = {
  LOCAL_FIREBASE_MODE: 'true',
  GCLOUD_PROJECT: LOCAL_FIREBASE_PROJECT_ID,
  FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
  FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
  FIREBASE_FUNCTIONS_EMULATOR_HOST: '127.0.0.1:5001',
};

const normalized = assertSafeAdminEmulatorEnvironment(safe);
assert.equal(normalized.auth.authority, '127.0.0.1:9099');
assert.equal(normalized.firestore.origin, 'http://127.0.0.1:8080');
assert.equal(normalized.functions.port, 5001);
assert.doesNotThrow(() => assertSafeFunctionsEmulatorEnvironment({...safe, FUNCTIONS_EMULATOR: 'true'}));
assert.throws(() => assertSafeFunctionsEmulatorEnvironment({
  ...safe,
  FUNCTIONS_EMULATOR: 'true',
  FIRESTORE_EMULATOR_HOST: 'localhost:8080@remote-host.example:8080',
}));

for (const [description, environment] of [
  ['production project', {...safe, GCLOUD_PROJECT: 'adaptive-training-app-48892'}],
  ['missing Firestore route', {...safe, FIRESTORE_EMULATOR_HOST: ''}],
  ['remote Auth host', {...safe, FIREBASE_AUTH_EMULATOR_HOST: 'identitytoolkit.googleapis.com:443'}],
  ['production credentials', {...safe, GOOGLE_APPLICATION_CREDENTIALS: '/tmp/credential.json'}],
  ['disabled local mode', {...safe, LOCAL_FIREBASE_MODE: 'false'}],
  ['userinfo host injection', {...safe, FIRESTORE_EMULATOR_HOST: 'localhost:8080@remote-host.example:8080'}],
  ['scheme-prefixed host', {...safe, FIRESTORE_EMULATOR_HOST: 'http://127.0.0.1:8080'}],
  ['path suffix', {...safe, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080/reset'}],
  ['query suffix', {...safe, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080?target=remote'}],
  ['fragment suffix', {...safe, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080#remote'}],
  ['remote hostname with expected port', {...safe, FIRESTORE_EMULATOR_HOST: 'remote-host.example:8080'}],
  ['incorrect port', {...safe, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8081'}],
  ['additional port', {...safe, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080:8080'}],
  ['malformed authority', {...safe, FIRESTORE_EMULATOR_HOST: '[127.0.0.1:8080'}],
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

console.log('Production-isolation negative tests passed before network or Firebase initialization (production, remote, incomplete, credentialed, userinfo, scheme, path, query, fragment, extra/incorrect port, and malformed configurations rejected).');
