/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Check,
  Cloud,
  CloudOff,
  Dumbbell,
  HeartPulse,
  History,
  MapPin,
  Menu,
  Settings,
  X,
} from 'lucide-react';

export type TabId = 'today' | 'readiness' | 'history' | 'exercises' | 'locations' | 'settings';

interface LayoutShellProps {
  children: ReactNode;
  syncState?: 'synced' | 'saving' | 'offline';
}

const DRAWER_HISTORY_KEY = 'strengthAiMoreDrawer';

const sidebarItems = [
  { id: 'today' as TabId, label: 'Workout', path: '/today', icon: Dumbbell },
  { id: 'readiness' as TabId, label: 'Check In', path: '/readiness', icon: HeartPulse },
  { id: 'history' as TabId, label: 'History', path: '/history', icon: History },
  { id: 'exercises' as TabId, label: 'Exercises', path: '/exercises', icon: BookOpen },
  { id: 'locations' as TabId, label: 'Locations', path: '/locations', icon: MapPin },
  { id: 'settings' as TabId, label: 'Settings', path: '/settings', icon: Settings },
];

const drawerItems = [
  { id: 'exercises' as TabId, label: 'Exercises', path: '/exercises', icon: BookOpen },
  { id: 'locations' as TabId, label: 'Locations', path: '/locations', icon: MapPin },
  { id: 'history' as TabId, label: 'History', path: '/history', icon: History },
  { id: 'settings' as TabId, label: 'Settings', path: '/settings', icon: Settings },
];

function activeTabForPath(path: string): TabId | '' {
  if (path === '/today' || path === '/') return 'today';
  if (path.startsWith('/readiness')) return 'readiness';
  if (path.startsWith('/history')) return 'history';
  if (path.startsWith('/exercises')) return 'exercises';
  if (path.startsWith('/locations')) return 'locations';
  if (path.startsWith('/settings')) return 'settings';
  return '';
}

