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

export interface ValidatedEmulatorAuthority {
  hostname: '127.0.0.1' | 'localhost';
  port: number;
  authority: string;
  origin: string;
}

export interface ValidatedLocalFirebaseEnvironment {
  auth: ValidatedEmulatorAuthority;
  firestore: ValidatedEmulatorAuthority;
  functions: ValidatedEmulatorAuthority;
}

export function parseLocalEmulatorAuthority(value: string, label: string, requiredPort: number): ValidatedEmulatorAuthority {
  if (!value) throw new Error(`${label} routing is required.`);
  if (/\s|[\\/@?#]/.test(value) || value.includes('://')) {
    throw new Error(`${label} must be a host-only loopback authority without a scheme, userinfo, path, query, or fragment.`);
  }

  let parsed: URL;
  try {
    parsed = new URL(`http://${value}`);
  } catch {
    throw new Error(`${label} must be a valid host and port authority.`);
  }

  if (parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new Error(`${label} contains forbidden URL components.`);
  }
  if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    throw new Error(`${label} must use a loopback host.`);
  }
  if (!parsed.port || Number(parsed.port) !== requiredPort || parsed.host !== `${parsed.hostname}:${requiredPort}`) {
    throw new Error(`${label} must use exactly port ${requiredPort}.`);
  }

  const hostname = parsed.hostname as ValidatedEmulatorAuthority['hostname'];
  const authority = `${hostname}:${requiredPort}`;
  return {hostname, port: requiredPort, authority, origin: `http://${authority}`};
}

export function assertSafeLocalFirebaseEnvironment(environment: LocalFirebaseEnvironment): ValidatedLocalFirebaseEnvironment {
  if (!environment.enabled) {
    throw new Error('Local Firebase mode must be explicitly enabled.');
  }
  if (environment.projectId !== LOCAL_FIREBASE_PROJECT_ID || !environment.projectId.startsWith('demo-')) {
    throw new Error('Local Firebase mode requires the dedicated demo project ID.');
  }
  if (environment.hostname !== '127.0.0.1' && environment.hostname !== 'localhost') {
    throw new Error('Local Firebase mode requires a loopback application origin.');
  }

  return {
    auth: parseLocalEmulatorAuthority(environment.authHost, 'Auth emulator', LOCAL_AUTH_PORT),
    firestore: parseLocalEmulatorAuthority(environment.firestoreHost, 'Firestore emulator', LOCAL_FIRESTORE_PORT),
    functions: parseLocalEmulatorAuthority(environment.functionsHost, 'Functions emulator', LOCAL_FUNCTIONS_PORT),
  };
}
