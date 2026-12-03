import {
  ArrowRight,
  BarChart3,
  BookOpenText,
  CheckCircle2,
  Clock3,
  DatabaseBackup,
  IndianRupee,
  PlusCircle,
  XCircle,
} from 'lucide-react';
import type {
  AppSettings,
  DailyEntryRecord,
  DashboardSummary,
  Language,
  ScreenId,
  WorkCategory,
} from '../types';
import { formatDisplayDate, formatINR, t } from '../i18n/translations';

interface DashboardScreenProps {
  language: Language;
  settings: AppSettings;
  summary: DashboardSummary;
  todayEntries: DailyEntryRecord[];
  categories: WorkCategory[];
  onNavigate: (screen: ScreenId) => void;
  onEditEntry: (entry: DailyEntryRecord) => void;
}

export function DashboardScreen({
  language,
  settings,
  summary,
  todayEntries,
  categories,
  onNavigate,
  onEditEntry,
}: DashboardScreenProps) {
  const feeByCode = new Map(categories.map((c) => [c.code, c.default_fee]));

  const categoryCards = [
    {
      label: t(language, 'enrolments'),
      count: summary.enrolments,
      rate: feeByCode.get('enrolment') ?? 75,
    },
    {
      label: t(language, 'aadhaarUpdates'),
      count: summary.aadhaarUpdates,
      rate: feeByCode.get('aadhaar_update') ?? 125,
    },
    {
      label: t(language, 'mobileUpdates'),
      count: summary.mobileUpdates,
      rate: feeByCode.get('mobile_update') ?? 75,
    },
    {
      label: t(language, 'newAadhaar'),
      count: summary.newAadhaar,
      rate: feeByCode.get('new_aadhaar') ?? 0,
    },
  ];

  const diff = summary.totalCollected - summary.totalFees;

  return (
    <div className="space-y-6">
      {/* Primary Focal Anchor: Today's Financial & Collection Hero */}
      <section className="rounded-2xl bg-[#1D4ED8] text-white p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div>
            <p className="text-xs font-medium text-blue-100">
              {settings.center_name} · {formatDisplayDate(summary.date, language)}
            </p>
            <p className="mt-2 text-sm text-blue-100">{t(language, 'totalFees')}</p>
            <p className="mt-0.5 text-3xl sm:text-4xl font-bold font-mono tabular-nums tracking-tight text-white">
              {formatINR(summary.totalFees)}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6 pt-4 md:pt-0 border-t md:border-t-0 md:border-l border-white/15 md:pl-6">
            <div>
              <p className="text-xs text-blue-100">{t(language, 'cashCollection')}</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-white">
                {formatINR(summary.cashCollection)}
              </p>
            </div>
            <div>
              <p className="text-xs text-blue-100">{t(language, 'upiCollection')}</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-white">
                {formatINR(summary.upiCollection)}
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-xs text-blue-100">{t(language, 'totalCollected')}</p>
              <p className="mt-1 text-xl font-bold font-mono tabular-nums text-white">
                {formatINR(summary.totalCollected)}
              </p>
              {diff !== 0 && (
                <p className="text-xs text-blue-100/90 mt-0.5 font-mono tabular-nums">
                  {diff > 0 ? `+${formatINR(diff)}` : formatINR(diff)}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-blue-100/90">
            {t(language, 'offlineNotice')} · {summary.entriesCount} {t(language, 'recentTodayEntries').toLowerCase()}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('add-entry')}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-blue-800 hover:bg-blue-50 text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t(language, 'addNewEntry')}</span>
          </button>
        </div>
      </section>

      {/* Today's Application Status Metrics */}
      <section aria-labelledby="today-status-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="today-status-heading" className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t(language, 'todayOverview')}
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {formatDisplayDate(summary.date, language)}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t(language, 'totalApplications')}
            </p>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {summary.totalApplications}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(language, 'successful')}
              </p>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {summary.successful}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(language, 'rejected')}
              </p>
              <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400">
              {summary.rejected}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {t(language, 'pending')}
              </p>
              <Clock3 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            </div>
            <p className="mt-2 text-3xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {summary.pending}
            </p>
          </div>
        </div>
      </section>

      {/* Work by Category Breakdown */}
      <section aria-labelledby="category-breakdown-heading">
        <div className="flex items-center justify-between mb-3">
          <h2 id="category-breakdown-heading" className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t(language, 'categoryBreakdown')}
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('fee-settings')}
            className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
          >
            {t(language, 'navFeeSettings')}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {categoryCards.map((card) => (
            <div
              key={card.label}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5"
            >
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {card.label}
              </p>
              <p className="mt-2 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-blue-800 dark:text-blue-300">
                {card.count}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {card.rate === 0 ? `₹0 · ${t(language, 'freeLabel')}` : `${formatINR(card.rate)} / ${t(language, 'applicationsShort')}`}
              </p>
            </div>
          ))}
        </div>
        {summary.otherWork > 0 && (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {t(language, 'otherWork')}: <span className="font-mono font-semibold">{summary.otherWork}</span>
          </p>
        )}
      </section>

      {/* Quick Shortcuts + Today's Entries */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Entries List */}
        <section className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'recentTodayEntries')}
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
            >
              <span>{t(language, 'viewFullRegister')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayEntries.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {t(language, 'noEntriesToday')}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('add-entry')}
                className="mt-4 min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{t(language, 'logFirstToday')}</span>
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayEntries.map((entry) => {
                const catName = language === 'hi' ? entry.category_name_hi : entry.category_name_en;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onEditEntry(entry)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {catName}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {entry.quantity} × {formatINR(entry.unit_fee)} ·{' '}
                        <span className="text-emerald-700 dark:text-emerald-400">{entry.successful_count}S</span> /{' '}
                        <span className="text-red-600 dark:text-red-400">{entry.rejected_count}R</span> /{' '}
                        <span className="text-amber-600 dark:text-amber-400">{entry.pending_count}P</span>
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatINR(entry.total_fee)}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {t(language, 'cashShort')} {formatINR(entry.cash_amount)} · {t(language, 'upiShort')} {formatINR(entry.upi_amount)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Quick Actions Panel */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
              {t(language, 'quickActions')}
            </h2>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <BarChart3 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  {t(language, 'navReports')}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <BookOpenText className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  {t(language, 'navRegister')}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('fee-settings')}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <IndianRupee className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  {t(language, 'navFeeSettings')}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('backup')}
                className="w-full min-h-[48px] flex items-center justify-between px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3">
                  <DatabaseBackup className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  {t(language, 'navBackup')}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>

          <p className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {t(language, 'privacyBanner')}
          </p>
        </section>
      </div>
    </div>
  );
}
