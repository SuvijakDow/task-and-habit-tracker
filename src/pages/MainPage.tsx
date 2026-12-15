import { ComponentType, useState, useEffect, startTransition, lazy, Suspense, useCallback } from 'react';
import {
  Activity,
  ListChecks,
  LogOut,
  Settings,
  TrendingUp,
} from 'lucide-react';
import { useDataRefresh } from '@/context/DataRefreshContext';
import { useLanguage } from '@/context/LanguageContext';

const importTasksPage = () => import('@/pages/TasksPage');
const importHabitsPage = () => import('@/pages/HabitsPage');
const importAnalyticsPage = () => import('@/pages/AnalyticsPage');

const TasksPage = lazy(() => importTasksPage().then((m) => ({ default: m.TasksPage })));
const HabitsPage = lazy(() => importHabitsPage().then((m) => ({ default: m.HabitsPage })));
const AnalyticsPage = lazy(() => importAnalyticsPage().then((m) => ({ default: m.AnalyticsPage })));

type Page = 'tasks' | 'habits' | 'analytics';

export interface MainPageProps {
  profileName: string;
  profilePhoto: string;
  userEmail: string;
  isSigningOut: boolean;
  onOpenSettings: () => void;
  onRequestSignOut: () => void;
}

function PageSkeleton() {
  return (
    <div className="max-w-3xl lg:max-w-6xl xl:max-w-7xl mx-auto px-3 sm:px-6 pt-3.5 sm:pt-4 space-y-5">
      <div className="h-24 sm:h-28 rounded-3xl skeleton-shimmer border border-purple-200/60" />
      <div className="h-14 rounded-2xl skeleton-shimmer border border-purple-100/80" />
      <div className="space-y-3">
        <div className="h-20 rounded-2xl skeleton-shimmer border border-purple-100/80" />
        <div className="h-20 rounded-2xl skeleton-shimmer border border-purple-100/80" />
        <div className="h-20 rounded-2xl skeleton-shimmer border border-purple-100/80" />
      </div>
    </div>
  );
}

