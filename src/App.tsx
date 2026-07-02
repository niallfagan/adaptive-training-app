/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import LayoutShell from './components/LayoutShell';
import TodayView from './components/TodayView';
import ReadinessView from './components/ReadinessView';
import HistoryView from './components/HistoryView';
import ExercisesView from './components/ExercisesView';
import SettingsView from './components/SettingsView';
import LoginView from './components/LoginView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';

function NeutralLoader({ message }: { message: string }) {
  return (
    <div className="min-h-screen flex flex-col justify-center items-center bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      <div className="flex flex-col items-center space-y-4">
        <div className="relative">
          <div className="w-12 h-12 rounded-full border-4 border-zinc-200 dark:border-zinc-800 animate-pulse"></div>
          <div className="absolute top-0 left-0 w-12 h-12 rounded-full border-t-4 border-zinc-950 dark:border-zinc-50 animate-spin"></div>
        </div>
        <span className="text-sm font-semibold tracking-wide text-zinc-500 dark:text-zinc-400">
          {message}
        </span>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { authState } = useAuth();
  const location = useLocation();

  if (authState === 'initializing') {
    return <NeutralLoader message="Resuming secure training session..." />;
  }

  if (authState !== 'authorized') {
    // Save intended destination
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { authState } = useAuth();
  const location = useLocation();
  const destination = location.state?.from?.pathname || '/today';

  if (authState === 'initializing') {
    return <NeutralLoader message="Establishing secure training session..." />;
  }

  if (authState === 'authorized') {
    return <Navigate to={destination} replace />;
  }

  return <>{children}</>;
}

function AppContent() {
  const { user, logOut } = useAuth();

  // Perform immediate layout theme checks
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const root = document.documentElement;
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      root.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, []);

  return (
    <LayoutShell>
      <Routes>
        <Route 
          path="/login" 
          element={
            <PublicRoute>
              <LoginView />
            </PublicRoute>
          } 
        />
        
        <Route 
          path="/today" 
          element={
            <ProtectedRoute>
              <TodayView />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/readiness" 
          element={
            <ProtectedRoute>
              <ReadinessView />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/history" 
          element={
            <ProtectedRoute>
              <HistoryView />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/exercises" 
          element={
            <ProtectedRoute>
              <ExercisesView />
            </ProtectedRoute>
          } 
        />
        <Route 
          path="/settings" 
          element={
            <ProtectedRoute>
              <SettingsView 
                userEmail={user?.email || undefined} 
                onSignOut={logOut} 
              />
            </ProtectedRoute>
          } 
        />

        {/* Redirect / and any unmatched route */}
        <Route path="/" element={<Navigate to="/today" replace />} />
        <Route path="*" element={<Navigate to="/today" replace />} />
      </Routes>
    </LayoutShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
