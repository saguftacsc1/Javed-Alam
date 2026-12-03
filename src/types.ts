export type Language = 'en' | 'hi';
export type ThemeMode = 'light' | 'dark';

export type ScreenId =
  | 'dashboard'
  | 'add-entry'
  | 'register'
  | 'reports'
  | 'fee-settings'
  | 'backup'
  | 'settings'
  | 'assistant';

export interface WorkCategory {
  id: number;
  code: string;
  name_en: string;
  name_hi: string;
  default_fee: number;
  is_system: number;
  is_active: number;
  sort_order: number;
  updated_at: string;
}

export interface DailyEntryRecord {
  id: number;
  entry_date: string; // YYYY-MM-DD
  category_id: number;
  category_code: string;
  category_name_en: string;
  category_name_hi: string;
  quantity: number;
  unit_fee: number;
  total_fee: number;
  successful_count: number;
  rejected_count: number;
  pending_count: number;
  cash_amount: number;
  upi_amount: number;
  total_collected: number;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface EntryInput {
  entry_date: string;
  category_id: number;
  quantity: number;
  unit_fee: number;
  successful_count: number;
  rejected_count: number;
  pending_count: number;
  cash_amount: number;
  upi_amount: number;
  notes: string;
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  pin_enabled: boolean;
  pin_hash: string;
  operator_name: string;
  center_name: string;
  center_code: string;
}

export interface BackupHistoryRecord {
  id: number;
  file_name: string;
  backup_type: string;
  entries_count: number;
  size_bytes: number;
  status: string;
  created_at: string;
}

export interface DashboardSummary {
  date: string;
  totalApplications: number;
  successful: number;
  rejected: number;
  pending: number;
  enrolments: number;
  aadhaarUpdates: number;
  mobileUpdates: number;
  newAadhaar: number;
  otherWork: number;
  totalFees: number;
  cashCollection: number;
  upiCollection: number;
  totalCollected: number;
  entriesCount: number;
}

export interface CategoryReportRow {
  category_id: number;
  category_code: string;
  name_en: string;
  name_hi: string;
  unit_fee: number;
  quantity: number;
  successful: number;
  rejected: number;
  pending: number;
  total_fee: number;
  cash_amount: number;
  upi_amount: number;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  applications: number;
  successful: number;
  rejected: number;
  pending: number;
  total_fee: number;
  cash_amount: number;
  upi_amount: number;
}

export interface PeriodReport {
  startDate: string;
  endDate: string;
  totalApplications: number;
  successful: number;
  rejected: number;
  pending: number;
  totalFees: number;
  cashCollection: number;
  upiCollection: number;
  totalCollected: number;
  balanceDiff: number;
  entriesCount: number;
  byCategory: CategoryReportRow[];
  dailyTrend: DailyTrendPoint[];
  entries: DailyEntryRecord[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
}

export interface MapsPlaceLink {
  title: string;
  uri: string;
  reviewSnippets: Array<{ text?: string; uri?: string }>;
}
