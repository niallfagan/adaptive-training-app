/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { Moon, Sun, ShieldAlert, LogOut, Database, Layers, ChevronDown, ChevronUp } from 'lucide-react';
import TrainingLocationsSettings from './TrainingLocationsSettings';
import TestWorkoutAdmin from './TestWorkoutAdmin';

interface SettingsViewProps {
  onSignOut?: () => void;
  userEmail?: string;
}

export default function SettingsView({ onSignOut, userEmail }: SettingsViewProps) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return 'dark'; // Default to modern dark mode
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };


  // Developer & Admin Tools Expandable State
  const [devToolsExpanded, setDevToolsExpanded] = useState(false);

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Settings</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Configure application preferences and view schema configurations.
        </p>
      </div>

      {/* User Information */}
      {userEmail && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm space-y-2">
          <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Account</h3>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-base font-medium text-zinc-950 dark:text-zinc-50">{userEmail}</p>
              <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Authorized User Account</p>
            </div>
            {onSignOut && (
              <button
                onClick={onSignOut}
                className="flex items-center space-x-2 px-3 py-1.5 border border-zinc-200 dark:border-zinc-800 text-red-600 dark:text-red-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-xl transition-colors text-sm font-medium"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Theme Preference */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">Appearance</h3>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-base font-medium text-zinc-900 dark:text-zinc-50">Color Theme</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">Toggle between light or dark display interface</p>
          </div>
          <button
            onClick={toggleTheme}
            className="flex items-center space-x-2 px-4 py-2 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-900 dark:text-zinc-50 rounded-xl transition-colors font-medium text-sm"
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-4 h-4" />
                <span>Dark Theme</span>
              </>
            ) : (
              <>
                <Sun className="w-4 h-4 text-amber-500" />
                <span>Light Theme</span>
              </>
            )}
          </button>
        </div>
      </div>

      <TrainingLocationsSettings />

      {/* App Versions */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm space-y-4">
        <h3 className="text-sm font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">System Metadata</h3>
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2">
            <span className="text-sm text-zinc-500 dark:text-zinc-400">PWA Build Version</span>
            <span className="text-sm font-mono text-zinc-900 dark:text-zinc-50 font-medium">1.0.0 (Slice 1)</span>
          </div>
          <div className="flex items-center justify-between border-b border-zinc-100 dark:border-zinc-800/60 pb-2">
            <span className="text-sm text-zinc-500 dark:text-zinc-400">Database Engine</span>
            <span className="text-sm text-zinc-900 dark:text-zinc-50 font-medium flex items-center space-x-1.5">
              <Database className="w-4 h-4 text-orange-500" />
              <span>Cloud Firestore</span>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-zinc-500 dark:text-zinc-400">Data Schema Version</span>
            <span className="text-sm font-mono text-zinc-900 dark:text-zinc-50 font-medium flex items-center space-x-1">
              <Layers className="w-4 h-4 text-blue-500" />
              <span>3.0 (Catalog v1.1)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Developer & Admin Tools */}
      {userEmail === 'njfagan@gmail.com' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
          {/* Collapsible Header */}
          <button
            onClick={() => setDevToolsExpanded(!devToolsExpanded)}
            className="w-full flex items-center justify-between p-5 bg-zinc-50 hover:bg-zinc-100/70 dark:bg-zinc-900 dark:hover:bg-zinc-850 border-b border-zinc-150 dark:border-zinc-800 transition-colors cursor-pointer text-left"
          >
            <div className="flex items-center space-x-2.5">
              <ShieldAlert className="w-5 h-5 text-amber-500 shrink-0" />
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Developer & Admin Tools
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                  Exclusive administration utilities for authorized maintenance.
                </p>
              </div>
            </div>
            {devToolsExpanded ? (
              <ChevronUp className="w-5 h-5 text-zinc-500" />
            ) : (
              <ChevronDown className="w-5 h-5 text-zinc-500" />
            )}
          </button>

          {devToolsExpanded && (
            <div className="p-5 space-y-8 divide-y divide-zinc-200 dark:divide-zinc-800">

              <TestWorkoutAdmin />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
