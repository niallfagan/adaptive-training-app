import {
  assertSafeLocalFirebaseEnvironment,
  LOCAL_FIREBASE_PROJECT_ID,
  ValidatedLocalFirebaseEnvironment,
} from '../../src/localFirebaseSafety';

const forbiddenCredentials = ['GOOGLE_APPLICATION_CREDENTIALS', 'FIREBASE_TOKEN'];

export function assertSafeAdminEmulatorEnvironment(environment: NodeJS.ProcessEnv = process.env): ValidatedLocalFirebaseEnvironment {
  const routing = assertSafeLocalFirebaseEnvironment({
    enabled: environment.LOCAL_FIREBASE_MODE === 'true',
    projectId: environment.GCLOUD_PROJECT || environment.GOOGLE_CLOUD_PROJECT || '',
    hostname: '127.0.0.1',
    authHost: environment.FIREBASE_AUTH_EMULATOR_HOST || '',
    firestoreHost: environment.FIRESTORE_EMULATOR_HOST || '',
    functionsHost: environment.FIREBASE_FUNCTIONS_EMULATOR_HOST || '',
  });
  for (const name of forbiddenCredentials) {
    if (environment[name]) throw new Error(`${name} must not be present in local Firebase mode.`);
  }
  if ((environment.GCLOUD_PROJECT || environment.GOOGLE_CLOUD_PROJECT) !== LOCAL_FIREBASE_PROJECT_ID) {
    throw new Error('Admin tooling refused a non-demo Firebase project.');
  }
  return routing;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  assertSafeAdminEmulatorEnvironment();
  console.log('Local Firebase Admin isolation checks passed.');
}
