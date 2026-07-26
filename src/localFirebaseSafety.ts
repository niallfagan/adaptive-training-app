export const LOCAL_FIREBASE_PROJECT_ID = 'demo-strength-ai-local';
export const LOCAL_FIREBASE_HOST = '127.0.0.1';
export const LOCAL_AUTH_PORT = 9099;
export const LOCAL_FIRESTORE_PORT = 8080;
export const LOCAL_FUNCTIONS_PORT = 5001;

export interface LocalFirebaseEnvironment {
  enabled: boolean;
  projectId: string;
  hostname: string;
  authHost: string;
  firestoreHost: string;
  functionsHost: string;
}

function requireLoopbackHost(value: string, label: string): void {
  const [hostname] = value.split(':');
  if (hostname !== '127.0.0.1' && hostname !== 'localhost') {
    throw new Error(`${label} must use a loopback host.`);
  }
}

export function assertSafeLocalFirebaseEnvironment(environment: LocalFirebaseEnvironment): void {
  if (!environment.enabled) {
    throw new Error('Local Firebase mode must be explicitly enabled.');
  }
  if (environment.projectId !== LOCAL_FIREBASE_PROJECT_ID || !environment.projectId.startsWith('demo-')) {
    throw new Error('Local Firebase mode requires the dedicated demo project ID.');
  }
  if (environment.hostname !== '127.0.0.1' && environment.hostname !== 'localhost') {
    throw new Error('Local Firebase mode requires a loopback application origin.');
  }

  const requiredHosts: Array<[string, string, number]> = [
    ['Auth emulator', environment.authHost, LOCAL_AUTH_PORT],
    ['Firestore emulator', environment.firestoreHost, LOCAL_FIRESTORE_PORT],
    ['Functions emulator', environment.functionsHost, LOCAL_FUNCTIONS_PORT],
  ];
  for (const [label, host, port] of requiredHosts) {
    if (!host) throw new Error(`${label} routing is required.`);
    requireLoopbackHost(host, label);
    if (!host.endsWith(`:${port}`)) throw new Error(`${label} must use port ${port}.`);
  }
}
