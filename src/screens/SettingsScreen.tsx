import { useState, type FormEvent } from 'react';
import { Check, Lock, Moon, ShieldCheck, Sun, Trash2 } from 'lucide-react';
import type { AppSettings, Language, ThemeMode } from '../types';
import { t } from '../i18n/translations';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SettingsScreenProps {
  language: Language;
  theme: ThemeMode;
  settings: AppSettings;
  onUpdateProfile: (operatorName: string, centerName: string, centerCode: string) => Promise<void>;
  onChangeLanguage: (lang: Language) => Promise<void>;
  onChangeTheme: (mode: ThemeMode) => Promise<void>;
  onTogglePinEnabled: (enabled: boolean) => Promise<void>;
  onChangePin: (currentPin: string, newPin: string) => Promise<'ok' | 'wrong_current'>;
  onClearAllEntries: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function SettingsScreen({
  language,
  theme,
  settings,
  onUpdateProfile,
  onChangeLanguage,
  onChangeTheme,
  onTogglePinEnabled,
  onChangePin,
  onClearAllEntries,
  onNotify,
}: SettingsScreenProps) {
  const [operatorName, setOperatorName] = useState(settings.operator_name);
  const [centerName, setCenterName] = useState(settings.center_name);
  const [centerCode, setCenterCode] = useState(settings.center_code);

  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [clearModalOpen, setClearModalOpen] = useState(false);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    await onUpdateProfile(
      operatorName.trim() || 'Operator',
      centerName.trim() || 'Aadhaar Seva Desk',
      centerCode.trim() || 'ASK-01'
    );
    onNotify(t(language, 'profileSavedToast'));
  };

  const handleUpdatePin = async (e: FormEvent) => {
    e.preventDefault();
    setPinError(null);
    if (!/^\d{4}$/.test(newPin)) {
      setPinError(t(language, 'pinInvalidFormat'));
      return;
    }
    if (newPin !== confirmPin) {
      setPinError(t(language, 'pinMismatchError'));
      return;
    }

    const result = await onChangePin(currentPin, newPin);
    if (result === 'wrong_current') {
      setPinError(t(language, 'pinCurrentWrong'));
      return;
    }

    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    onNotify(t(language, 'pinUpdatedToast'));
  };

  const handleConfirmClear = async () => {
    setClearModalOpen(false);
    await onClearAllEntries();
    onNotify(t(language, 'clearSuccessToast'));
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Language & Appearance */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'languageTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t(language, 'languageDesc')}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void onChangeLanguage('en')}
                className={`min-h-[46px] px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  language === 'en'
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => void onChangeLanguage('hi')}
                className={`min-h-[46px] px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  language === 'hi'
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                हिंदी (Hindi)
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'themeTitle')}
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void onChangeTheme('light')}
                className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Sun className="w-4 h-4" />
                <span>{t(language, 'lightMode')}</span>
              </button>
              <button
                type="button"
                onClick={() => void onChangeTheme('dark')}
                className={`min-h-[46px] inline-flex items-center justify-center gap-2 px-4 rounded-xl border text-sm font-semibold transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-blue-700 border-blue-700 text-white'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                <Moon className="w-4 h-4" />
                <span>{t(language, 'darkMode')}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Center Profile */}
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t(language, 'centerProfileTitle')}
          </h2>

          <div>
            <label htmlFor="set-operator" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'operatorNameLabel')}
            </label>
            <input
              id="set-operator"
              type="text"
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="set-center" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'centerNameLabel')}
            </label>
            <input
              id="set-center"
              type="text"
              value={centerName}
              onChange={(e) => setCenterName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="set-code" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'centerCodeLabel')}
            </label>
            <input
              id="set-code"
              type="text"
              value={centerCode}
              onChange={(e) => setCenterCode(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{t(language, 'saveProfileBtn')}</span>
            </button>
          </div>
        </form>
      </div>

      {/* PIN Lock & Change PIN */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {t(language, 'securityTitle')}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t(language, 'enablePinLock')}
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.pin_enabled}
            onClick={() => void onTogglePinEnabled(!settings.pin_enabled)}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              settings.pin_enabled ? 'bg-blue-700' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                settings.pin_enabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <form onSubmit={handleUpdatePin} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
            {t(language, 'changePinTitle')}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="pin-current" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {t(language, 'currentPinLabel')}
              </label>
              <input
                id="pin-current"
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={currentPin}
                onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="pin-new" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {t(language, 'newPinLabel')}
              </label>
              <input
                id="pin-new"
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label htmlFor="pin-confirm" className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                {t(language, 'confirmPinLabel')}
              </label>
              <input
                id="pin-confirm"
                type="password"
                inputMode="numeric"
                maxLength={4}
                required
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {pinError && (
            <p className="text-xs font-semibold text-red-600 dark:text-red-400">{pinError}</p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-700 hover:bg-slate-800 dark:hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {t(language, 'updatePinBtn')}
            </button>
          </div>
        </form>
      </section>

      {/* Privacy Guarantee & Local Data Clear */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'privacyGuaranteeTitle')}
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {t(language, 'privacyGuaranteeBody')}
            </p>
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'dataManagementTitle')}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {t(language, 'confirmClearBody')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setClearModalOpen(true)}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-red-300 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t(language, 'clearAllEntriesBtn')}</span>
          </button>
        </section>
      </div>

      <ConfirmDialog
        open={clearModalOpen}
        title={t(language, 'confirmClearTitle')}
        body={t(language, 'confirmClearBody')}
        confirmLabel={t(language, 'clearAllEntriesBtn')}
        cancelLabel={t(language, 'cancel')}
        destructive
        onConfirm={() => void handleConfirmClear()}
        onCancel={() => setClearModalOpen(false)}
      />
    </div>
  );
}
