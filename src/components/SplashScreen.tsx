import { motion } from 'motion/react';
import type { Language } from '../types';
import { t } from '../i18n/translations';

interface SplashScreenProps {
  language: Language;
  error?: string | null;
  onRetry?: () => void;
}

export function BrandEmblem({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#1D4ED8" />
      <rect x="6" y="6" width="52" height="52" rx="12" stroke="white" strokeOpacity="0.22" strokeWidth="1.5" />
      <path
        d="M20 43L29.5 19H34.5L44 43H38.6L36.5 37.2H27.5L25.4 43H20ZM29.1 32.8H34.9L32 24.4L29.1 32.8Z"
        fill="white"
      />
      <rect x="20" y="47" width="24" height="3" rx="1.5" fill="#93C5FD" />
    </svg>
  );
}

export function SplashScreen({ language, error, onRetry }: SplashScreenProps) {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#1D4ED8] text-white px-6">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col items-center text-center max-w-sm"
      >
        <div className="p-3 rounded-3xl bg-white/12 mb-6 shadow-xl shadow-blue-950/20">
          <BrandEmblem className="w-16 h-16" />
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-white">
          {t(language, 'appName')}
        </h1>
        <p className="mt-2 text-sm text-blue-100">
          {t(language, 'appTagline')}
        </p>

        {error ? (
          <div className="mt-8 w-full rounded-2xl bg-white/10 p-4 text-left border border-white/20">
            <p className="text-sm text-red-100">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-3 w-full py-2.5 px-4 rounded-xl bg-white text-blue-700 font-semibold text-sm hover:bg-blue-50 transition-colors cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-center gap-3">
            <div className="w-40 h-1.5 rounded-full bg-white/20 overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
                className="w-1/2 h-full rounded-full bg-white"
              />
            </div>
            <p className="text-xs text-blue-100/90">{t(language, 'splashLoading')}</p>
          </div>
        )}
      </motion.div>
    </div>
  );
}
