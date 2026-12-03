import { useRef, useState, type ChangeEvent } from 'react';
import { Database, Download, FileJson, History, Upload } from 'lucide-react';
import type { BackupHistoryRecord, Language } from '../types';
import { t } from '../i18n/translations';
import {
  exportJsonBackup,
  exportSqliteBackup,
  getDbStats,
  restoreFromJsonSnapshot,
  restoreFromSqliteBytes,
} from '../db/sqliteEngine';
import { triggerFileDownload } from '../utils/exporters';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface BackupRestoreScreenProps {
  language: Language;
  history: BackupHistoryRecord[];
  dataVersion: number;
  onDataChanged: () => void;
  onNotify: (msg: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BackupRestoreScreen({
  language,
  history,
  dataVersion,
  onDataChanged,
  onNotify,
}: BackupRestoreScreenProps) {
  void dataVersion;
  const stats = getDbStats();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const handleDownloadSqlite = async () => {
    setBusy(true);
    try {
      const { bytes, fileName } = await exportSqliteBackup();
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const blob = new Blob([copy.buffer], { type: 'application/x-sqlite3' });
      triggerFileDownload(blob, fileName);
      onDataChanged();
      onNotify(t(language, 'backupCreatedToast'));
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadJson = async () => {
    setBusy(true);
    try {
      const { json, fileName } = await exportJsonBackup();
      const blob = new Blob([json], { type: 'application/json' });
      triggerFileDownload(blob, fileName);
      onDataChanged();
      onNotify(t(language, 'backupCreatedToast'));
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPendingFile(file);
    }
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingFile) return;
    const file = pendingFile;
    setPendingFile(null);
    setBusy(true);

    try {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.json')) {
        const text = await file.text();
        await restoreFromJsonSnapshot(text, file.name);
      } else {
        const buffer = await file.arrayBuffer();
        await restoreFromSqliteBytes(new Uint8Array(buffer), file.name);
      }
      onDataChanged();
      onNotify(t(language, 'restoreSuccessToast'));
    } catch {
      onNotify(t(language, 'restoreErrorToast'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Database Stats Summary */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'dbStatsTitle')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {t(language, 'backupSubtitle')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(language, 'tablesCountLabel')}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {stats.tables.length}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(language, 'entriesStoredLabel')}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {stats.entriesCount}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(language, 'categoriesStoredLabel')}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {stats.categoriesCount}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3.5">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(language, 'dbSizeLabel')}
            </p>
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
              {formatBytes(stats.sizeBytes)}
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            {t(language, 'tableSchemaTitle')}
          </p>
          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 break-words">
            {stats.tables.join(' · ')}
          </p>
        </div>
      </section>

      {/* Export & Restore Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'navBackup')}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t(language, 'backupSubtitle')}
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDownloadSqlite()}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{t(language, 'exportSqliteBtn')}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDownloadJson()}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
            >
              <FileJson className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>{t(language, 'exportJsonBtn')}</span>
            </button>
          </div>
        </section>

        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {t(language, 'restoreSectionTitle')}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {t(language, 'restoreSectionDesc')}
            </p>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".sqlite,.db,.json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-blue-300 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-sm font-semibold transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{t(language, 'chooseBackupFile')}</span>
            </button>
          </div>
        </section>
      </div>

      {/* Backup History Table */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
          <History className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {t(language, 'backupHistoryTitle')}
          </h3>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            {t(language, 'noBackupHistory')}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {history.map((item) => (
              <div
                key={item.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold font-mono text-slate-900 dark:text-slate-100 truncate">
                    {item.file_name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {item.backup_type} · {item.entries_count} {t(language, 'entriesStoredLabel').toLowerCase()} · {formatBytes(item.size_bytes)}
                  </p>
                </div>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                  {new Date(item.created_at).toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN')}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(pendingFile)}
        title={t(language, 'confirmRestoreTitle')}
        body={t(language, 'confirmRestoreBody', { name: pendingFile?.name || '' })}
        confirmLabel={t(language, 'confirmRestoreBtn')}
        cancelLabel={t(language, 'cancel')}
        destructive
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setPendingFile(null)}
      />
    </div>
  );
}