export function MainPage({
  profileName,
  profilePhoto,
  userEmail,
  isSigningOut,
  onOpenSettings,
  onRequestSignOut,
}: MainPageProps) {
  const [currentPage, setCurrentPage] = useState<Page>('tasks');
  const [visitedPages, setVisitedPages] = useState<Set<Page>>(() => new Set(['tasks']));
  const { refreshAnalytics } = useDataRefresh();
  const { t, pick } = useLanguage();

  // Prefetch sibling route chunks during browser idle time for 0ms first tab switch
  useEffect(() => {
    const prefetchAll = () => {
      importHabitsPage();
      importAnalyticsPage();
    };
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetchAll, { timeout: 2000 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = globalThis.setTimeout(prefetchAll, 1200);
    return () => globalThis.clearTimeout(timer);
  }, []);

  const prefetchPage = (page: Page) => {
    if (page === 'habits') importHabitsPage();
    else if (page === 'analytics') importAnalyticsPage();
    else importTasksPage();
  };

  const handlePageChange = useCallback(
    (page: Page) => {
      if (page === currentPage) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (page === 'analytics' && visitedPages.has('analytics')) {
        refreshAnalytics();
      }
      startTransition(() => {
        setVisitedPages((prev) => {
          if (prev.has(page)) return prev;
          const next = new Set(prev);
          next.add(page);
          return next;
        });
        setCurrentPage(page);
      });
    },
    [currentPage, visitedPages, refreshAnalytics]
  );

  // Desktop quick tab shortcuts: press 1 (Tasks), 2 (Habits), 3 (Analytics) when not typing or in a modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"], .fixed.inset-0')) return;

      if (e.key === '1') handlePageChange('tasks');
      else if (e.key === '2') handlePageChange('habits');
      else if (e.key === '3') handlePageChange('analytics');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePageChange]);

  const navItems: Array<{
    key: Page;
    label: string;
    mobileLabel: string;
    shortcut: string;
    icon: ComponentType<{ className?: string }>;
  }> = [
    { key: 'tasks', label: t.nav.tasks, mobileLabel: t.nav.tasks, shortcut: '1', icon: ListChecks },
    {
      key: 'habits',
      label: t.nav.habits,
      mobileLabel: t.nav.habitsShort,
      shortcut: '2',
      icon: Activity,
    },
    {
      key: 'analytics',
      label: t.nav.analytics,
      mobileLabel: t.nav.analyticsShort,
      shortcut: '3',
      icon: TrendingUp,
    },
  ];

  const activeNavIndex = Math.max(
    0,
    navItems.findIndex((item) => item.key === currentPage)
  );

  return (
    <div className="min-h-screen">
      {/* Sticky Unified Top Navbar (aligned pixel-for-pixel with max-w-7xl page content) */}
      <header className="app-top-navbar sticky top-0 z-30 bg-gradient-to-r from-[#14082e]/95 via-[#1c0b42]/95 to-[#14082e]/95 backdrop-blur-xl border-b border-purple-500/25 shadow-[0_6px_24px_rgba(20,8,46,0.28)]">
        <div className="relative max-w-3xl lg:max-w-6xl xl:max-w-7xl mx-auto px-3 sm:px-6 h-14 md:h-[60px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Profile Identity (click to open Settings) */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="app-nav-profile-btn min-w-0 flex items-center gap-2.5 text-left group rounded-xl py-1 pr-2 -ml-1 pl-1 hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
            title={pick('Profile & Settings', 'โปรไฟล์ & ตั้งค่า')}
          >
            <div className="p-[2px] rounded-full bg-gradient-to-tr from-purple-500 via-pink-500 to-amber-400 shadow-sm shadow-purple-500/30 shrink-0 group-hover:scale-105 transition-transform">
              {profilePhoto ? (
                <img
                  src={profilePhoto}
                  alt={profileName || 'Profile'}
                  className="app-nav-avatar h-8 w-8 md:h-9 md:w-9 rounded-full border-2 border-[#14082e] object-cover bg-slate-900"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="app-nav-avatar h-8 w-8 md:h-9 md:w-9 rounded-full border-2 border-[#14082e] bg-purple-900 text-purple-100 font-bold flex items-center justify-center text-xs md:text-sm">
                  {(profileName || 'U').charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div className="app-nav-name text-xs sm:text-sm font-bold text-white truncate leading-tight group-hover:text-pink-200 transition-colors">
                {profileName}
              </div>
              <div className="app-nav-email block text-[10px] sm:text-[11px] text-purple-200/70 truncate leading-tight mt-0.5 max-w-[185px] sm:max-w-[200px] lg:max-w-[230px]">
                {userEmail}
              </div>
            </div>
          </button>

          {/* Center (Desktop md+): Integrated Segmented Navigation Tabs with Sliding Pill */}
          <nav
            aria-label="Primary navigation"
            className="app-nav-tabs relative hidden md:grid grid-cols-3 items-center gap-1 p-1 rounded-2xl bg-white/[0.07] border border-white/10 shadow-inner w-full max-w-[420px] lg:max-w-[460px]"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 shadow-md shadow-purple-500/35 border border-white/20 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
              style={{
                width: 'calc((100% - 16px) / 3)',
                transform: `translate3d(calc(${activeNavIndex} * (100% + 4px)), 0, 0)`,
              }}
            />
            {navItems.map((item) => {
              const isActive = currentPage === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  data-sound="switch"
                  onClick={() => handlePageChange(item.key)}
                  onMouseEnter={() => prefetchPage(item.key)}
                  onFocus={() => prefetchPage(item.key)}
                  title={`${item.label} (Shortcut: ${item.shortcut})`}
                  className={`relative z-10 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs lg:text-sm font-bold transition-colors duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 whitespace-nowrap ${
                    isActive
                      ? 'app-nav-tab-active text-white border border-transparent'
                      : 'app-nav-tab text-purple-200/85 hover:text-white hover:bg-white/10 border border-transparent'
                  }`}
                >
                  <item.icon
                    className={`app-nav-tab-icon h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-purple-300/90'}`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right: Settings & Sign Out */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              className="app-nav-action h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 hover:text-white border border-white/15 transition-all flex items-center justify-center shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
              title={t.nav.settings}
              aria-label={t.nav.settings}
            >
              <Settings size={16} />
            </button>

            <button
              type="button"
              onClick={onRequestSignOut}
              disabled={isSigningOut}
              className="app-nav-action app-nav-signout h-9 px-2.5 sm:px-3.5 bg-white/10 hover:bg-rose-500/25 text-purple-100 hover:text-white font-bold rounded-xl border border-white/15 hover:border-rose-400/40 transition-all disabled:opacity-50 text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400"
              title={t.nav.signOut}
              aria-label={t.nav.signOut}
            >
              <LogOut size={15} className="shrink-0" />
              <span className="hidden sm:inline">{t.nav.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Floating Glass Pill Dock (< md) with Sliding Indicator */}
      <nav
        aria-label="Mobile navigation"
        className="mobile-bottom-nav md:hidden fixed inset-x-3 bottom-[max(0.65rem,env(safe-area-inset-bottom))] z-40 max-w-md mx-auto rounded-2xl bg-[#14082e]/95 backdrop-blur-xl border border-purple-400/35 shadow-[0_12px_36px_rgba(15,23,42,0.5)] p-1.5"
      >
        <div className="relative grid grid-cols-3 gap-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 left-0 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-500 shadow-md shadow-purple-600/35 border border-white/20 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              width: 'calc((100% - 8px) / 3)',
              transform: `translate3d(calc(${activeNavIndex} * (100% + 4px)), 0, 0)`,
            }}
          />
          {navItems.map((item) => {
            const isActive = currentPage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                data-sound="switch"
                onClick={() => handlePageChange(item.key)}
                onTouchStart={() => prefetchPage(item.key)}
                className={`relative z-10 min-h-[44px] rounded-xl px-2 py-1.5 text-[11px] font-bold transition-colors duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-400 ${
                  isActive
                    ? 'app-nav-tab-active text-white border border-transparent'
                    : 'app-nav-tab bg-transparent text-purple-100/90 hover:text-white hover:bg-white/10 border border-transparent'
                }`}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className="flex flex-col items-center justify-center gap-0.5">
                  <item.icon
                    className={`app-nav-tab-icon h-4 w-4 ${isActive ? 'text-white' : 'text-purple-200/90'}`}
                  />
                  <span className="leading-none">{item.mobileLabel}</span>
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Page Content */}
      <div className="pt-0.5 pb-24 md:pb-0 md:pt-3">
        <Suspense fallback={<PageSkeleton />}>
          {visitedPages.has('tasks') && (
            <div className={currentPage === 'tasks' ? 'page-enter' : 'hidden'}>
              <TasksPage />
            </div>
          )}
          {visitedPages.has('habits') && (
            <div className={currentPage === 'habits' ? 'page-enter' : 'hidden'}>
              <HabitsPage />
            </div>
          )}
          {visitedPages.has('analytics') && (
            <div className={currentPage === 'analytics' ? 'page-enter' : 'hidden'}>
              <AnalyticsPage />
            </div>
          )}
        </Suspense>
      </div>
    </div>
  );
}
