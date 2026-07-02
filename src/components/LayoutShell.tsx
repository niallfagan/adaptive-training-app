/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ReactNode, useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Dumbbell, HeartPulse, History, BookOpen, Settings, Cloud, CloudOff } from 'lucide-react';

export type TabId = 'today' | 'readiness' | 'history' | 'exercises' | 'settings';

interface LayoutShellProps {
  children: ReactNode;
  syncState?: 'synced' | 'saving' | 'offline';
}

export default function LayoutShell({ children, syncState = 'synced' }: LayoutShellProps) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const location = useLocation();
  const currentPath = location.pathname;

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Determine active tab based on active route path
  let activeTab: TabId | '' = '';
  if (currentPath === '/today' || currentPath === '/') {
    activeTab = 'today';
  } else if (currentPath.startsWith('/readiness')) {
    activeTab = 'readiness';
  } else if (currentPath.startsWith('/history')) {
    activeTab = 'history';
  } else if (currentPath.startsWith('/exercises')) {
    activeTab = 'exercises';
  } else if (currentPath.startsWith('/settings')) {
    activeTab = 'settings';
  }

  // Pure login page has no layout wrappers (sidebar/navbar)
  if (currentPath === '/login') {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200 flex items-center justify-center">
        {children}
      </div>
    );
  }

  const navItems = [
    { id: 'today' as TabId, label: 'Today', path: '/today', icon: Dumbbell },
    { id: 'readiness' as TabId, label: 'Readiness', path: '/readiness', icon: HeartPulse },
    { id: 'history' as TabId, label: 'History', path: '/history', icon: History },
    { id: 'exercises' as TabId, label: 'Exercises', path: '/exercises', icon: BookOpen },
    { id: 'settings' as TabId, label: 'Settings', path: '/settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200">
      
      {/* Sidebar Navigation - Desktop view */}
      <aside className="hidden md:flex flex-col w-64 bg-white dark:bg-zinc-900 border-r border-zinc-200 dark:border-zinc-800 flex-shrink-0">
        <div className="p-6 border-b border-zinc-100 dark:border-zinc-800/50 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-900">
              <Dumbbell className="w-4.5 h-4.5" />
            </div>
            <span className="font-bold tracking-tight text-lg text-zinc-900 dark:text-zinc-50">Adaptive Training</span>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <Link
                key={item.id}
                to={item.path}
                className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon className="w-4.5 h-4.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Connectivity Status - Bottom of Desktop Sidebar */}
        <div className="p-4 border-t border-zinc-100 dark:border-zinc-800/50 flex items-center justify-between">
          <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">Connectivity</span>
          <div className="flex items-center space-x-1.5">
            {!isOnline ? (
              <span className="inline-flex items-center space-x-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <CloudOff className="w-3.5 h-3.5" />
                <span>Offline</span>
              </span>
            ) : (
              <span className="inline-flex items-center space-x-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Cloud className="w-3.5 h-3.5" />
                <span>Online</span>
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between px-6 py-4 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 sticky top-0 z-10 transition-colors">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded bg-zinc-900 dark:bg-zinc-100 flex items-center justify-center text-white dark:text-zinc-900">
              <Dumbbell className="w-3.5 h-3.5" />
            </div>
            <span className="font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Adaptive Training</span>
          </div>

          <div className="flex items-center space-x-1">
            {!isOnline ? (
              <div className="flex items-center space-x-1 text-xs font-medium text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 rounded-full border border-amber-100 dark:border-amber-900/40">
                <CloudOff className="w-3 h-3" />
                <span>Offline</span>
              </div>
            ) : (
              <div className="flex items-center space-x-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 rounded-full border border-emerald-100 dark:border-emerald-900/40">
                <Cloud className="w-3 h-3" />
                <span>Online</span>
              </div>
            )}
          </div>
        </header>

        {/* Dynamic Route Stage */}
        <main className="flex-1 p-6 md:p-8 max-w-5xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Tab Navigation - Mobile bottom bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex justify-around items-center px-2 pb-safe-bottom z-10 transition-colors">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <Link
              key={item.id}
              to={item.path}
              className={`flex flex-col items-center justify-center flex-1 h-full py-2 select-none active:scale-95 transition-transform ${
                isActive
                  ? 'text-zinc-950 dark:text-zinc-50'
                  : 'text-zinc-400 dark:text-zinc-500 hover:text-zinc-600 dark:hover:text-zinc-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium mt-1 leading-none">{item.label}</span>
            </Link>
          );
        })}
      </nav>

    </div>
  );
}
