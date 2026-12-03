import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import type {
  AppSettings,
  BackupHistoryRecord,
  CategoryReportRow,
  DailyEntryRecord,
  DailyTrendPoint,
  DashboardSummary,
  EntryInput,
  Language,
  PeriodReport,
  ThemeMode,
  WorkCategory,
} from '../types';
import { formatShortDate, getTodayISO, offsetDateISO } from '../i18n/translations';

const IDB_NAME = 'AadhaarCenterProSQLite';
const IDB_STORE = 'database_files';
const IDB_KEY = 'aadhaar_center_pro.sqlite';

let sqlModule: SqlJsStatic | null = null;
let dbInstance: Database | null = null;

export async function hashPin(pin: string): Promise<string> {
  const input = `aadhaar-center-pro-pin::${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Pure JS deterministic fallback for non-secure contexts
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv1a_${(hash >>> 0).toString(16)}`;
}

function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readBytesFromIndexedDB(): Promise<Uint8Array | null> {
  try {
    const idb = await openIndexedDB();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const val = req.result;
        if (val instanceof Uint8Array) {
          resolve(val);
        } else if (val instanceof ArrayBuffer) {
          resolve(new Uint8Array(val));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function writeBytesToIndexedDB(bytes: Uint8Array): Promise<void> {
  const idb = await openIndexedDB();
  await new Promise<void>((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, 'readwrite');
    const store = tx.objectStore(IDB_STORE);
    const req = store.put(bytes, IDB_KEY);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function persistDatabase(): Promise<void> {
  if (!dbInstance) return;
  const exported = dbInstance.export();
  await writeBytesToIndexedDB(exported);
}

function ensureSchema(db: Database): void {
  db.run(`PRAGMA foreign_keys = ON;`);

  db.run(`
    CREATE TABLE IF NOT EXISTS work_categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name_en TEXT NOT NULL,
      name_hi TEXT NOT NULL,
      default_fee REAL NOT NULL DEFAULT 0,
      is_system INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS daily_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_date TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      unit_fee REAL NOT NULL,
      total_fee REAL NOT NULL,
      successful_count INTEGER NOT NULL DEFAULT 0,
      rejected_count INTEGER NOT NULL DEFAULT 0,
      pending_count INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (category_id) REFERENCES work_categories(id)
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS payment_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entry_id INTEGER NOT NULL UNIQUE,
      payment_date TEXT NOT NULL,
      cash_amount REAL NOT NULL DEFAULT 0,
      upi_amount REAL NOT NULL DEFAULT 0,
      total_collected REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (entry_id) REFERENCES daily_entries(id) ON DELETE CASCADE
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS backup_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      file_name TEXT NOT NULL,
      backup_type TEXT NOT NULL,
      entries_count INTEGER NOT NULL DEFAULT 0,
      size_bytes INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'completed',
      created_at TEXT NOT NULL
    );
  `);

  db.run(`CREATE INDEX IF NOT EXISTS idx_daily_entries_date ON daily_entries(entry_date);`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_payment_records_date ON payment_records(payment_date);`);
}

function queryObjects<T>(db: Database, sql: string, params: (string | number | null)[] = []): T[] {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(params);
    const rows: T[] = [];
    while (stmt.step()) {
      rows.push(stmt.getAsObject() as unknown as T);
    }
    return rows;
  } finally {
    stmt.free();
  }
}

async function seedInitialData(db: Database): Promise<void> {
  const nowISO = new Date().toISOString();

  const existingCategories = queryObjects<{ cnt: number }>(
    db,
    `SELECT COUNT(*) AS cnt FROM work_categories`
  )[0]?.cnt ?? 0;

  if (existingCategories === 0) {
    const defaults = [
      { code: 'enrolment', name_en: 'Enrolment', name_hi: 'नामांकन', default_fee: 75, sort_order: 1 },
      { code: 'aadhaar_update', name_en: 'Aadhaar Update', name_hi: 'आधार अपडेट', default_fee: 125, sort_order: 2 },
      { code: 'mobile_update', name_en: 'Mobile Number Update', name_hi: 'मोबाइल नंबर अपडेट', default_fee: 75, sort_order: 3 },
      { code: 'new_aadhaar', name_en: 'New Aadhaar', name_hi: 'नया आधार', default_fee: 0, sort_order: 4 },
    ];

    for (const cat of defaults) {
      db.run(
        `INSERT INTO work_categories (code, name_en, name_hi, default_fee, is_system, is_active, sort_order, updated_at)
         VALUES (?, ?, ?, ?, 1, 1, ?, ?)`,
        [cat.code, cat.name_en, cat.name_hi, cat.default_fee, cat.sort_order, nowISO]
      );
    }
  }

  const existingSettings = queryObjects<{ cnt: number }>(
    db,
    `SELECT COUNT(*) AS cnt FROM app_settings`
  )[0]?.cnt ?? 0;

  if (existingSettings === 0) {
    const defaultPinHash = await hashPin('1234');
    const settingsPairs: Array<[string, string]> = [
      ['language', 'en'],
      ['theme', 'light'],
      ['pin_enabled', '1'],
      ['pin_hash', defaultPinHash],
      ['operator_name', 'Rajesh Kumar'],
      ['center_name', 'Jan Seva Aadhaar Desk'],
      ['center_code', 'ASK-204'],
    ];

    for (const [k, v] of settingsPairs) {
      db.run(
        `INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
        [k, v, nowISO]
      );
    }
  }

  // Seed realistic initial daily entries (strictly counts & fees, zero PII) on first creation
  const existingEntries = queryObjects<{ cnt: number }>(
    db,
    `SELECT COUNT(*) AS cnt FROM daily_entries`
  )[0]?.cnt ?? 0;

  if (existingEntries === 0) {
    const categories = queryObjects<WorkCategory>(
      db,
      `SELECT * FROM work_categories ORDER BY sort_order ASC`
    );
    const byCode = new Map(categories.map((c) => [c.code, c]));
    const today = getTodayISO();

    const seedSpec: Array<{
      daysAgo: number;
      code: string;
      qty: number;
      succ: number;
      rej: number;
      pend: number;
      cashRatio: number;
      notes: string;
    }> = [
      // Today's live entries
      { daysAgo: 0, code: 'enrolment', qty: 10, succ: 8, rej: 1, pend: 1, cashRatio: 0.6, notes: 'Morning batch' },
      { daysAgo: 0, code: 'aadhaar_update', qty: 8, succ: 7, rej: 0, pend: 1, cashRatio: 0.5, notes: 'Address & biometric updates' },
      { daysAgo: 0, code: 'mobile_update', qty: 12, succ: 11, rej: 1, pend: 0, cashRatio: 0.4, notes: 'Mobile link counter' },
      { daysAgo: 0, code: 'new_aadhaar', qty: 4, succ: 4, rej: 0, pend: 0, cashRatio: 0, notes: 'Child enrolment (free)' },

      // Yesterday
      { daysAgo: 1, code: 'enrolment', qty: 9, succ: 9, rej: 0, pend: 0, cashRatio: 0.55, notes: 'Full day batch' },
      { daysAgo: 1, code: 'aadhaar_update', qty: 11, succ: 9, rej: 1, pend: 1, cashRatio: 0.45, notes: 'Demographic & photo update' },
      { daysAgo: 1, code: 'mobile_update', qty: 14, succ: 13, rej: 1, pend: 0, cashRatio: 0.35, notes: 'Afternoon rush' },
      { daysAgo: 1, code: 'new_aadhaar', qty: 3, succ: 3, rej: 0, pend: 0, cashRatio: 0, notes: 'New child entries' },

      // 2 days ago
      { daysAgo: 2, code: 'aadhaar_update', qty: 10, succ: 10, rej: 0, pend: 0, cashRatio: 0.6, notes: 'Regular counter' },
      { daysAgo: 2, code: 'mobile_update', qty: 8, succ: 7, rej: 0, pend: 1, cashRatio: 0.5, notes: 'Mobile sync' },
      { daysAgo: 2, code: 'enrolment', qty: 6, succ: 5, rej: 1, pend: 0, cashRatio: 0.5, notes: 'Morning desk' },

      // 4 days ago
      { daysAgo: 4, code: 'enrolment', qty: 12, succ: 11, rej: 1, pend: 0, cashRatio: 0.65, notes: 'Camp day' },
      { daysAgo: 4, code: 'aadhaar_update', qty: 9, succ: 8, rej: 1, pend: 0, cashRatio: 0.4, notes: 'Biometric refresh' },
      { daysAgo: 4, code: 'new_aadhaar', qty: 5, succ: 5, rej: 0, pend: 0, cashRatio: 0, notes: 'Free child enrolments' },

      // 6 days ago
      { daysAgo: 6, code: 'mobile_update', qty: 15, succ: 14, rej: 1, pend: 0, cashRatio: 0.45, notes: 'High demand day' },
      { daysAgo: 6, code: 'aadhaar_update', qty: 7, succ: 7, rej: 0, pend: 0, cashRatio: 0.5, notes: 'Document update batch' },

      // 10 days ago
      { daysAgo: 10, code: 'enrolment', qty: 8, succ: 8, rej: 0, pend: 0, cashRatio: 0.5, notes: 'Standard register' },
      { daysAgo: 10, code: 'aadhaar_update', qty: 12, succ: 11, rej: 1, pend: 0, cashRatio: 0.55, notes: 'Monthly peak' },
      { daysAgo: 10, code: 'mobile_update', qty: 10, succ: 10, rej: 0, pend: 0, cashRatio: 0.3, notes: 'UPI preferred' },
    ];

    for (const item of seedSpec) {
      const cat = byCode.get(item.code);
      if (!cat) continue;
      const entryDate = offsetDateISO(today, -item.daysAgo);
      const totalFee = item.qty * cat.default_fee;
      const cash = totalFee === 0 ? 0 : Math.round((totalFee * item.cashRatio) / 5) * 5;
      const upi = Math.max(0, totalFee - cash);

      db.run(
        `INSERT INTO daily_entries
          (entry_date, category_id, quantity, unit_fee, total_fee, successful_count, rejected_count, pending_count, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [entryDate, cat.id, item.qty, cat.default_fee, totalFee, item.succ, item.rej, item.pend, item.notes, nowISO, nowISO]
      );

      const entryId = queryObjects<{ id: number }>(db, `SELECT last_insert_rowid() AS id`)[0].id;
      db.run(
        `INSERT INTO payment_records
          (entry_id, payment_date, cash_amount, upi_amount, total_collected, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [entryId, entryDate, cash, upi, cash + upi, nowISO, nowISO]
      );
    }
  }
}

export async function initDatabase(): Promise<Database> {
  if (dbInstance) return dbInstance;

  if (!sqlModule) {
    sqlModule = await initSqlJs({
      locateFile: () => sqlWasmUrl,
    });
  }

  const savedBytes = await readBytesFromIndexedDB();
  const db = savedBytes ? new sqlModule.Database(savedBytes) : new sqlModule.Database();

  ensureSchema(db);
  await seedInitialData(db);

  dbInstance = db;
  await persistDatabase();
  return dbInstance;
}

function getDb(): Database {
  if (!dbInstance) {
    throw new Error('SQLite database has not been initialized yet.');
  }
  return dbInstance;
}

// ---------------- CATEGORIES ----------------

export function getCategories(includeInactive = false): WorkCategory[] {
  const db = getDb();
  const where = includeInactive ? '' : 'WHERE is_active = 1';
  return queryObjects<WorkCategory>(
    db,
    `SELECT * FROM work_categories ${where} ORDER BY sort_order ASC, id ASC`
  );
}

export async function updateCategoryFee(
  id: number,
  defaultFee: number,
  nameEn?: string,
  nameHi?: string
): Promise<void> {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const fee = Math.max(0, Number(defaultFee) || 0);

  if (nameEn && nameHi) {
    db.run(
      `UPDATE work_categories SET default_fee = ?, name_en = ?, name_hi = ?, updated_at = ? WHERE id = ?`,
      [fee, nameEn.trim(), nameHi.trim(), nowISO, id]
    );
  } else {
    db.run(
      `UPDATE work_categories SET default_fee = ?, updated_at = ? WHERE id = ?`,
      [fee, nowISO, id]
    );
  }
  await persistDatabase();
}

export async function addCustomCategory(
  nameEn: string,
  nameHi: string,
  defaultFee: number
): Promise<WorkCategory> {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const code = `custom_${Date.now()}`;
  const fee = Math.max(0, Number(defaultFee) || 0);
  const maxOrder =
    queryObjects<{ m: number }>(db, `SELECT COALESCE(MAX(sort_order), 4) AS m FROM work_categories`)[0]?.m ?? 4;

  db.run(
    `INSERT INTO work_categories (code, name_en, name_hi, default_fee, is_system, is_active, sort_order, updated_at)
     VALUES (?, ?, ?, ?, 0, 1, ?, ?)`,
    [code, nameEn.trim(), nameHi.trim() || nameEn.trim(), fee, maxOrder + 1, nowISO]
  );

  const id = queryObjects<{ id: number }>(db, `SELECT last_insert_rowid() AS id`)[0].id;
  await persistDatabase();
  return queryObjects<WorkCategory>(db, `SELECT * FROM work_categories WHERE id = ?`, [id])[0];
}

export async function deleteCustomCategory(id: number): Promise<void> {
  const db = getDb();
  const nowISO = new Date().toISOString();
  // Soft deactivate so historical entries retain category names
  db.run(
    `UPDATE work_categories SET is_active = 0, updated_at = ? WHERE id = ? AND is_system = 0`,
    [nowISO, id]
  );
  await persistDatabase();
}

export async function resetDefaultFees(): Promise<void> {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const defaults: Array<[string, number]> = [
    ['enrolment', 75],
    ['aadhaar_update', 125],
    ['mobile_update', 75],
    ['new_aadhaar', 0],
  ];
  for (const [code, fee] of defaults) {
    db.run(
      `UPDATE work_categories SET default_fee = ?, updated_at = ? WHERE code = ?`,
      [fee, nowISO, code]
    );
  }
  await persistDatabase();
}

// ---------------- DAILY ENTRIES & PAYMENTS ----------------

export async function addDailyEntry(input: EntryInput): Promise<number> {
  const db = getDb();
  const nowISO = new Date().toISOString();

  const quantity = Math.max(1, Math.floor(Number(input.quantity) || 0));
  const unitFee = Math.max(0, Number(input.unit_fee) || 0);
  const totalFee = Math.round(quantity * unitFee * 100) / 100;
  const succ = Math.max(0, Math.floor(Number(input.successful_count) || 0));
  const rej = Math.max(0, Math.floor(Number(input.rejected_count) || 0));
  const pend = Math.max(0, Math.floor(Number(input.pending_count) || 0));

  if (succ + rej + pend > quantity) {
    throw new Error('Successful + Rejected + Pending cannot exceed Total Quantity.');
  }

  const cash = Math.max(0, Number(input.cash_amount) || 0);
  const upi = Math.max(0, Number(input.upi_amount) || 0);
  const totalCollected = Math.round((cash + upi) * 100) / 100;

  db.run('BEGIN TRANSACTION;');
  try {
    db.run(
      `INSERT INTO daily_entries
        (entry_date, category_id, quantity, unit_fee, total_fee, successful_count, rejected_count, pending_count, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.entry_date,
        input.category_id,
        quantity,
        unitFee,
        totalFee,
        succ,
        rej,
        pend,
        (input.notes || '').trim(),
        nowISO,
        nowISO,
      ]
    );
    const entryId = queryObjects<{ id: number }>(db, `SELECT last_insert_rowid() AS id`)[0].id;

    db.run(
      `INSERT INTO payment_records
        (entry_id, payment_date, cash_amount, upi_amount, total_collected, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [entryId, input.entry_date, cash, upi, totalCollected, nowISO, nowISO]
    );

    db.run('COMMIT;');
    await persistDatabase();
    return entryId;
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
}

export async function updateDailyEntry(id: number, input: EntryInput): Promise<void> {
  const db = getDb();
  const nowISO = new Date().toISOString();

  const quantity = Math.max(1, Math.floor(Number(input.quantity) || 0));
  const unitFee = Math.max(0, Number(input.unit_fee) || 0);
  const totalFee = Math.round(quantity * unitFee * 100) / 100;
  const succ = Math.max(0, Math.floor(Number(input.successful_count) || 0));
  const rej = Math.max(0, Math.floor(Number(input.rejected_count) || 0));
  const pend = Math.max(0, Math.floor(Number(input.pending_count) || 0));

  if (succ + rej + pend > quantity) {
    throw new Error('Successful + Rejected + Pending cannot exceed Total Quantity.');
  }

  const cash = Math.max(0, Number(input.cash_amount) || 0);
  const upi = Math.max(0, Number(input.upi_amount) || 0);
  const totalCollected = Math.round((cash + upi) * 100) / 100;

  db.run('BEGIN TRANSACTION;');
  try {
    db.run(
      `UPDATE daily_entries
       SET entry_date = ?, category_id = ?, quantity = ?, unit_fee = ?, total_fee = ?,
           successful_count = ?, rejected_count = ?, pending_count = ?, notes = ?, updated_at = ?
       WHERE id = ?`,
      [
        input.entry_date,
        input.category_id,
        quantity,
        unitFee,
        totalFee,
        succ,
        rej,
        pend,
        (input.notes || '').trim(),
        nowISO,
        id,
      ]
    );

    const hasPayment = queryObjects<{ cnt: number }>(
      db,
      `SELECT COUNT(*) AS cnt FROM payment_records WHERE entry_id = ?`,
      [id]
    )[0]?.cnt ?? 0;

    if (hasPayment > 0) {
      db.run(
        `UPDATE payment_records
         SET payment_date = ?, cash_amount = ?, upi_amount = ?, total_collected = ?, updated_at = ?
         WHERE entry_id = ?`,
        [input.entry_date, cash, upi, totalCollected, nowISO, id]
      );
    } else {
      db.run(
        `INSERT INTO payment_records
          (entry_id, payment_date, cash_amount, upi_amount, total_collected, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [id, input.entry_date, cash, upi, totalCollected, nowISO, nowISO]
      );
    }

    db.run('COMMIT;');
    await persistDatabase();
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
}

export async function deleteDailyEntry(id: number): Promise<void> {
  const db = getDb();
  db.run('BEGIN TRANSACTION;');
  try {
    db.run(`DELETE FROM payment_records WHERE entry_id = ?`, [id]);
    db.run(`DELETE FROM daily_entries WHERE id = ?`, [id]);
    db.run('COMMIT;');
    await persistDatabase();
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
}

export function getDailyEntries(filters?: {
  date?: string;
  startDate?: string;
  endDate?: string;
  categoryId?: number | null;
  search?: string;
}): DailyEntryRecord[] {
  const db = getDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters?.date) {
    clauses.push('de.entry_date = ?');
    params.push(filters.date);
  }
  if (filters?.startDate) {
    clauses.push('de.entry_date >= ?');
    params.push(filters.startDate);
  }
  if (filters?.endDate) {
    clauses.push('de.entry_date <= ?');
    params.push(filters.endDate);
  }
  if (filters?.categoryId) {
    clauses.push('de.category_id = ?');
    params.push(filters.categoryId);
  }
  if (filters?.search && filters.search.trim()) {
    const pattern = `%${filters.search.trim().toLowerCase()}%`;
    clauses.push('(LOWER(wc.name_en) LIKE ? OR LOWER(wc.name_hi) LIKE ? OR LOWER(de.notes) LIKE ? OR de.entry_date LIKE ?)');
    params.push(pattern, pattern, pattern, pattern);
  }

  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  return queryObjects<DailyEntryRecord>(
    db,
    `SELECT
      de.id,
      de.entry_date,
      de.category_id,
      wc.code AS category_code,
      wc.name_en AS category_name_en,
      wc.name_hi AS category_name_hi,
      de.quantity,
      de.unit_fee,
      de.total_fee,
      de.successful_count,
      de.rejected_count,
      de.pending_count,
      COALESCE(pr.cash_amount, 0) AS cash_amount,
      COALESCE(pr.upi_amount, 0) AS upi_amount,
      COALESCE(pr.total_collected, 0) AS total_collected,
      de.notes,
      de.created_at,
      de.updated_at
    FROM daily_entries de
    INNER JOIN work_categories wc ON wc.id = de.category_id
    LEFT JOIN payment_records pr ON pr.entry_id = de.id
    ${whereSql}
    ORDER BY de.entry_date DESC, de.id DESC`,
    params
  );
}

// ---------------- DASHBOARD & REPORTS ----------------

export function getDashboardSummary(dateISO = getTodayISO()): DashboardSummary {
  const entries = getDailyEntries({ date: dateISO });

  const summary: DashboardSummary = {
    date: dateISO,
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
    entriesCount: entries.length,
  };

  for (const e of entries) {
    summary.totalApplications += Number(e.quantity) || 0;
    summary.successful += Number(e.successful_count) || 0;
    summary.rejected += Number(e.rejected_count) || 0;
    summary.pending += Number(e.pending_count) || 0;
    summary.totalFees += Number(e.total_fee) || 0;
    summary.cashCollection += Number(e.cash_amount) || 0;
    summary.upiCollection += Number(e.upi_amount) || 0;
    summary.totalCollected += Number(e.total_collected) || 0;

    if (e.category_code === 'enrolment') {
      summary.enrolments += Number(e.quantity) || 0;
    } else if (e.category_code === 'aadhaar_update') {
      summary.aadhaarUpdates += Number(e.quantity) || 0;
    } else if (e.category_code === 'mobile_update') {
      summary.mobileUpdates += Number(e.quantity) || 0;
    } else if (e.category_code === 'new_aadhaar') {
      summary.newAadhaar += Number(e.quantity) || 0;
    } else {
      summary.otherWork += Number(e.quantity) || 0;
    }
  }

  return summary;
}

export function getPeriodReport(
  startDate: string,
  endDate: string,
  lang: Language
): PeriodReport {
  const db = getDb();
  const entries = getDailyEntries({ startDate, endDate });

  const byCategory = queryObjects<CategoryReportRow>(
    db,
    `SELECT
      wc.id AS category_id,
      wc.code AS category_code,
      wc.name_en,
      wc.name_hi,
      wc.default_fee AS unit_fee,
      COALESCE(SUM(de.quantity), 0) AS quantity,
      COALESCE(SUM(de.successful_count), 0) AS successful,
      COALESCE(SUM(de.rejected_count), 0) AS rejected,
      COALESCE(SUM(de.pending_count), 0) AS pending,
      COALESCE(SUM(de.total_fee), 0) AS total_fee,
      COALESCE(SUM(pr.cash_amount), 0) AS cash_amount,
      COALESCE(SUM(pr.upi_amount), 0) AS upi_amount
    FROM daily_entries de
    INNER JOIN work_categories wc ON wc.id = de.category_id
    LEFT JOIN payment_records pr ON pr.entry_id = de.id
    WHERE de.entry_date >= ? AND de.entry_date <= ?
    GROUP BY wc.id, wc.code, wc.name_en, wc.name_hi, wc.default_fee
    ORDER BY wc.sort_order ASC, wc.id ASC`,
    [startDate, endDate]
  );

  const rawDaily = queryObjects<{
    date: string;
    applications: number;
    successful: number;
    rejected: number;
    pending: number;
    total_fee: number;
    cash_amount: number;
    upi_amount: number;
  }>(
    db,
    `SELECT
      de.entry_date AS date,
      COALESCE(SUM(de.quantity), 0) AS applications,
      COALESCE(SUM(de.successful_count), 0) AS successful,
      COALESCE(SUM(de.rejected_count), 0) AS rejected,
      COALESCE(SUM(de.pending_count), 0) AS pending,
      COALESCE(SUM(de.total_fee), 0) AS total_fee,
      COALESCE(SUM(pr.cash_amount), 0) AS cash_amount,
      COALESCE(SUM(pr.upi_amount), 0) AS upi_amount
    FROM daily_entries de
    LEFT JOIN payment_records pr ON pr.entry_id = de.id
    WHERE de.entry_date >= ? AND de.entry_date <= ?
    GROUP BY de.entry_date
    ORDER BY de.entry_date ASC`,
    [startDate, endDate]
  );

  const dailyTrend: DailyTrendPoint[] = rawDaily.map((d) => ({
    ...d,
    label: formatShortDate(d.date, lang),
  }));

  let totalApplications = 0;
  let successful = 0;
  let rejected = 0;
  let pending = 0;
  let totalFees = 0;
  let cashCollection = 0;
  let upiCollection = 0;

  for (const row of byCategory) {
    totalApplications += Number(row.quantity) || 0;
    successful += Number(row.successful) || 0;
    rejected += Number(row.rejected) || 0;
    pending += Number(row.pending) || 0;
    totalFees += Number(row.total_fee) || 0;
    cashCollection += Number(row.cash_amount) || 0;
    upiCollection += Number(row.upi_amount) || 0;
  }

  const totalCollected = cashCollection + upiCollection;

  return {
    startDate,
    endDate,
    totalApplications,
    successful,
    rejected,
    pending,
    totalFees,
    cashCollection,
    upiCollection,
    totalCollected,
    balanceDiff: totalCollected - totalFees,
    entriesCount: entries.length,
    byCategory,
    dailyTrend,
    entries,
  };
}

// ---------------- SETTINGS & SECURITY ----------------

export function getSettings(): AppSettings {
  const db = getDb();
  const rows = queryObjects<{ key: string; value: string }>(db, `SELECT key, value FROM app_settings`);
  const map = new Map(rows.map((r) => [r.key, r.value]));

  return {
    language: (map.get('language') === 'hi' ? 'hi' : 'en') as Language,
    theme: (map.get('theme') === 'dark' ? 'dark' : 'light') as ThemeMode,
    pin_enabled: map.get('pin_enabled') !== '0',
    pin_hash: map.get('pin_hash') || '',
    operator_name: map.get('operator_name') || 'Operator',
    center_name: map.get('center_name') || 'Aadhaar Seva Desk',
    center_code: map.get('center_code') || 'ASK-01',
  };
}

export async function updateSetting(key: string, value: string): Promise<void> {
  const db = getDb();
  const nowISO = new Date().toISOString();
  db.run(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, nowISO]
  );
  await persistDatabase();
}

export async function verifyPin(pin: string): Promise<boolean> {
  const settings = getSettings();
  if (!settings.pin_hash) return pin === '1234';
  const candidate = await hashPin(pin);
  return candidate === settings.pin_hash;
}

export async function updatePin(newPin: string): Promise<void> {
  const hashed = await hashPin(newPin);
  await updateSetting('pin_hash', hashed);
}

// ---------------- BACKUP, RESTORE & STATS ----------------

export function getBackupHistory(): BackupHistoryRecord[] {
  const db = getDb();
  return queryObjects<BackupHistoryRecord>(
    db,
    `SELECT * FROM backup_history ORDER BY id DESC LIMIT 30`
  );
}

export function getDbStats(): {
  tables: string[];
  entriesCount: number;
  categoriesCount: number;
  backupsCount: number;
  sizeBytes: number;
} {
  const db = getDb();
  const tables = queryObjects<{ name: string }>(
    db,
    `SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name ASC`
  ).map((t) => t.name);
  const entriesCount = queryObjects<{ cnt: number }>(db, `SELECT COUNT(*) AS cnt FROM daily_entries`)[0]?.cnt ?? 0;
  const categoriesCount = queryObjects<{ cnt: number }>(db, `SELECT COUNT(*) AS cnt FROM work_categories WHERE is_active = 1`)[0]?.cnt ?? 0;
  const backupsCount = queryObjects<{ cnt: number }>(db, `SELECT COUNT(*) AS cnt FROM backup_history`)[0]?.cnt ?? 0;
  const sizeBytes = db.export().byteLength;

  return {
    tables,
    entriesCount,
    categoriesCount,
    backupsCount,
    sizeBytes,
  };
}

export async function logBackupHistory(
  fileName: string,
  backupType: string,
  sizeBytes: number
): Promise<void> {
  const db = getDb();
  const nowISO = new Date().toISOString();
  const entriesCount = queryObjects<{ cnt: number }>(db, `SELECT COUNT(*) AS cnt FROM daily_entries`)[0]?.cnt ?? 0;
  db.run(
    `INSERT INTO backup_history (file_name, backup_type, entries_count, size_bytes, status, created_at)
     VALUES (?, ?, ?, ?, 'completed', ?)`,
    [fileName, backupType, entriesCount, sizeBytes, nowISO]
  );
  await persistDatabase();
}

export async function exportSqliteBackup(): Promise<{ bytes: Uint8Array; fileName: string }> {
  const db = getDb();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `aadhaar-center-pro-${stamp}.sqlite`;
  const initialBytes = db.export();
  await logBackupHistory(fileName, 'SQLite (.sqlite)', initialBytes.byteLength);
  const finalBytes = db.export();
  return { bytes: finalBytes, fileName };
}

export async function exportJsonBackup(): Promise<{ json: string; fileName: string; sizeBytes: number }> {
  const db = getDb();
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `aadhaar-center-pro-${stamp}.json`;

  const payload = {
    app: 'Aadhaar Center Pro',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    tables: {
      work_categories: queryObjects(db, `SELECT * FROM work_categories`),
      daily_entries: queryObjects(db, `SELECT * FROM daily_entries`),
      payment_records: queryObjects(db, `SELECT * FROM payment_records`),
      app_settings: queryObjects(db, `SELECT * FROM app_settings`),
      backup_history: queryObjects(db, `SELECT * FROM backup_history`),
    },
  };

  const json = JSON.stringify(payload, null, 2);
  const sizeBytes = new Blob([json]).size;
  await logBackupHistory(fileName, 'JSON Snapshot (.json)', sizeBytes);
  return { json, fileName, sizeBytes };
}

export async function restoreFromSqliteBytes(bytes: Uint8Array, fileName: string): Promise<void> {
  if (!sqlModule) {
    sqlModule = await initSqlJs({ locateFile: () => sqlWasmUrl });
  }
  const candidateDb = new sqlModule.Database(bytes);
  // Verify required tables exist in the uploaded SQLite file
  const tableRows = queryObjects<{ name: string }>(
    candidateDb,
    `SELECT name FROM sqlite_master WHERE type='table'`
  );
  const names = new Set(tableRows.map((r) => r.name));
  const required = ['work_categories', 'daily_entries', 'payment_records', 'app_settings'];
  for (const req of required) {
    if (!names.has(req)) {
      candidateDb.close();
      throw new Error(`Missing required SQLite table: ${req}`);
    }
  }
  ensureSchema(candidateDb);

  if (dbInstance) {
    dbInstance.close();
  }
  dbInstance = candidateDb;
  await logBackupHistory(`Restored: ${fileName}`, 'SQLite Restore', bytes.byteLength);
}

export async function restoreFromJsonSnapshot(jsonStr: string, fileName: string): Promise<void> {
  const parsed = JSON.parse(jsonStr) as {
    app?: string;
    tables?: {
      work_categories?: Array<Record<string, unknown>>;
      daily_entries?: Array<Record<string, unknown>>;
      payment_records?: Array<Record<string, unknown>>;
      app_settings?: Array<Record<string, unknown>>;
      backup_history?: Array<Record<string, unknown>>;
    };
  };

  if (!parsed?.tables?.work_categories || !Array.isArray(parsed.tables.daily_entries)) {
    throw new Error('Invalid JSON backup structure.');
  }

  const db = getDb();
  const nowISO = new Date().toISOString();

  db.run('PRAGMA foreign_keys = OFF;');
  db.run('BEGIN TRANSACTION;');
  try {
    db.run('DELETE FROM payment_records;');
    db.run('DELETE FROM daily_entries;');
    db.run('DELETE FROM work_categories;');
    db.run('DELETE FROM app_settings;');

    for (const c of parsed.tables.work_categories) {
      db.run(
        `INSERT INTO work_categories (id, code, name_en, name_hi, default_fee, is_system, is_active, sort_order, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(c.id),
          String(c.code),
          String(c.name_en),
          String(c.name_hi),
          Number(c.default_fee) || 0,
          Number(c.is_system ?? 1),
          Number(c.is_active ?? 1),
          Number(c.sort_order ?? 0),
          String(c.updated_at || nowISO),
        ]
      );
    }

    for (const e of parsed.tables.daily_entries) {
      db.run(
        `INSERT INTO daily_entries
          (id, entry_date, category_id, quantity, unit_fee, total_fee, successful_count, rejected_count, pending_count, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(e.id),
          String(e.entry_date),
          Number(e.category_id),
          Number(e.quantity) || 1,
          Number(e.unit_fee) || 0,
          Number(e.total_fee) || 0,
          Number(e.successful_count) || 0,
          Number(e.rejected_count) || 0,
          Number(e.pending_count) || 0,
          String(e.notes || ''),
          String(e.created_at || nowISO),
          String(e.updated_at || nowISO),
        ]
      );
    }

    for (const p of parsed.tables.payment_records ?? []) {
      db.run(
        `INSERT INTO payment_records
          (id, entry_id, payment_date, cash_amount, upi_amount, total_collected, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          Number(p.id),
          Number(p.entry_id),
          String(p.payment_date),
          Number(p.cash_amount) || 0,
          Number(p.upi_amount) || 0,
          Number(p.total_collected) || 0,
          String(p.created_at || nowISO),
          String(p.updated_at || nowISO),
        ]
      );
    }

    for (const s of parsed.tables.app_settings ?? []) {
      db.run(
        `INSERT OR REPLACE INTO app_settings (key, value, updated_at) VALUES (?, ?, ?)`,
        [String(s.key), String(s.value), String(s.updated_at || nowISO)]
      );
    }

    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  } finally {
    db.run('PRAGMA foreign_keys = ON;');
  }

  await logBackupHistory(`Restored: ${fileName}`, 'JSON Restore', new Blob([jsonStr]).size);
}

export async function clearAllEntries(): Promise<void> {
  const db = getDb();
  db.run('BEGIN TRANSACTION;');
  try {
    db.run('DELETE FROM payment_records;');
    db.run('DELETE FROM daily_entries;');
    db.run('COMMIT;');
    await persistDatabase();
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }
}
