import { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AppSettings, Language, PeriodReport } from '../types';
import { formatDisplayDate, formatINR, getTodayISO, offsetDateISO, t } from '../i18n/translations';
import { getPeriodReport } from '../db/sqliteEngine';
import { exportReportToExcel, exportReportToPdf } from '../utils/exporters';

interface ReportsScreenProps {
  language: Language;
  settings: AppSettings;
  dataVersion: number;
  onNotify: (msg: string) => void;
}

type PeriodPreset = 'daily' | 'weekly' | 'monthly' | 'custom';

function getMonthStartISO(todayISO: string): string {
  return `${todayISO.slice(0, 7)}-01`;
}

export function ReportsScreen({
  language,
  settings,
  dataVersion,
  onNotify,
}: ReportsScreenProps) {
  const today = getTodayISO();
  const [preset, setPreset] = useState<PeriodPreset>('monthly');
  const [startDate, setStartDate] = useState<string>(getMonthStartISO(today));
  const [endDate, setEndDate] = useState<string>(today);

  const handlePresetChange = (next: PeriodPreset) => {
    setPreset(next);
    if (next === 'daily') {
      setStartDate(today);
      setEndDate(today);
    } else if (next === 'weekly') {
      setStartDate(offsetDateISO(today, -6));
      setEndDate(today);
    } else if (next === 'monthly') {
      setStartDate(getMonthStartISO(today));
      setEndDate(today);
    }
  };

  const report: PeriodReport = useMemo(() => {
    // dataVersion ensures recalculation after any SQLite write/restore
    void dataVersion;
    const safeStart = startDate <= endDate ? startDate : endDate;
    const safeEnd = startDate <= endDate ? endDate : startDate;
    return getPeriodReport(safeStart, safeEnd, language);
  }, [startDate, endDate, language, dataVersion]);

  const activeDays = report.dailyTrend.length;
  const avgDailyFee = activeDays > 0 ? report.totalFees / activeDays : 0;
  const completionRate =
    report.totalApplications > 0
      ? Math.round((report.successful / report.totalApplications) * 100)
      : 0;

  const handleExportPdf = () => {
    exportReportToPdf(report, settings);
    onNotify(t(language, 'pdfExportedToast'));
  };

  const handleExportExcel = () => {
    exportReportToExcel(report, settings);
    onNotify(t(language, 'excelExportedToast'));
  };

  const presetTabs: Array<{ id: PeriodPreset; label: string }> = [
    { id: 'daily', label: t(language, 'periodDaily') },
    { id: 'weekly', label: t(language, 'periodWeekly') },
    { id: 'monthly', label: t(language, 'periodMonthly') },
    { id: 'custom', label: t(language, 'periodCustom') },
  ];

  return (
    <div className="space-y-6">
      {/* Controls & Export Bar */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Period Segmented Control */}
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start overflow-x-auto max-w-full">
            {presetTabs.map((tab) => {
              const active = preset === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handlePresetChange(tab.id)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Export Buttons */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportPdf}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>{t(language, 'exportPdf')}</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>{t(language, 'exportExcel')}</span>
            </button>
          </div>
        </div>

        {/* Date Range Pickers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 items-end">
          <div>
            <label htmlFor="report-start" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'fromDate')}
            </label>
            <input
              id="report-start"
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset('custom');
                setStartDate(e.target.value);
              }}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label htmlFor="report-end" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t(language, 'toDate')}
            </label>
            <input
              id="report-end"
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset('custom');
                setEndDate(e.target.value);
              }}
              className="w-full min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="sm:col-span-2 lg:text-right text-xs text-slate-500 dark:text-slate-400 pb-2">
            <span>
              {formatDisplayDate(report.startDate, language)} — {formatDisplayDate(report.endDate, language)}
            </span>
            <span className="mx-2">·</span>
            <span className="font-mono tabular-nums">
              {activeDays} {t(language, 'activeDays')}
            </span>
          </div>
        </div>
      </section>

      {/* Earnings & Work Summary KPI Grid */}
      <section aria-labelledby="earnings-summary-heading">
        <h2 id="earnings-summary-heading" className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
          {t(language, 'monthlyEarningsSummary')}
        </h2>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-blue-700 text-white p-4 sm:p-5">
            <p className="text-xs text-blue-100">{t(language, 'totalFees')}</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums">
              {formatINR(report.totalFees)}
            </p>
            <p className="mt-1 text-xs text-blue-100/90 font-mono tabular-nums">
              {t(language, 'avgDailyFee')}: {formatINR(avgDailyFee)}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(language, 'cashCollection')}</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(report.cashCollection)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {report.totalCollected > 0
                ? `${Math.round((report.cashCollection / report.totalCollected) * 100)}%`
                : '0%'}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(language, 'upiCollection')}</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(report.upiCollection)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {report.totalCollected > 0
                ? `${Math.round((report.upiCollection / report.totalCollected) * 100)}%`
                : '0%'}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(language, 'totalApplications')}</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {report.totalApplications}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              <span className="text-emerald-700 dark:text-emerald-400">{report.successful}S</span> /{' '}
              <span className="text-red-600 dark:text-red-400">{report.rejected}R</span> /{' '}
              <span className="text-amber-600 dark:text-amber-400">{report.pending}P</span> · {completionRate}%
            </p>
          </div>
        </div>
      </section>

      {report.entries.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {t(language, 'noReportData')}
          </p>
        </div>
      ) : (
        <>
          {/* Daily Trend Bar Chart */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-4">
              {t(language, 'dailyTrendChart')}
            </h3>
            <div className="w-full h-64 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.dailyTrend} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94A3B8" strokeOpacity={0.22} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                  <Tooltip
                    formatter={(value: unknown, name: unknown) => [
                      formatINR(Number(value) || 0),
                      String(name),
                    ]}
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #CBD5E1',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar
                    dataKey="cash_amount"
                    name={t(language, 'cashCollection')}
                    stackId="a"
                    fill="#1D4ED8"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="upi_amount"
                    name={t(language, 'upiCollection')}
                    stackId="a"
                    fill="#60A5FA"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Work by Category Summary Table */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {t(language, 'workByCategory')}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <th className="text-left px-4 py-3">{t(language, 'categoryCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'qtyCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'successCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'rejectedCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'pendingCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'feeCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'cashCol')}</th>
                    <th className="text-right px-4 py-3">{t(language, 'upiCol')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {report.byCategory.map((row) => (
                    <tr key={row.category_id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {language === 'hi' ? row.name_hi : row.name_en}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                        {row.quantity}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                        {row.successful}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                        {row.rejected}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                        {row.pending}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-blue-700 dark:text-blue-400 whitespace-nowrap">
                        {formatINR(row.total_fee)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatINR(row.cash_amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatINR(row.upi_amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 dark:bg-slate-800/80 border-t-2 border-slate-200 dark:border-slate-700 font-bold">
                    <td className="px-4 py-3.5 text-slate-900 dark:text-slate-100">
                      {t(language, 'grandTotal')}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {report.totalApplications}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {report.successful}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-red-600 dark:text-red-400">
                      {report.rejected}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                      {report.pending}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      {formatINR(report.totalFees)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatINR(report.cashCollection)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatINR(report.upiCollection)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
