import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Delete, KeyRound, LockKeyhole, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import type { Language } from '../types';
import { t } from '../i18n/translations';
import { BrandEmblem } from './SplashScreen';

interface PinLoginScreenProps {
  language: Language;
  centerName: string;
  centerCode: string;
  operatorName: string;
  onVerify: (pin: string) => Promise<boolean>;
  onResetPin: (newPin: string) => Promise<void>;
  onToggleLanguage: () => void;
}

export function PinLoginScreen({
  language,
  centerName,
  centerCode,
  operatorName,
  onVerify,
  onResetPin,
  onToggleLanguage,
}: PinLoginScreenProps) {
  const [mode, setMode] = useState<'login' | 'forgot' | 'confirm-default'>('login');
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [checking, setChecking] = useState(false);

  // Forgot PIN form state
  const [enteredCode, setEnteredCode] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const attemptVerify = useCallback(
    async (candidate: string) => {
      setChecking(true);
      try {
        const ok = await onVerify(candidate);
        if (!ok) {
          setError(true);
          setTimeout(() => {
            setPin('');
            setError(false);
          }, 550);
        }
      } finally {
        setChecking(false);
      }
    },
    [onVerify]
  );

  const appendDigit = useCallback(
    (digit: string) => {
      if (checking) return;
      setError(false);
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + digit;
        if (next.length === 4) {
          void attemptVerify(next);
        }
        return next;
      });
    },
    [attemptVerify, checking]
  );

  const handleBackspace = useCallback(() => {
    if (checking) return;
    setError(false);
    setPin((prev) => prev.slice(0, -1));
  }, [checking]);

  const handleClear = useCallback(() => {
    if (checking) return;
    setError(false);
    setPin('');
  }, [checking]);

  useEffect(() => {
    if (mode !== 'login') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        handleBackspace();
      } else if (e.key === 'Escape') {
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, appendDigit, handleBackspace, handleClear]);

  const handleOpenForgot = () => {
    setPin('');
    setError(false);
    setEnteredCode('');
    setNewPin('');
    setConfirmPin('');
    setRecoveryError(null);
    setMode('forgot');
  };

  const handleRecoverySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    if (enteredCode.trim().toLowerCase() !== centerCode.trim().toLowerCase()) {
      setRecoveryError(t(language, 'forgotPinWrongCode'));
      return;
    }
    if (!/^\d{4}$/.test(newPin)) {
      setRecoveryError(t(language, 'pinInvalidFormat'));
      return;
    }
    if (newPin !== confirmPin) {
      setRecoveryError(t(language, 'pinMismatchError'));
      return;
    }

    setResetting(true);
    try {
      await onResetPin(newPin);
    } finally {
      setResetting(false);
    }
  };

  const handleResetToDefault = async () => {
    setResetting(true);
    try {
      await onResetPin('1234');
    } finally {
      setResetting(false);
    }
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] dark:bg-[#0B1120] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3 min-w-0">
            <BrandEmblem className="w-10 h-10 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {t(language, 'appName')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {centerName} · {operatorName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleLanguage}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {language === 'en' ? 'हिंदी' : 'English'}
          </button>
        </div>

        {mode === 'login' && (
          <>
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 mb-3">
                <LockKeyhole className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {t(language, 'pinTitle')}
              </h1>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {t(language, 'pinSubtitle')}
              </p>
            </div>

            {/* PIN Indicators */}
            <motion.div
              animate={error ? { x: [-8, 8, -6, 6, 0] } : { x: 0 }}
              transition={{ duration: 0.35 }}
              className="flex items-center justify-center gap-4 mb-3"
              aria-label="PIN entry progress"
            >
              {[0, 1, 2, 3].map((idx) => {
                const filled = pin.length > idx;
                return (
                  <div
                    key={idx}
                    className={`w-12 h-12 rounded-2xl border-2 flex items-center justify-center transition-colors ${
                      error
                        ? 'border-red-500 bg-red-50 dark:bg-red-950/40'
                        : filled
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50'
                    }`}
                  >
                    <span
                      className={`w-3.5 h-3.5 rounded-full transition-transform ${
                        error
                          ? 'bg-red-600 scale-100'
                          : filled
                          ? 'bg-blue-700 dark:bg-blue-400 scale-100'
                          : 'bg-transparent scale-0'
                      }`}
                    />
                  </div>
                );
              })}
            </motion.div>

            <div className="h-6 text-center mb-4">
              {error ? (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {t(language, 'pinWrong')}
                </p>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(language, 'pinDefaultHint')}
                </p>
              )}
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto">
              {digits.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => appendDigit(d)}
                  disabled={checking}
                  className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 hover:bg-blue-50 hover:border-blue-300 dark:hover:bg-slate-700 active:scale-95 transition-all cursor-pointer"
                >
                  {d}
                </button>
              ))}

              <button
                type="button"
                onClick={handleClear}
                disabled={checking}
                className="h-14 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
              >
                {t(language, 'pinClear')}
              </button>

              <button
                type="button"
                onClick={() => appendDigit('0')}
                disabled={checking}
                className="h-14 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 hover:bg-blue-50 hover:border-blue-300 dark:hover:bg-slate-700 active:scale-95 transition-all cursor-pointer"
              >
                0
              </button>

              <button
                type="button"
                onClick={handleBackspace}
                disabled={checking}
                aria-label="Backspace"
                className="h-14 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
              >
                <Delete className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 text-center">
              <button
                type="button"
                onClick={handleOpenForgot}
                className="min-h-[40px] px-3 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                {t(language, 'forgotPinBtn')}
              </button>
            </div>
          </>
        )}

        {mode === 'forgot' && (
          <div>
            <div className="text-center mb-5">
              <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 mb-3">
                <KeyRound className="w-5 h-5" />
              </div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {t(language, 'forgotPinTitle')}
              </h1>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {t(language, 'forgotPinSubtitle')}
              </p>
            </div>

            <form onSubmit={handleRecoverySubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="forgot-center-code"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  {t(language, 'forgotPinCenterCodeLabel')}
                </label>
                <input
                  id="forgot-center-code"
                  type="text"
                  required
                  value={enteredCode}
                  onChange={(e) => {
                    setEnteredCode(e.target.value);
                    setRecoveryError(null);
                  }}
                  placeholder={t(language, 'forgotPinCenterCodePlaceholder')}
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="forgot-new-pin"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {t(language, 'newPinLabel')}
                  </label>
                  <input
                    id="forgot-new-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={newPin}
                    onChange={(e) => {
                      setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setRecoveryError(null);
                    }}
                    placeholder="••••"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="forgot-confirm-pin"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1"
                  >
                    {t(language, 'confirmPinLabel')}
                  </label>
                  <input
                    id="forgot-confirm-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={confirmPin}
                    onChange={(e) => {
                      setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                      setRecoveryError(null);
                    }}
                    placeholder="••••"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tracking-widest text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              </div>

              {recoveryError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {recoveryError}
                </p>
              )}

              <button
                type="submit"
                disabled={resetting}
                className="w-full min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {t(language, 'forgotPinSaveBtn')}
              </button>
            </form>

            <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('confirm-default')}
                className="min-h-[38px] text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
              >
                {t(language, 'forgotPinOrDefault')}
              </button>

              <button
                type="button"
                onClick={() => setMode('login')}
                className="min-h-[40px] inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t(language, 'forgotPinBackBtn')}</span>
              </button>
            </div>
          </div>
        )}

        {mode === 'confirm-default' && (
          <div className="text-center space-y-4">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
              <RotateCcw className="w-5 h-5" />
            </div>

            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                {t(language, 'forgotPinConfirmDefaultTitle')}
              </h1>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {t(language, 'forgotPinConfirmDefaultDesc')}
              </p>
            </div>

            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleResetToDefault()}
                className="w-full min-h-[46px] rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {t(language, 'forgotPinConfirmDefaultBtn')}
              </button>

              <button
                type="button"
                disabled={resetting}
                onClick={() => setMode('forgot')}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {t(language, 'cancel')}
              </button>
            </div>
          </div>
        )}

        <p className="mt-5 text-center text-xs text-slate-400 dark:text-slate-500">
          {t(language, 'offlineNotice')}
        </p>
      </div>
    </div>
  );
}
