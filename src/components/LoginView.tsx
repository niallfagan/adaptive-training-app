/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ShieldAlert, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isLocalFirebaseMode } from '../firebase';

export default function LoginView() {
  const { authState, signInWithGoogle, signInLocally, error, unauthorizedEmail, clearError } = useAuth();

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (e) {
      console.error('Sign-in trigger error:', e);
    }
  };

  const handleLocalSignIn = async () => {
    await signInLocally();
  };

  return (
    <div className="min-h-[75vh] flex flex-col justify-center items-center px-4">
      <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-3xl p-8 shadow-xl space-y-8">
        
        {/* Brand Header */}
        <div className="text-center space-y-3">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-zinc-950 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-950 shadow-md">
            {/* Minimalist vector barbell or dumbbell */}
            <svg 
              className="w-8 h-8" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24" 
              xmlns="http://www.w3.org/2000/svg"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3.75 12h16.5M3 12a1 1 0 100-2 1 1 0 000 2zm18 0a1 1 0 100-2 1 1 0 000 2zM6 8v8M18 8v8M9 6v12M15 6v12" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
            Strength AI
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Conditioning Cycles & Readiness Tracking
          </p>
        </div>

        {/* State displays */}
        {authState === 'unauthorized' && unauthorizedEmail && (
          <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-2xl p-4 space-y-2">
            <div className="flex items-start space-x-2.5">
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-red-900 dark:text-red-200">
                  Access Restricted
                </h4>
                <p className="text-xs text-red-700 dark:text-red-300 mt-1 leading-relaxed">
                  This training system is strictly authorized for <strong className="font-semibold text-red-950 dark:text-red-100">njfagan@gmail.com</strong> only.
                </p>
                <p className="text-xs text-red-600 dark:text-red-400 mt-1.5 font-mono">
                  Signed in as: {unauthorizedEmail}
                </p>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-2xl p-4 space-y-2">
            <div className="flex items-start space-x-2.5">
              <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h4 className="text-sm font-semibold text-amber-950 dark:text-amber-200">
                  Authentication Error
                </h4>
                <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 leading-relaxed">
                  {error}
                </p>
                <button
                  onClick={clearError}
                  className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline mt-2.5 block"
                >
                  Dismiss Error
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Action Button */}
        <div className="space-y-4">
          {isLocalFirebaseMode && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-center dark:border-emerald-900 dark:bg-emerald-950/30" data-testid="local-isolation-banner">
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">Production-isolated local test mode</p>
            </div>
          )}
          <button
            onClick={isLocalFirebaseMode ? handleLocalSignIn : handleSignIn}
            data-testid={isLocalFirebaseMode ? 'local-sign-in' : 'google-sign-in'}
            disabled={authState === 'initializing'}
            className="w-full flex items-center justify-center space-x-3 py-3.5 bg-zinc-950 dark:bg-zinc-50 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:bg-zinc-100 disabled:dark:bg-zinc-850 text-white dark:text-zinc-950 disabled:text-zinc-400 rounded-2xl font-semibold transition-all shadow-md active:scale-[0.985] duration-200 cursor-pointer disabled:cursor-not-allowed"
          >
            {authState === 'initializing' ? (
              <div className="flex items-center space-x-2">
                <svg className="animate-spin h-5 w-5 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span>Authenticating...</span>
              </div>
            ) : (
              <>
                {/* Clean Google SVG icon */}
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 6.09l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                <span>{isLocalFirebaseMode ? 'Sign in with synthetic local user' : 'Sign in with Google'}</span>
              </>
            )}
          </button>
        </div>

        <div className="text-center pt-2 border-t border-zinc-100 dark:border-zinc-800/60">
          <p className="text-xs text-zinc-400 dark:text-zinc-500 leading-relaxed">
            Authorized admin credentials and verified email verification is required to establish database access.
          </p>
        </div>
      </div>
    </div>
  );
}
