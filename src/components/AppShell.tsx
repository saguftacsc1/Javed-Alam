import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpenText,
  DatabaseBackup,
  IndianRupee,
  LayoutDashboard,
  Lock,
  MessageSquareText,
  Moon,
  MoreHorizontal,
  PlusCircle,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type { AppSettings, Language, ScreenId, ThemeMode } from '../types';
import { t, type TranslationKey } from '../i18n/translations';
import { BrandEmblem } from './SplashScreen';

interface AppShellProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  language: Language;
  theme: ThemeMode;
  settings: AppSettings;
  onToggleLanguage: () => void;
  onToggleTheme: () => void;
  onLockApp: () => void;
  toastMessage: string | null;
  children: ReactNode;
}

interface NavItem {
  id: ScreenId;
  labelKey: TranslationKey;
  icon: typeof LayoutDashboard;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
  { id: 'add-entry', labelKey: 'navAddEntry', icon: PlusCircle },
  { id: 'register', labelKey: 'navRegister', icon: BookOpenText },
  { id: 'reports', labelKey: 'navReports', icon: BarChart3 },
  { id: 'fee-settings', labelKey: 'navFeeSettings', icon: IndianRupee },
  { id: 'backup', labelKey: 'navBackup', icon: DatabaseBackup },
  { id: 'assistant', labelKey: 'navAssistant', icon: MessageSquareText },
  { id: 'settings', labelKey: 'navSettings', icon: Settings },
];

const MOBILE_PRIMARY_TABS: NavItem[] = [
  { id: 'dashboard', labelKey: 'navDashboard', icon: LayoutDashboard },
  { id: 'add-entry', labelKey: 'navAddEntry', icon: PlusCircle },
  { id: 'register', labelKey: 'navRegister', icon: BookOpenText },
  { id: 'reports', labelKey: 'navReports', icon: BarChart3 },
];

const MOBILE_MORE_ITEMS: NavItem[] = [
  { id: 'fee-settings', labelKey: 'navFeeSettings', icon: IndianRupee },
  { id: 'backup', labelKey: 'navBackup', icon: DatabaseBackup },
  { id: 'assistant', labelKey: 'navAssistant', icon: MessageSquareText },
  { id: 'settings', labelKey: 'navSettings', icon: Settings },
];

const SCREEN_TITLES: Record<ScreenId, TranslationKey> = {
  dashboard: 'navDashboard',
  'add-entry': 'addEntryTitle',
  register: 'registerTitle',
  reports: 'reportsTitle',
  'fee-settings': 'feeSettingsTitle',
  backup: 'backupTitle',
  settings: 'settingsTitle',
  assistant: 'assistantTitle',
};

export function AppShell({
  activeScreen,
  onNavigate,
  language,
  theme,
  settings,
  onToggleLanguage,
  onToggleTheme,
  onLockApp,
  toastMessage,
  children,
}: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreActive = MOBILE_MORE_ITEMS.some((i) => i.id === activeScreen);

  const handleSelectScreen = (screen: ScreenId) => {
    setMoreOpen(false);
    onNavigate(screen);
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar Navigation */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <BrandEmblem className="w-9 h-9 shrink-0" />
          <div className="min-w-0">
            <span className="block text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {t(language, 'appName')}
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400 truncate">
              {settings.center_code} · {settings.operator_name}
            </span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Main navigation">
          {ALL_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectScreen(item.id)}
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-700 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate">{t(language, item.labelKey)}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              {language === 'en' ? 'हिंदी में बदलें' : 'Switch to English'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t(language, 'lightMode') : t(language, 'darkMode')}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          {settings.pin_enabled && (
            <button
              type="button"
              onClick={onLockApp}
              className="w-full min-h-[40px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{t(language, 'lockApp')}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top App Bar */}
        <header className="sticky top-0 z-20 h-14 lg:h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden shrink-0">
              <BrandEmblem className="w-8 h-8" />
            </div>
            <h1 className="text-base lg:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {t(language, SCREEN_TITLES[activeScreen])}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLanguage}
              className="lg:hidden min-h-[40px] px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
            >
              {language === 'en' ? 'हिंदी' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? t(language, 'lightMode') : t(language, 'darkMode')}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {activeScreen !== 'add-entry' && (
              <button
                type="button"
                onClick={() => handleSelectScreen('add-entry')}
                className="hidden sm:inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{t(language, 'addNewEntry')}</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Page Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Android-Style Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        aria-label="Mobile bottom navigation"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {MOBILE_PRIMARY_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeScreen === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectScreen(tab.id)}
                className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-semibold tracking-tight truncate max-w-[68px]">
                  {t(language, tab.labelKey)}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
              isMoreActive || moreOpen
                ? 'text-blue-700 dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" strokeWidth={isMoreActive ? 2.4 : 1.9} />
            <span className="text-[11px] font-semibold tracking-tight">
              {t(language, 'navMore')}
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 flex items-end bg-slate-950/50 backdrop-blur-xs"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 p-5 pb-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {t(language, 'appName')}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {settings.center_name} · {settings.center_code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {MOBILE_MORE_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectScreen(item.id)}
                    className={`min-h-[56px] flex items-center gap-3 p-3.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-700 border-blue-700 text-white'
                        : 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span className="text-sm font-semibold truncate">
                      {t(language, item.labelKey)}
                    </span>
                  </button>
                );
              })}
            </div>

            {settings.pin_enabled && (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onLockApp();
                }}
                className="mt-4 w-full min-h-[48px] flex items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{t(language, 'lockApp')}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Toast Feedback Banner */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] px-4 py-3 rounded-2xl bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium shadow-xl text-center"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
