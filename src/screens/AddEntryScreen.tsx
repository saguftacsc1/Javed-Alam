import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Calculator, Check, Minus, Plus, ShieldAlert } from 'lucide-react';
import type {
  DailyEntryRecord,
  DashboardSummary,
  EntryInput,
  Language,
  WorkCategory,
} from '../types';
import {
  containsSensitivePII,
  formatINR,
  getTodayISO,
  t,
} from '../i18n/translations';

interface AddEntryScreenProps {
  language: Language;
  categories: WorkCategory[];
  todaySummary: DashboardSummary;
  editingEntry: DailyEntryRecord | null;
  onSave: (input: EntryInput, editId?: number) => Promise<void>;
  onCancel: () => void;
}

export function AddEntryScreen({
  language,
  categories,
  todaySummary,
  editingEntry,
  onSave,
  onCancel,
}: AddEntryScreenProps) {
  const firstCat = categories[0];

  const [entryDate, setEntryDate] = useState(editingEntry?.entry_date || getTodayISO());
  const [categoryId, setCategoryId] = useState<number>(
    editingEntry?.category_id ?? firstCat?.id ?? 1
  );
  const [unitFee, setUnitFee] = useState<number>(
    editingEntry ? editingEntry.unit_fee : firstCat?.default_fee ?? 75
  );
  const [quantity, setQuantity] = useState<number>(editingEntry?.quantity ?? 1);
  const [successfulCount, setSuccessfulCount] = useState<number>(
    editingEntry?.successful_count ?? 1
  );
  const [rejectedCount, setRejectedCount] = useState<number>(
    editingEntry?.rejected_count ?? 0
  );
  const [pendingCount, setPendingCount] = useState<number>(
    editingEntry?.pending_count ?? 0
  );
  const [cashAmount, setCashAmount] = useState<number>(
    editingEntry ? editingEntry.cash_amount : firstCat?.default_fee ?? 75
  );
  const [upiAmount, setUpiAmount] = useState<number>(editingEntry?.upi_amount ?? 0);
  const [notes, setNotes] = useState<string>(editingEntry?.notes ?? '');
  const [submitting, setSubmitting] = useState(false);

  // Sync when switching to/from edit mode
  useEffect(() => {
    if (editingEntry) {
      setEntryDate(editingEntry.entry_date);
      setCategoryId(editingEntry.category_id);
      setUnitFee(editingEntry.unit_fee);
      setQuantity(editingEntry.quantity);
      setSuccessfulCount(editingEntry.successful_count);
      setRejectedCount(editingEntry.rejected_count);
      setPendingCount(editingEntry.pending_count);
      setCashAmount(editingEntry.cash_amount);
      setUpiAmount(editingEntry.upi_amount);
      setNotes(editingEntry.notes);
    } else if (categories.length > 0) {
      const def = categories[0];
      setEntryDate(getTodayISO());
      setCategoryId(def.id);
      setUnitFee(def.default_fee);
      setQuantity(1);
      setSuccessfulCount(1);
      setRejectedCount(0);
      setPendingCount(0);
      setCashAmount(def.default_fee);
      setUpiAmount(0);
      setNotes('');
    }
  }, [editingEntry, categories]);

  const totalFee = Math.round(Math.max(0, quantity) * Math.max(0, unitFee) * 100) / 100;
  const statusSum = successfulCount + rejectedCount + pendingCount;
  const statusOverflow = statusSum > quantity;
  const unassigned = Math.max(0, quantity - statusSum);
  const totalCollected = Math.round((cashAmount + upiAmount) * 100) / 100;
  const collectionDiff = Math.round((totalCollected - totalFee) * 100) / 100;
  const hasPiiViolation = containsSensitivePII(notes);

  const handleCategorySelect = (cat: WorkCategory) => {
    setCategoryId(cat.id);
    setUnitFee(cat.default_fee);
    const nextTotal = Math.round(quantity * cat.default_fee * 100) / 100;
    if (upiAmount === 0) {
      setCashAmount(nextTotal);
    } else if (cashAmount === 0) {
      setUpiAmount(nextTotal);
    } else {
      setCashAmount(nextTotal);
      setUpiAmount(0);
    }
  };

  const handleQuantityChange = (nextQtyRaw: number) => {
    const nextQty = Math.max(1, Math.floor(nextQtyRaw) || 1);
    const prevQty = quantity;
    setQuantity(nextQty);

    // Keep successful synced smoothly if user had all marked successful
    if (successfulCount === prevQty && rejectedCount === 0 && pendingCount === 0) {
      setSuccessfulCount(nextQty);
    }

    const nextTotal = Math.round(nextQty * unitFee * 100) / 100;
    if (upiAmount === 0) {
      setCashAmount(nextTotal);
    } else if (cashAmount === 0) {
      setUpiAmount(nextTotal);
    }
  };

  const handleUnitFeeChange = (nextFeeRaw: number) => {
    const nextFee = Math.max(0, Number(nextFeeRaw) || 0);
    setUnitFee(nextFee);
    const nextTotal = Math.round(quantity * nextFee * 100) / 100;
    if (upiAmount === 0) {
      setCashAmount(nextTotal);
    } else if (cashAmount === 0) {
      setUpiAmount(nextTotal);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (statusOverflow || hasPiiViolation || quantity < 1) return;

    setSubmitting(true);
    try {
      await onSave(
        {
          entry_date: entryDate,
          category_id: categoryId,
          quantity,
          unit_fee: unitFee,
          successful_count: successfulCount,
          rejected_count: rejectedCount,
          pending_count: pendingCount,
          cash_amount: cashAmount,
          upi_amount: upiAmount,
          notes,
        },
        editingEntry?.id
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {editingEntry ? t(language, 'editEntryTitle') : t(language, 'addEntryTitle')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t(language, 'autoFeeFormula')}
            </p>
          </div>
          <div>
            <label htmlFor="entry-date" className="sr-only">
              {t(language, 'entryDate')}
            </label>
            <input
              id="entry-date"
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              required
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Category Selection */}
        <div>
          <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2.5">
            {t(language, 'workCategory')}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {categories.map((cat) => {
              const selected = cat.id === categoryId;
              const name = language === 'hi' ? cat.name_hi : cat.name_en;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategorySelect(cat)}
                  className={`min-h-[56px] px-4 py-3 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-700 border-blue-700 text-white'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-blue-400'
                  }`}
                >
                  <span className="text-sm font-semibold truncate">{name}</span>
                  <span
                    className={`text-sm font-mono font-bold tabular-nums shrink-0 ${
                      selected ? 'text-blue-100' : 'text-blue-700 dark:text-blue-400'
                    }`}
                  >
                    {cat.default_fee === 0 ? `₹0 (${t(language, 'freeLabel')})` : formatINR(cat.default_fee)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Quantity & Unit Fee */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="entry-quantity"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
            >
              {t(language, 'quantityLabel')}
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleQuantityChange(quantity - 1)}
                aria-label="Decrease quantity"
                className="min-h-[48px] min-w-[48px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <input
                id="entry-quantity"
                type="number"
                min={1}
                step={1}
                value={quantity}
                onChange={(e) => handleQuantityChange(Number(e.target.value))}
                required
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-center text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={() => handleQuantityChange(quantity + 1)}
                aria-label="Increase quantity"
                className="min-h-[48px] min-w-[48px] rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="entry-unit-fee"
              className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2"
            >
              {t(language, 'unitFeeLabel')}
            </label>
            <input
              id="entry-unit-fee"
              type="number"
              min={0}
              step={1}
              value={unitFee}
              onChange={(e) => handleUnitFeeChange(Number(e.target.value))}
              required
              className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        {/* Automatic Fee Calculation Strip */}
        <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Calculator className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
            <div>
              <p className="text-xs font-medium text-blue-800 dark:text-blue-300">
                {t(language, 'autoFeeFormula')}
              </p>
              <p className="text-sm font-mono font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                {quantity} × {formatINR(unitFee)} = {formatINR(totalFee)}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-blue-800 dark:text-blue-300">
              {t(language, 'calculatedTotalFee')}
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-blue-800 dark:text-blue-200">
              {formatINR(totalFee)}
            </p>
          </div>
        </div>

        {/* Status Counts Breakdown */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {t(language, 'statusBreakdown')}
            </label>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {statusSum} / {quantity}
              {unassigned > 0 ? ` (${unassigned} ${t(language, 'unassignedCount')})` : ''}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="status-successful"
                className="block text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5"
              >
                {t(language, 'successful')}
              </label>
              <input
                id="status-successful"
                type="number"
                min={0}
                value={successfulCount}
                onChange={(e) => setSuccessfulCount(Math.max(0, Math.floor(Number(e.target.value)) || 0))}
                className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="status-rejected"
                className="block text-xs font-semibold text-red-600 dark:text-red-400 mb-1.5"
              >
                {t(language, 'rejected')}
              </label>
              <input
                id="status-rejected"
                type="number"
                min={0}
                value={rejectedCount}
                onChange={(e) => setRejectedCount(Math.max(0, Math.floor(Number(e.target.value)) || 0))}
                className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-red-600"
              />
            </div>

            <div>
              <label
                htmlFor="status-pending"
                className="block text-xs font-semibold text-amber-600 dark:text-amber-400 mb-1.5"
              >
                {t(language, 'pending')}
              </label>
              <input
                id="status-pending"
                type="number"
                min={0}
                value={pendingCount}
                onChange={(e) => setPendingCount(Math.max(0, Math.floor(Number(e.target.value)) || 0))}
                className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
            </div>
          </div>

          {statusOverflow ? (
            <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {t(language, 'statusOverflowError', { sum: statusSum, qty: quantity })}
              </span>
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {t(language, 'statusHelper')}
            </p>
          )}
        </div>

        {/* Cash & UPI Payment Collection */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <label className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {t(language, 'paymentDetails')}
            </label>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCashAmount(totalFee);
                  setUpiAmount(0);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {t(language, 'fillCashFull')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCashAmount(0);
                  setUpiAmount(totalFee);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {t(language, 'fillUpiFull')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const half = Math.floor(totalFee / 2);
                  setCashAmount(half);
                  setUpiAmount(totalFee - half);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                {t(language, 'splitHalf')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cash-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                {t(language, 'cashLabel')}
              </label>
              <input
                id="cash-input"
                type="number"
                min={0}
                step="any"
                value={cashAmount}
                onChange={(e) => setCashAmount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="upi-input"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5"
              >
                {t(language, 'upiLabel')}
              </label>
              <input
                id="upi-input"
                type="number"
                min={0}
                step="any"
                value={upiAmount}
                onChange={(e) => setUpiAmount(Math.max(0, Number(e.target.value) || 0))}
                className="w-full min-h-[48px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {t(language, 'totalCollected')}:{' '}
              <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatINR(totalCollected)}
              </strong>
            </span>
            <span
              className={`font-semibold font-mono tabular-nums ${
                collectionDiff === 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : collectionDiff < 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-blue-700 dark:text-blue-400'
              }`}
            >
              {collectionDiff === 0
                ? t(language, 'collectionMatch')
                : collectionDiff < 0
                ? t(language, 'collectionShort', { diff: Math.abs(collectionDiff) })
                : t(language, 'collectionExcess', { diff: collectionDiff })}
            </span>
          </div>
        </div>

        {/* Optional Remark with PII Guard */}
        <div>
          <label
            htmlFor="entry-notes"
            className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
          >
            {t(language, 'notesLabel')}
          </label>
          <input
            id="entry-notes"
            type="text"
            maxLength={140}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t(language, 'notesPlaceholder')}
            className="w-full min-h-[46px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          {hasPiiViolation && (
            <div className="mt-2 flex items-center gap-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{t(language, 'privacyBlockedError')}</span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[48px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {t(language, 'cancel')}
          </button>
          <button
            type="submit"
            disabled={submitting || statusOverflow || hasPiiViolation}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{editingEntry ? t(language, 'updateEntry') : t(language, 'saveEntry')}</span>
          </button>
        </div>
      </form>

      {/* Side Live Running Totals Card */}
      <aside className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t(language, 'todayRunningTotals')}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
            {todaySummary.date}
          </p>
        </div>

        <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">{t(language, 'totalApplications')}</span>
            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {todaySummary.totalApplications}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">{t(language, 'successful')}</span>
            <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {todaySummary.successful}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">{t(language, 'rejected')}</span>
            <span className="font-mono font-semibold tabular-nums text-red-600 dark:text-red-400">
              {todaySummary.rejected}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">{t(language, 'pending')}</span>
            <span className="font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
              {todaySummary.pending}
            </span>
          </div>
        </div>

        <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">{t(language, 'totalFees')}</span>
            <span className="font-mono font-bold tabular-nums text-blue-700 dark:text-blue-400">
              {formatINR(todaySummary.totalFees)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">{t(language, 'cashCollection')}</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(todaySummary.cashCollection)}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-600 dark:text-slate-400">{t(language, 'upiCollection')}</span>
            <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(todaySummary.upiCollection)}
            </span>
          </div>
        </div>

        <p className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {t(language, 'privacyBanner')}
        </p>
      </aside>
    </div>
  );
}
