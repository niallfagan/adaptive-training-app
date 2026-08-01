/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { connectFirestoreEmulator } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import firebaseConfig from './firebase-applet-config.json';
import {
  assertSafeLocalFirebaseEnvironment,
  LOCAL_FIREBASE_PROJECT_ID,
  ValidatedLocalFirebaseEnvironment,
} from './localFirebaseSafety';

const viteEnvironment = (import.meta.env ?? {}) as ImportMetaEnv;
export const isLocalFirebaseMode = viteEnvironment.VITE_LOCAL_FIREBASE_MODE === 'true';
const activeFirebaseConfig = isLocalFirebaseMode
  ? {...firebaseConfig, projectId: LOCAL_FIREBASE_PROJECT_ID, authDomain: `${LOCAL_FIREBASE_PROJECT_ID}.firebaseapp.com`}
  : firebaseConfig;

let localFirebaseRouting: ValidatedLocalFirebaseEnvironment | null = null;
if (isLocalFirebaseMode) {
  localFirebaseRouting = assertSafeLocalFirebaseEnvironment({
    enabled: true,
    projectId: activeFirebaseConfig.projectId,
    hostname: window.location.hostname,
    authHost: viteEnvironment.VITE_FIREBASE_AUTH_EMULATOR_HOST || '',
    firestoreHost: viteEnvironment.VITE_FIRESTORE_EMULATOR_HOST || '',
    functionsHost: viteEnvironment.VITE_FIREBASE_FUNCTIONS_EMULATOR_HOST || '',
  });
}

const app = initializeApp(activeFirebaseConfig);

// Initialize Cloud Firestore with real-time synchronization and offline persistence
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || '(default)');
export const auth = getAuth(app);
export const functions = getFunctions(app, 'us-central1');

if (localFirebaseRouting) {
  connectAuthEmulator(auth, localFirebaseRouting.auth.origin, {disableWarnings: true});
  connectFirestoreEmulator(db, localFirebaseRouting.firestore.hostname, localFirebaseRouting.firestore.port);
  connectFunctionsEmulator(functions, localFirebaseRouting.functions.hostname, localFirebaseRouting.functions.port);
  console.info(`Local Firebase isolation active for ${LOCAL_FIREBASE_PROJECT_ID}; Auth, Firestore, and Functions are loopback-only (${localFirebaseRouting.functions.authority}).`);
}

// Strict diagnostic operations error handling
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error Detailed Info: ', JSON.stringify(errInfo, null, 2));
  throw new Error(JSON.stringify(errInfo));
}
