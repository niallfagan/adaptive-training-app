/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import LayoutShell from './components/LayoutShell';
import TodayView from './components/TodayView';
import ReadinessView from './components/ReadinessView';
import HistoryView from './components/HistoryView';
import ExercisesView from './components/ExercisesView';
import LocationsView from './components/LocationsView';
import SettingsView from './components/SettingsView';
import LoginView from './components/LoginView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './context/AuthContext';
import { db } from './firebase';
import { WorkoutRecord } from './types';
import { getLocalDateString, isActionableWorkoutStatus } from './utils/workoutNavigation';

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

function DefaultDestination() {
  const { authState, user } = useAuth();
  const location = useLocation();
  const [destination, setDestination] = useState<'/today' | '/readiness' | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authState !== 'authorized' || !user) return;

    let cancelled = false;
    setDestination(null);
    setError(null);

    const resolveDestination = async () => {
      try {
        const workoutsRef = collection(db, 'users', user.uid, 'workouts');
        const todayWorkouts = await getDocs(query(
          workoutsRef,
          where('workoutDate', '==', getLocalDateString()),
        ));
        const hasActionableWorkout = todayWorkouts.docs.some((workoutDoc) =>
          isActionableWorkoutStatus((workoutDoc.data() as WorkoutRecord).workoutStatus),
        );

        if (!cancelled) {
          setDestination(hasActionableWorkout ? '/today' : '/readiness');
        }
      } catch (err) {
        console.error('Failed to resolve the initial destination:', err);
        if (!cancelled) {
          setError('Unable to load today\'s workout. Check your connection and reload to continue.');
        }
      }
    };

    void resolveDestination();
    return () => {
      cancelled = true;
    };
  }, [authState, user]);

  if (authState === 'initializing' || (authState === 'authorized' && !user)) {
    return <NeutralLoader message="Loading today’s training destination..." />;
  }

  if (authState !== 'authorized') {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (error) {
    return <NeutralLoader message={error} />;
  }

  if (!destination) {
    return <NeutralLoader message="Loading today’s training destination..." />;
  }

  return <Navigate to={destination} replace />;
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
        <Route
          path="/locations"
          element={
            <ProtectedRoute>
              <LocationsView />
            </ProtectedRoute>
          }
        />

        {/* The base URL resolves after today's authenticated workout state loads. */}
        <Route path="/" element={<DefaultDestination />} />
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
