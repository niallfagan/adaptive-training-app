"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertSafeFunctionsEmulatorEnvironment = assertSafeFunctionsEmulatorEnvironment;
const DEMO_PROJECT_ID = 'demo-strength-ai-local';
function normalizeAuthority(value, label, port) {
    if (!value || /\s|[\\/@?#]/.test(value) || value.includes('://')) {
        throw new Error(`${label} must be a host-only loopback authority.`);
    }
    let parsed;
    try {
        parsed = new URL(`http://${value}`);
    }
    catch {
        throw new Error(`${label} must be a valid host and port authority.`);
    }
    if (parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash ||
        (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') ||
        !parsed.port || Number(parsed.port) !== port || parsed.host !== `${parsed.hostname}:${port}`) {
        throw new Error(`${label} must use only loopback and exact port ${port}.`);
    }
    return `${parsed.hostname}:${port}`;
}
function assertSafeFunctionsEmulatorEnvironment(environment) {
    const isEmulator = environment.FUNCTIONS_EMULATOR === 'true' || Boolean(environment.FIREBASE_AUTH_EMULATOR_HOST ||
        environment.FIRESTORE_EMULATOR_HOST ||
        environment.FIREBASE_FUNCTIONS_EMULATOR_HOST);
    if (!isEmulator)
        return;
    const projectId = environment.GCLOUD_PROJECT || environment.GOOGLE_CLOUD_PROJECT;
    if (projectId !== DEMO_PROJECT_ID)
        throw new Error('Functions emulator requires the dedicated demo project.');
    environment.FIREBASE_AUTH_EMULATOR_HOST = normalizeAuthority(environment.FIREBASE_AUTH_EMULATOR_HOST, 'Auth emulator', 9099);
    environment.FIRESTORE_EMULATOR_HOST = normalizeAuthority(environment.FIRESTORE_EMULATOR_HOST, 'Firestore emulator', 8080);
    if (environment.FIREBASE_FUNCTIONS_EMULATOR_HOST) {
        environment.FIREBASE_FUNCTIONS_EMULATOR_HOST = normalizeAuthority(environment.FIREBASE_FUNCTIONS_EMULATOR_HOST, 'Functions emulator', 5001);
    }
}
//# sourceMappingURL=localEmulatorSafety.js.map