import { useMemo, useState } from 'react';
import { Calendar, Pencil, PlusCircle, Search, Trash2, X } from 'lucide-react';
import type { DailyEntryRecord, Language, WorkCategory } from '../types';
import { formatDisplayDate, formatINR, getTodayISO, t } from '../i18n/translations';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface DailyRegisterScreenProps {
  language: Language;
  entries: DailyEntryRecord[];
  categories: WorkCategory[];
  onEdit: (entry: DailyEntryRecord) => void;
  onDelete: (id: number) => Promise<void>;
  onAddNew: () => void;
}

export function DailyRegisterScreen({
  language,
  entries,
  categories,
  onEdit,
  onDelete,
  onAddNew,
}: DailyRegisterScreenProps) {
  const [dateFilter, setDateFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<DailyEntryRecord | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (dateFilter && e.entry_date !== dateFilter) return false;
      if (categoryFilter !== 'all' && e.category_id !== categoryFilter) return false;
      if (q) {
        const hay = `${e.category_name_en} ${e.category_name_hi} ${e.notes} ${e.entry_date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [entries, dateFilter, categoryFilter, searchQuery]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, e) => {
        acc.qty += e.quantity;
        acc.succ += e.successful_count;
        acc.rej += e.rejected_count;
        acc.pend += e.pending_count;
        acc.fee += e.total_fee;
        acc.cash += e.cash_amount;
        acc.upi += e.upi_amount;
        return acc;
      },
      { qty: 0, succ: 0, rej: 0, pend: 0, fee: 0, cash: 0, upi: 0 }
    );
  }, [filtered]);

  const hasFilters = Boolean(dateFilter || categoryFilter !== 'all' || searchQuery.trim());

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await onDelete(id);
  };

  return (
    <div className="space-y-5">
      {/* Search & Filter Toolbar */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Date Search */}
          <div className="md:col-span-4 relative">
            <label htmlFor="register-date" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'searchDateLabel')}
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="register-date"
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
              <button
                type="button"
                onClick={() => setDateFilter(dateFilter === getTodayISO() ? '' : getTodayISO())}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  dateFilter === getTodayISO()
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {t(language, 'todayDate')}
              </button>
            </div>
          </div>

          {/* Category Filter */}
          <div className="md:col-span-4">
            <label htmlFor="register-category" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'workCategory')}
            </label>
            <select
              id="register-category"
              value={categoryFilter === 'all' ? 'all' : String(categoryFilter)}
              onChange={(e) => setCategoryFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              <option value="all">{t(language, 'allCategories')}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {language === 'hi' ? c.name_hi : c.name_en}
                </option>
              ))}
            </select>
          </div>

          {/* Keyword Search */}
          <div className="md:col-span-4">
            <label htmlFor="register-search" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'navRegister')}
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="register-search"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t(language, 'searchPlaceholder')}
                className="w-full min-h-[44px] pl-9 pr-9 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Filtered Live Totals Strip */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {t(language, 'showingRecords', { count: filtered.length })}
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {t(language, 'qtyShort')}: <strong className="text-slate-900 dark:text-slate-100">{totals.qty}</strong> ({totals.succ}S / {totals.rej}R / {totals.pend}P)
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {t(language, 'totalFees')}: <strong className="text-blue-700 dark:text-blue-400">{formatINR(totals.fee)}</strong>
            </span>
            <span className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {t(language, 'cashShort')}: <strong className="text-slate-900 dark:text-slate-100">{formatINR(totals.cash)}</strong> · {t(language, 'upiShort')}: <strong className="text-slate-900 dark:text-slate-100">{formatINR(totals.upi)}</strong>
            </span>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setDateFilter('');
                setCategoryFilter('all');
                setSearchQuery('');
              }}
              className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
            >
              {t(language, 'clearFilters')}
            </button>
          )}
        </div>
      </section>

      {/* Register Entries */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t(language, 'noMatchingEntries')}
          </p>
          <button
            type="button"
            onClick={onAddNew}
            className="mt-4 min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{t(language, 'addNewEntry')}</span>
          </button>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hidden md:block rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="text-left px-4 py-3">{t(language, 'todayDate')}</th>
                    <th className="text-left px-4 py-3">{t(language, 'categoryCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'qtyCol')}</th>
                    <th className="text-center px-4 py-3">S / R / P</th>
                    <th className="text-right px-4 py-3">{t(language, 'feeCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'cashCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'upiCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'edit')} / {t(language, 'delete')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filtered.map((entry) => {
                    const catName = language === 'hi' ? entry.category_name_hi : entry.category_name_en;
                    return (
                      <tr
                        key={entry.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDisplayDate(entry.entry_date, language)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{catName}</p>
                          {entry.notes && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                              {entry.notes}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {entry.quantity}
                          <span className="block text-[11px] font-normal text-slate-400">
                            × {formatINR(entry.unit_fee)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center font-mono text-xs tabular-nums whitespace-nowrap">
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">{entry.successful_count}</span>
                          {' / '}
                          <span className="text-red-600 dark:text-red-400 font-semibold">{entry.rejected_count}</span>
                          {' / '}
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">{entry.pending_count}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-blue-700 dark:text-blue-400 whitespace-nowrap">
                          {formatINR(entry.total_fee)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatINR(entry.cash_amount)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatINR(entry.upi_amount)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(entry)}
                              aria-label={`${t(language, 'edit')} ${catName}`}
                              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-slate-800 dark:hover:text-blue-400 transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(entry)}
                              aria-label={`${t(language, 'delete')} ${catName}`}
                              className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Touch Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((entry) => {
              const catName = language === 'hi' ? entry.category_name_hi : entry.category_name_en;
              return (
                <article
                  key={entry.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {formatDisplayDate(entry.entry_date, language)}
                      </p>
                      <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                        {catName}
                      </h3>
                    </div>
                    <p className="text-lg font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 shrink-0">
                      {formatINR(entry.total_fee)}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs font-mono tabular-nums">
                    <div>
                      <span className="text-slate-400 block">{t(language, 'qtyShort')}</span>
                      <strong className="text-slate-900 dark:text-slate-100">
                        {entry.quantity} × {formatINR(entry.unit_fee)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block">S / R / P</span>
                      <strong className="text-slate-900 dark:text-slate-100">
                        {entry.successful_count} / {entry.rejected_count} / {entry.pending_count}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 block">
                        {t(language, 'cashShort')} / {t(language, 'upiShort')}
                      </span>
                      <strong className="text-slate-900 dark:text-slate-100">
                        {formatINR(entry.cash_amount)} / {formatINR(entry.upi_amount)}
                      </strong>
                    </div>
                  </div>

                  {entry.notes && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {entry.notes}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => onEdit(entry)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{t(language, 'edit')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(entry)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t(language, 'delete')}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t(language, 'confirmDeleteTitle')}
        body={t(language, 'confirmDeleteBody')}
        confirmLabel={t(language, 'confirmDeleteBtn')}
        cancelLabel={t(language, 'cancel')}
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
