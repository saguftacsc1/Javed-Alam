import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { AppSettings, PeriodReport } from '../types';

function formatRupeeAscii(val: number): string {
  const rounded = Math.round((Number(val) || 0) * 100) / 100;
  return `Rs. ${rounded.toLocaleString('en-IN')}`;
}

export function exportReportToPdf(report: PeriodReport, settings: AppSettings): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Clean header bar
  doc.setFillColor(29, 78, 216);
  doc.rect(0, 0, 210, 28, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Aadhaar Center Pro — Work & Fee Report', 14, 13);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${settings.center_name} (${settings.center_code})  |  Operator: ${settings.operator_name}`,
    14,
    21
  );

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(`Period: ${report.startDate} to ${report.endDate}`, 14, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated locally (Offline SQLite): ${new Date().toLocaleString('en-IN')}`, 14, 41);

  // Earnings & Applications KPI summary table
  autoTable(doc, {
    startY: 46,
    head: [['Metric', 'Value', 'Financial Metric', 'Amount']],
    body: [
      ['Total Applications', String(report.totalApplications), 'Total Calculated Fees', formatRupeeAscii(report.totalFees)],
      ['Successful Applications', String(report.successful), 'Cash Collection', formatRupeeAscii(report.cashCollection)],
      ['Rejected Applications', String(report.rejected), 'UPI Collection', formatRupeeAscii(report.upiCollection)],
      ['Pending Applications', String(report.pending), 'Total Collected', formatRupeeAscii(report.totalCollected)],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: {
      1: { halign: 'right', fontStyle: 'bold' },
      3: { halign: 'right', fontStyle: 'bold' },
    },
  });

  const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90;

  // Work by Category Table
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Work Summary by Category', 14, afterSummaryY + 10);

  autoTable(doc, {
    startY: afterSummaryY + 14,
    head: [['Category', 'Total', 'Success', 'Rejected', 'Pending', 'Total Fee', 'Cash', 'UPI']],
    body: [
      ...report.byCategory.map((row) => [
        row.name_en,
        String(row.quantity),
        String(row.successful),
        String(row.rejected),
        String(row.pending),
        formatRupeeAscii(row.total_fee),
        formatRupeeAscii(row.cash_amount),
        formatRupeeAscii(row.upi_amount),
      ]),
      [
        'Grand Total',
        String(report.totalApplications),
        String(report.successful),
        String(report.rejected),
        String(report.pending),
        formatRupeeAscii(report.totalFees),
        formatRupeeAscii(report.cashCollection),
        formatRupeeAscii(report.upiCollection),
      ],
    ],
    theme: 'striped',
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
      7: { halign: 'right' },
    },
  });

  const afterCatY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150;

  // Detailed Daily Register Entries
  if (report.entries.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Daily Register Entries', 14, afterCatY + 10);

    autoTable(doc, {
      startY: afterCatY + 14,
      head: [['Date', 'Category', 'Qty', 'Rate', 'Total Fee', 'S/R/P', 'Cash', 'UPI']],
      body: report.entries.map((e) => [
        e.entry_date,
        e.category_name_en,
        String(e.quantity),
        formatRupeeAscii(e.unit_fee),
        formatRupeeAscii(e.total_fee),
        `${e.successful_count}/${e.rejected_count}/${e.pending_count}`,
        formatRupeeAscii(e.cash_amount),
        formatRupeeAscii(e.upi_amount),
      ]),
      theme: 'grid',
      headStyles: { fillColor: [51, 65, 85], textColor: 255, fontSize: 8 },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: {
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'center' },
        6: { halign: 'right' },
        7: { halign: 'right' },
      },
    });
  }

  // Footer note on privacy
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Aadhaar Center Pro (Offline Local Report — No Citizen PII Stored)  |  Page ${i} of ${pageCount}`,
      14,
      290
    );
  }

  doc.save(`Aadhaar_Center_Pro_Report_${report.startDate}_to_${report.endDate}.pdf`);
}

export function exportReportToExcel(report: PeriodReport, settings: AppSettings): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary
  const summaryRows = [
    ['Aadhaar Center Pro - Work & Fee Report'],
    ['Center Name', settings.center_name],
    ['Center Code', settings.center_code],
    ['Operator', settings.operator_name],
    ['Report Range', `${report.startDate} to ${report.endDate}`],
    ['Generated At', new Date().toLocaleString('en-IN')],
    [],
    ['Summary Metric', 'Count / Amount'],
    ['Total Applications', report.totalApplications],
    ['Successful Applications', report.successful],
    ['Rejected Applications', report.rejected],
    ['Pending Applications', report.pending],
    ['Total Calculated Fees (INR)', report.totalFees],
    ['Cash Collection (INR)', report.cashCollection],
    ['UPI Collection (INR)', report.upiCollection],
    ['Total Collected (INR)', report.totalCollected],
    ['Difference (Collected - Fees)', report.balanceDiff],
  ];
  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 30 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  // Sheet 2: Work by Category
  const categoryRows = [
    ['Category (English)', 'Category (Hindi)', 'Total Qty', 'Successful', 'Rejected', 'Pending', 'Total Fee (INR)', 'Cash (INR)', 'UPI (INR)'],
    ...report.byCategory.map((c) => [
      c.name_en,
      c.name_hi,
      c.quantity,
      c.successful,
      c.rejected,
      c.pending,
      c.total_fee,
      c.cash_amount,
      c.upi_amount,
    ]),
    [
      'Grand Total',
      'महायोग',
      report.totalApplications,
      report.successful,
      report.rejected,
      report.pending,
      report.totalFees,
      report.cashCollection,
      report.upiCollection,
    ],
  ];
  const categorySheet = XLSX.utils.aoa_to_sheet(categoryRows);
  categorySheet['!cols'] = [
    { wch: 24 },
    { wch: 22 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 11 },
    { wch: 15 },
    { wch: 14 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, categorySheet, 'Category Breakdown');

  // Sheet 3: Detailed Entries
  const entryRows = [
    [
      'Date',
      'Category (EN)',
      'Category (HI)',
      'Quantity',
      'Unit Fee (INR)',
      'Total Fee (INR)',
      'Successful',
      'Rejected',
      'Pending',
      'Cash (INR)',
      'UPI (INR)',
      'Total Collected (INR)',
      'Remark',
    ],
    ...report.entries.map((e) => [
      e.entry_date,
      e.category_name_en,
      e.category_name_hi,
      e.quantity,
      e.unit_fee,
      e.total_fee,
      e.successful_count,
      e.rejected_count,
      e.pending_count,
      e.cash_amount,
      e.upi_amount,
      e.total_collected,
      e.notes,
    ]),
  ];
  const entrySheet = XLSX.utils.aoa_to_sheet(entryRows);
  entrySheet['!cols'] = [
    { wch: 12 },
    { wch: 22 },
    { wch: 20 },
    { wch: 10 },
    { wch: 13 },
    { wch: 14 },
    { wch: 11 },
    { wch: 10 },
    { wch: 10 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, entrySheet, 'Daily Entries');

  XLSX.writeFile(wb, `Aadhaar_Center_Pro_Report_${report.startDate}_to_${report.endDate}.xlsx`);
}

export function triggerFileDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