export default function LayoutShell({ children }: LayoutShellProps) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [restoreMoreFocus, setRestoreMoreFocus] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const backgroundRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const currentPath = location.pathname;
  const activeTab = activeTabForPath(currentPath);
  const isMoreRoute = ['exercises', 'locations', 'history', 'settings'].includes(activeTab);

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

  const closeDrawer = useCallback((restoreFocus = true) => {
    if (!isDrawerOpen) return;
    setRestoreMoreFocus(restoreFocus);
    if (window.history.state?.[DRAWER_HISTORY_KEY]) {
      window.history.back();
    } else {
      setIsDrawerOpen(false);
    }
  }, [isDrawerOpen]);

  useEffect(() => {
    const handlePopState = () => {
      if (isDrawerOpen) {
        setIsDrawerOpen(false);
        setRestoreMoreFocus(true);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isDrawerOpen]);

  useEffect(() => {
    if (!isDrawerOpen && restoreMoreFocus) {
      setRestoreMoreFocus(false);
      window.requestAnimationFrame(() => moreButtonRef.current?.focus());
    }
  }, [isDrawerOpen, restoreMoreFocus]);

  useEffect(() => {
    if (!backgroundRef.current) return;
    backgroundRef.current.inert = isDrawerOpen;
    return () => {
      if (backgroundRef.current) backgroundRef.current.inert = false;
    };
  }, [isDrawerOpen]);

  useEffect(() => {
    if (!isDrawerOpen) return;
    const drawer = drawerRef.current;
    const focusable = drawer?.querySelectorAll<HTMLElement>(
      'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    );
    focusable?.[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (event.key !== 'Tab' || !focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [closeDrawer, isDrawerOpen]);

  const openDrawer = () => {
    if (isDrawerOpen) {
      closeDrawer();
      return;
    }
    window.history.pushState(
      {...window.history.state, [DRAWER_HISTORY_KEY]: true},
      '',
      window.location.href,
    );
    setIsDrawerOpen(true);
  };

  const selectDrawerDestination = (path: string) => {
    setIsDrawerOpen(false);
    setRestoreMoreFocus(false);
    navigate(path, {replace: Boolean(window.history.state?.[DRAWER_HISTORY_KEY])});
  };

  if (currentPath === '/login') {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors duration-200 flex items-center justify-center">
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 transition-colors duration-200 dark:bg-zinc-950 dark:text-zinc-100">
      <div ref={backgroundRef} data-testid="application-background" className="min-h-screen xl:flex">
        <aside className="hidden w-64 flex-shrink-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 xl:flex">
          <div className="flex items-center justify-between border-b border-zinc-100 p-6 dark:border-zinc-800/50">
            <div className="flex items-center space-x-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                <Dumbbell className="h-4.5 w-4.5" />
              </div>
              <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Strength AI
              </span>
            </div>
          </div>

          <nav className="flex-1 space-y-1 p-4" aria-label="Sidebar navigation">
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <Link
                  key={item.id}
                  to={item.path}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-11 w-full items-center space-x-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-zinc-900 text-white ring-2 ring-zinc-500 ring-offset-2 dark:bg-zinc-100 dark:text-zinc-950 dark:ring-zinc-400 dark:ring-offset-zinc-900'
                      : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800/60 dark:hover:text-zinc-100'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center justify-between border-t border-zinc-100 p-4 dark:border-zinc-800/50">
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Connectivity</span>
            <span className={`inline-flex items-center space-x-1 text-xs font-semibold ${
              isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
            }`}>
              {isOnline ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </span>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col pb-[calc(5rem+env(safe-area-inset-bottom))]">
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4 transition-colors dark:border-zinc-800 dark:bg-zinc-900 xl:hidden">
            <div className="flex items-center space-x-2">
              <div className="flex h-7 w-7 items-center justify-center rounded bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
                <Dumbbell className="h-3.5 w-3.5" />
              </div>
              <span className="font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Strength AI</span>
            </div>
            <div className={`flex items-center space-x-1 rounded-full border px-2 py-1 text-xs font-medium ${
              isOnline
                ? 'border-emerald-100 bg-emerald-50 text-emerald-600 dark:border-emerald-900/40 dark:bg-emerald-950/40 dark:text-emerald-400'
                : 'border-amber-100 bg-amber-50 text-amber-600 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-400'
            }`}>
              {isOnline ? <Cloud className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </div>
          </header>

          <main className="mx-auto w-full max-w-5xl flex-1 p-6 md:p-8">{children}</main>
        </div>
      </div>

      {isDrawerOpen && (
        <>
          <button
            type="button"
            aria-label="Close More menu"
            className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] top-0 z-30 cursor-default bg-zinc-950/40"
            onClick={() => closeDrawer()}
          />
          <aside
            id="more-drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="more-drawer-heading"
            className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] left-0 top-0 z-40 w-[min(20rem,calc(100vw-3rem))] overflow-y-auto border-r border-zinc-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 id="more-drawer-heading" className="text-2xl font-bold tracking-tight">More</h2>
              <button
                type="button"
                aria-label="Close More menu"
                onClick={() => closeDrawer()}
                className="flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav aria-label="More destinations" className="space-y-2">
              {drawerItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => selectDrawerDestination(item.path)}
                    className={`flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left font-semibold transition-colors ${
                      isActive
                        ? 'border-violet-500 bg-violet-50 text-violet-950 ring-1 ring-violet-500 dark:bg-violet-950/40 dark:text-violet-100'
                        : 'border-zinc-200 bg-zinc-50 text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-200 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <Icon className="h-5 w-5 flex-none" />
                    <span className="flex-1">{item.label}</span>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold">
                        <Check className="h-4 w-4" /> Current
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>
        </>
      )}

      <nav
        aria-label="Primary navigation"
        className="fixed inset-x-0 bottom-0 z-50 grid h-[calc(4rem+env(safe-area-inset-bottom))] grid-cols-3 border-t border-zinc-200 bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95"
      >
        <button
          ref={moreButtonRef}
          type="button"
          onClick={openDrawer}
          aria-expanded={isDrawerOpen}
          aria-controls="more-drawer"
          aria-current={isDrawerOpen || isMoreRoute ? 'page' : undefined}
          className={`flex min-h-11 flex-col items-center justify-center rounded-lg px-2 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
            isDrawerOpen || isMoreRoute
              ? 'text-zinc-950 underline decoration-2 underline-offset-4 dark:text-zinc-50'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
        <button
          type="button"
          disabled={isDrawerOpen}
          onClick={() => navigate('/readiness')}
          aria-current={activeTab === 'readiness' ? 'page' : undefined}
          className={`flex min-h-11 flex-col items-center justify-center rounded-lg px-2 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:pointer-events-none disabled:opacity-40 ${
            activeTab === 'readiness'
              ? 'text-zinc-950 underline decoration-2 underline-offset-4 dark:text-zinc-50'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <HeartPulse className="h-5 w-5" />
          <span>Check In</span>
        </button>
        <button
          type="button"
          disabled={isDrawerOpen}
          onClick={() => navigate('/today')}
          aria-current={activeTab === 'today' ? 'page' : undefined}
          className={`flex min-h-11 flex-col items-center justify-center rounded-lg px-2 py-1 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 disabled:pointer-events-none disabled:opacity-40 ${
            activeTab === 'today'
              ? 'text-zinc-950 underline decoration-2 underline-offset-4 dark:text-zinc-50'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Dumbbell className="h-5 w-5" />
          <span>Workout</span>
        </button>
      </nav>
    </div>
  );
}
