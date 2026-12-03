import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  BackupHistoryRecord,
  DailyEntryRecord,
  EntryInput,
  Language,
  ScreenId,
  ThemeMode,
  WorkCategory,
} from './types';
import {
  addCustomCategory,
  addDailyEntry,
  clearAllEntries,
  deleteCustomCategory,
  deleteDailyEntry,
  getBackupHistory,
  getCategories,
  getDailyEntries,
  getDashboardSummary,
  getSettings,
  initDatabase,
  resetDefaultFees,
  updateCategoryFee,
  updateDailyEntry,
  updatePin,
  updateSetting,
  verifyPin,
} from './db/sqliteEngine';
import { getTodayISO, t } from './i18n/translations';
import { SplashScreen } from './components/SplashScreen';
import { PinLoginScreen } from './components/PinLoginScreen';
import { AppShell } from './components/AppShell';
import { DashboardScreen } from './screens/DashboardScreen';
import { AddEntryScreen } from './screens/AddEntryScreen';
import { DailyRegisterScreen } from './screens/DailyRegisterScreen';
import { ReportsScreen } from './screens/ReportsScreen';
import { FeeSettingsScreen } from './screens/FeeSettingsScreen';
import { BackupRestoreScreen } from './screens/BackupRestoreScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { AssistantScreen } from './screens/AssistantScreen';

