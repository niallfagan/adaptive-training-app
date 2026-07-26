/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  GoogleAuthProvider, 
  signInWithEmailAndPassword,
  User 
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, handleFirestoreError, isLocalFirebaseMode, OperationType } from '../firebase';

export type AuthState = 
  | 'initializing' 
  | 'signed-out' 
  | 'authorized' 
  | 'unauthorized' 
  | 'error';

export interface AuthContextType {
  authState: AuthState;
  user: User | null;
  error: string | null;
  unauthorizedEmail: string | null;
  signInWithGoogle: () => Promise<void>;
  signInLocally: () => Promise<void>;
  logOut: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTHORIZED_EMAIL = 'njfagan@gmail.com';

async function initializeUserProfile(user: User) {
  const userRef = doc(db, 'users', user.uid);
  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        userId: user.uid,
        email: user.email,
        displayName: user.displayName || null,
        schemaVersion: '3.0',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(userRef, {
        displayName: user.displayName || null,
        schemaVersion: '3.0',
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
  } catch (err) {
    console.error('Failed to initialize user profile in Firestore:', err);
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authState, setAuthState] = useState<AuthState>('initializing');
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unauthorizedEmail, setUnauthorizedEmail] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        if (firebaseUser.email === AUTHORIZED_EMAIL && firebaseUser.emailVerified) {
          try {
            await initializeUserProfile(firebaseUser);
            setUser(firebaseUser);
            setError(null);
            setUnauthorizedEmail(null);
            setAuthState('authorized');
          } catch (err: any) {
            console.error('Error in onAuthStateChanged profile init:', err);
            setError('Auth established, but profile initialization failed. Check Firestore rules/connection.');
            setAuthState('error');
          }
        } else {
          // Immediately sign out any unauthorized account
          const email = firebaseUser.email;
          setUnauthorizedEmail(email);
          setAuthState('unauthorized');
          setUser(null);
          try {
            await signOut(auth);
          } catch (signOutErr) {
            console.error('Error signing out unauthorized session:', signOutErr);
          }
        }
      } else {
        setUser(null);
        // Retain 'unauthorized' or 'error' display if user was just kicked out
        setAuthState((prev) => 
          prev === 'unauthorized' || prev === 'error' ? prev : 'signed-out'
        );
      }
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setError(null);
    setUnauthorizedEmail(null);
    setAuthState('initializing');

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({
      prompt: 'select_account',
    });

    try {
      const result = await signInWithPopup(auth, provider);
      const signedInUser = result.user;

      if (signedInUser.email === AUTHORIZED_EMAIL && signedInUser.emailVerified) {
        await initializeUserProfile(signedInUser);
        setUser(signedInUser);
        setError(null);
        setUnauthorizedEmail(null);
        setAuthState('authorized');
      } else {
        const email = signedInUser.email;
        setUnauthorizedEmail(email);
        setAuthState('unauthorized');
        setUser(null);
        await signOut(auth);
      }
    } catch (err: any) {
      console.error('Sign-in with Google failed:', err);
      let friendlyMsg = 'An unexpected authentication error occurred. Please try again.';

      if (err.code === 'auth/popup-closed-by-user') {
        friendlyMsg = 'The Google sign-in window was closed before completing. Please try again.';
      } else if (err.code === 'auth/popup-blocked') {
        friendlyMsg = 'The sign-in popup was blocked by your browser. Please allow popups and try again.';
      } else if (err.code === 'auth/network-request-failed') {
        friendlyMsg = 'A network error occurred. Please check your internet connection and try again.';
      } else if (err.code === 'auth/unauthorized-domain') {
        friendlyMsg = 'This domain is not authorized for Google Sign-In in Firebase. Please add this domain to authorized domains.';
      } else if (err.code === 'auth/operation-not-allowed') {
        friendlyMsg = 'Google Sign-In is not enabled in the Firebase Auth console. Please enable it.';
      } else if (err.code === 'auth/invalid-api-key') {
        friendlyMsg = 'Invalid Firebase configuration / API key. Check firebase-applet-config.json.';
      } else if (err.message && err.message.includes('permission-denied')) {
        friendlyMsg = 'Database access denied during profile initialization. Please deploy Firestore rules.';
      }

      setError(friendlyMsg);
      setUser(null);
      setAuthState('error');
    }
  };

  const signInLocally = async () => {
    if (!isLocalFirebaseMode) throw new Error('Synthetic sign-in is available only in guarded local Firebase mode.');
    setError(null);
    setAuthState('initializing');
    try {
      await signInWithEmailAndPassword(auth, AUTHORIZED_EMAIL, 'local-emulator-only');
    } catch (err) {
      console.error('Synthetic emulator sign-in failed:', err);
      setError('Local emulator authentication failed. Reset the local test stack and retry.');
      setAuthState('error');
    }
  };

  const logOut = async () => {
    try {
      setAuthState('initializing');
      await signOut(auth);
      setUser(null);
      setUnauthorizedEmail(null);
      setError(null);
      setAuthState('signed-out');
    } catch (err) {
      console.error('Sign-out error:', err);
      setError('An error occurred during sign-out.');
      setAuthState('error');
    }
  };

  const clearError = () => {
    setError(null);
    setAuthState((prev) => prev === 'error' ? 'signed-out' : prev);
  };

  return (
    <AuthContext.Provider value={{
      authState,
      user,
      error,
      unauthorizedEmail,
      signInWithGoogle,
      signInLocally,
      logOut,
      clearError
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
