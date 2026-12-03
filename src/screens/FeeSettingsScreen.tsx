import { useState, type FormEvent } from 'react';
import { Check, Plus, RotateCcw, Trash2 } from 'lucide-react';
import type { Language, WorkCategory } from '../types';
import { formatINR, t } from '../i18n/translations';

interface FeeSettingsScreenProps {
  language: Language;
  categories: WorkCategory[];
  onUpdateFee: (id: number, newFee: number) => Promise<void>;
  onAddCategory: (nameEn: string, nameHi: string, fee: number) => Promise<void>;
  onDeleteCategory: (id: number) => Promise<void>;
  onResetDefaults: () => Promise<void>;
}

export function FeeSettingsScreen({
  language,
  categories,
  onUpdateFee,
  onAddCategory,
  onDeleteCategory,
  onResetDefaults,
}: FeeSettingsScreenProps) {
  const [draftFees, setDraftFees] = useState<Record<number, string>>({});
  const [newNameEn, setNewNameEn] = useState('');
  const [newNameHi, setNewNameHi] = useState('');
  const [newFee, setNewFee] = useState('50');
  const [adding, setAdding] = useState(false);

  const getFeeDisplay = (cat: WorkCategory): string => {
    return draftFees[cat.id] !== undefined ? draftFees[cat.id] : String(cat.default_fee);
  };

  const handleSaveRow = async (cat: WorkCategory) => {
    const raw = draftFees[cat.id];
    const parsed = raw !== undefined ? Math.max(0, Number(raw) || 0) : cat.default_fee;
    await onUpdateFee(cat.id, parsed);
    setDraftFees((prev) => {
      const next = { ...prev };
      delete next[cat.id];
      return next;
    });
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newNameEn.trim()) return;
    setAdding(true);
    try {
      await onAddCategory(
        newNameEn.trim(),
        newNameHi.trim() || newNameEn.trim(),
        Math.max(0, Number(newFee) || 0)
      );
      setNewNameEn('');
      setNewNameHi('');
      setNewFee('50');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Existing Categories Fee Editor */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'feeSettingsTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t(language, 'feeSettingsSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onResetDefaults()}
            className="min-h-[40px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t(language, 'resetDefaultFees')}</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {categories.map((cat) => {
            const currentVal = getFeeDisplay(cat);
            const dirty = draftFees[cat.id] !== undefined && Number(currentVal) !== cat.default_fee;
            return (
              <div
                key={cat.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {language === 'hi' ? cat.name_hi : cat.name_en}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {language === 'hi' ? cat.name_en : cat.name_hi} ·{' '}
                    {cat.is_system
                      ? t(language, 'systemCategoryLabel')
                      : t(language, 'customCategoryLabel')}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono font-bold text-slate-400">
                      ₹
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      aria-label={`${cat.name_en} fee`}
                      value={currentVal}
                      onChange={(e) =>
                        setDraftFees((prev) => ({ ...prev, [cat.id]: e.target.value }))
                      }
                      className="w-28 min-h-[44px] pl-7 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSaveRow(cat)}
                    disabled={!dirty}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
                      dirty
                        ? 'bg-blue-700 hover:bg-blue-800 text-white cursor-pointer'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t(language, 'saveChanges')}</span>
                  </button>

                  {!cat.is_system && (
                    <button
                      type="button"
                      onClick={() => void onDeleteCategory(cat.id)}
                      aria-label={`${t(language, 'deleteCategory')} ${cat.name_en}`}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Example Formula Preview */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 font-mono">
          {categories.slice(0, 4).map((c, idx) => (
            <span key={c.id}>
              {idx > 0 ? ' · ' : ''}
              {language === 'hi' ? c.name_hi : c.name_en}: {formatINR(c.default_fee)}
            </span>
          ))}
        </div>
      </section>

      {/* Add Custom Category Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {t(language, 'addCategoryBtn')}
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="cat-en" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'categoryNameEn')}
            </label>
            <input
              id="cat-en"
              type="text"
              required
              value={newNameEn}
              onChange={(e) => setNewNameEn(e.target.value)}
              placeholder="e.g. PVC Card Order"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="cat-hi" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'categoryNameHi')}
            </label>
            <input
              id="cat-hi"
              type="text"
              value={newNameHi}
              onChange={(e) => setNewNameHi(e.target.value)}
              placeholder="जैसे: पीवीसी कार्ड ऑर्डर"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="cat-fee" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'defaultFeeLabel')}
            </label>
            <input
              id="cat-fee"
              type="number"
              min={0}
              step={1}
              required
              value={newFee}
              onChange={(e) => setNewFee(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={adding || !newNameEn.trim()}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t(language, 'addCategoryBtn')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