export default function App() {
  const [phase, setPhase] = useState<'splash' | 'pin' | 'app'>('splash');
  const [initError, setInitError] = useState<string | null>(null);
  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [editingEntry, setEditingEntry] = useState<DailyEntryRecord | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  const [settings, setSettings] = useState<AppSettings>({
    language: 'en',
    theme: 'light',
    pin_enabled: true,
    pin_hash: '',
    operator_name: 'Operator',
    center_name: 'Aadhaar Seva Desk',
    center_code: 'ASK-01',
  });
  const [categories, setCategories] = useState<WorkCategory[]>([]);
  const [entries, setEntries] = useState<DailyEntryRecord[]>([]);
  const [backupHistory, setBackupHistory] = useState<BackupHistoryRecord[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const refreshAllFromDb = useCallback(() => {
    const nextSettings = getSettings();
    setSettings(nextSettings);
    setCategories(getCategories(false));
    setEntries(getDailyEntries());
    setBackupHistory(getBackupHistory());
    setDataVersion((v) => v + 1);
  }, []);

  const bootApp = useCallback(async () => {
    setInitError(null);
    const startTime = Date.now();
    try {
      await initDatabase();
      const loadedSettings = getSettings();
      setSettings(loadedSettings);
      setCategories(getCategories(false));
      setEntries(getDailyEntries());
      setBackupHistory(getBackupHistory());
      setDataVersion((v) => v + 1);

      const elapsed = Date.now() - startTime;
      const minSplashMs = 650;
      if (elapsed < minSplashMs) {
        await new Promise((r) => setTimeout(r, minSplashMs - elapsed));
      }

      setPhase(loadedSettings.pin_enabled ? 'pin' : 'app');
    } catch (err) {
      setInitError(err instanceof Error ? err.message : 'Failed to initialize local SQLite database.');
    }
  }, []);

  useEffect(() => {
    void bootApp();
  }, [bootApp]);

  // Keep <html class="dark"> strictly synchronized with SQLite setting
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const todayISO = getTodayISO();

  const todaySummary = useMemo(() => {
    void dataVersion;
    if (phase === 'splash') {
      return {
        date: todayISO,
        totalApplications: 0,
        successful: 0,
        rejected: 0,
        pending: 0,
        enrolments: 0,
        aadhaarUpdates: 0,
        mobileUpdates: 0,
        newAadhaar: 0,
        otherWork: 0,
        totalFees: 0,
        cashCollection: 0,
        upiCollection: 0,
        totalCollected: 0,
        entriesCount: 0,
      };
    }
    return getDashboardSummary(todayISO);
  }, [dataVersion, phase, todayISO]);

  const todayEntries = useMemo(
    () => entries.filter((e) => e.entry_date === todayISO),
    [entries, todayISO]
  );

  // Handlers
  const handleVerifyPin = async (pin: string): Promise<boolean> => {
    const valid = await verifyPin(pin);
    if (valid) {
      setPhase('app');
    }
    return valid;
  };

  const handleChangeLanguage = async (lang: Language) => {
    await updateSetting('language', lang);
    refreshAllFromDb();
  };

  const handleToggleLanguage = () => {
    void handleChangeLanguage(settings.language === 'en' ? 'hi' : 'en');
  };

  const handleChangeTheme = async (mode: ThemeMode) => {
    await updateSetting('theme', mode);
    refreshAllFromDb();
  };

  const handleToggleTheme = () => {
    void handleChangeTheme(settings.theme === 'dark' ? 'light' : 'dark');
  };

  const handleNavigate = (screen: ScreenId) => {
    if (screen !== 'add-entry') {
      setEditingEntry(null);
    }
    setActiveScreen(screen);
  };

  const handleEditEntry = (entry: DailyEntryRecord) => {
    setEditingEntry(entry);
    setActiveScreen('add-entry');
  };

  const handleSaveEntry = async (input: EntryInput, editId?: number) => {
    if (editId) {
      await updateDailyEntry(editId, input);
      showToast(t(settings.language, 'entryUpdatedToast'));
    } else {
      await addDailyEntry(input);
      showToast(t(settings.language, 'entrySavedToast'));
    }
    setEditingEntry(null);
    refreshAllFromDb();
    setActiveScreen('dashboard');
  };

  const handleDeleteEntry = async (id: number) => {
    await deleteDailyEntry(id);
    refreshAllFromDb();
    showToast(t(settings.language, 'entryDeletedToast'));
  };

  const handleUpdateFee = async (id: number, newFee: number) => {
    await updateCategoryFee(id, newFee);
    refreshAllFromDb();
    showToast(t(settings.language, 'savedToast'));
  };

  const handleAddCategory = async (nameEn: string, nameHi: string, fee: number) => {
    await addCustomCategory(nameEn, nameHi, fee);
    refreshAllFromDb();
    showToast(t(settings.language, 'categoryAddedToast'));
  };

  const handleDeleteCategory = async (id: number) => {
    await deleteCustomCategory(id);
    refreshAllFromDb();
  };

  const handleResetDefaultFees = async () => {
    await resetDefaultFees();
    refreshAllFromDb();
    showToast(t(settings.language, 'defaultsRestoredToast'));
  };

  const handleUpdateProfile = async (
    operatorName: string,
    centerName: string,
    centerCode: string
  ) => {
    await updateSetting('operator_name', operatorName);
    await updateSetting('center_name', centerName);
    await updateSetting('center_code', centerCode);
    refreshAllFromDb();
  };

  const handleTogglePinEnabled = async (enabled: boolean) => {
    await updateSetting('pin_enabled', enabled ? '1' : '0');
    refreshAllFromDb();
  };

  const handleChangePin = async (
    currentPin: string,
    newPin: string
  ): Promise<'ok' | 'wrong_current'> => {
    const valid = await verifyPin(currentPin);
    if (!valid) return 'wrong_current';
    await updatePin(newPin);
    refreshAllFromDb();
    return 'ok';
  };

  const handleClearAllEntries = async () => {
    await clearAllEntries();
    refreshAllFromDb();
  };

  const handleForgotPinReset = async (newPin: string) => {
    await updatePin(newPin);
    refreshAllFromDb();
    setPhase('app');
    showToast(t(settings.language, 'forgotPinResetSuccessToast'));
  };

  if (phase === 'splash') {
    return (
      <SplashScreen
        language={settings.language}
        error={initError}
        onRetry={() => void bootApp()}
      />
    );
  }

  if (phase === 'pin') {
    return (
      <PinLoginScreen
        language={settings.language}
        centerName={settings.center_name}
        centerCode={settings.center_code}
        operatorName={settings.operator_name}
        onVerify={handleVerifyPin}
        onResetPin={handleForgotPinReset}
        onToggleLanguage={handleToggleLanguage}
      />
    );
  }

  return (
    <AppShell
      activeScreen={activeScreen}
      onNavigate={handleNavigate}
      language={settings.language}
      theme={settings.theme}
      settings={settings}
      onToggleLanguage={handleToggleLanguage}
      onToggleTheme={handleToggleTheme}
      onLockApp={() => setPhase('pin')}
      toastMessage={toastMessage}
    >
      {activeScreen === 'dashboard' && (
        <DashboardScreen
          language={settings.language}
          settings={settings}
          summary={todaySummary}
          todayEntries={todayEntries}
          categories={categories}
          onNavigate={handleNavigate}
          onEditEntry={handleEditEntry}
        />
      )}

      {activeScreen === 'add-entry' && (
        <AddEntryScreen
          language={settings.language}
          categories={categories}
          todaySummary={todaySummary}
          editingEntry={editingEntry}
          onSave={handleSaveEntry}
          onCancel={() => {
            setEditingEntry(null);
            setActiveScreen('dashboard');
          }}
        />
      )}

      {activeScreen === 'register' && (
        <DailyRegisterScreen
          language={settings.language}
          entries={entries}
          categories={categories}
          onEdit={handleEditEntry}
          onDelete={handleDeleteEntry}
          onAddNew={() => {
            setEditingEntry(null);
            setActiveScreen('add-entry');
          }}
        />
      )}

      {activeScreen === 'reports' && (
        <ReportsScreen
          language={settings.language}
          settings={settings}
          dataVersion={dataVersion}
          onNotify={showToast}
        />
      )}

      {activeScreen === 'fee-settings' && (
        <FeeSettingsScreen
          language={settings.language}
          categories={categories}
          onUpdateFee={handleUpdateFee}
          onAddCategory={handleAddCategory}
          onDeleteCategory={handleDeleteCategory}
          onResetDefaults={handleResetDefaultFees}
        />
      )}

      {activeScreen === 'backup' && (
        <BackupRestoreScreen
          language={settings.language}
          history={backupHistory}
          dataVersion={dataVersion}
          onDataChanged={refreshAllFromDb}
          onNotify={showToast}
        />
      )}

      {activeScreen === 'settings' && (
        <SettingsScreen
          language={settings.language}
          theme={settings.theme}
          settings={settings}
          onUpdateProfile={handleUpdateProfile}
          onChangeLanguage={handleChangeLanguage}
          onChangeTheme={handleChangeTheme}
          onTogglePinEnabled={handleTogglePinEnabled}
          onChangePin={handleChangePin}
          onClearAllEntries={handleClearAllEntries}
          onNotify={showToast}
        />
      )}

      {activeScreen === 'assistant' && (
        <AssistantScreen
          language={settings.language}
          todaySummary={todaySummary}
        />
      )}
    </AppShell>
  );
}
