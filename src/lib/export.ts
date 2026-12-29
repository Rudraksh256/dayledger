import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatPaise } from './money';
import type { Transaction } from '../types/models';

export function exportTransactionsCsv(txns: Transaction[], currency: string, filename = 'dayledger-report.csv') {
  const header = ['Date', 'Type', 'Category', 'Description', 'Mode', 'Source', 'Amount'];
  const rows = txns.map((t) => [
    t.txn_date,
    t.type,
    t.category_name,
    `"${(t.description || '').replace(/"/g, '""')}"`,
    t.mode,
    t.source_type,
    (t.amount_paise / 100).toFixed(2),
  ]);
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportReportPdf(opts: {
  title: string;
  rangeLabel: string;
  currency: string;
  totalIncome: number;
  totalExpense: number;
  transactions: Transaction[];
}) {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text('DayLedger — Private Report', 14, 18);
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(`${opts.title} (${opts.rangeLabel})`, 14, 26);

  doc.setTextColor(20);
  doc.setFontSize(12);
  doc.text(`Income: ${formatPaise(opts.totalIncome, opts.currency)}`, 14, 38);
  doc.text(`Spending: ${formatPaise(opts.totalExpense, opts.currency)}`, 80, 38);
  doc.text(`Net: ${formatPaise(opts.totalIncome - opts.totalExpense, opts.currency)}`, 146, 38);

  autoTable(doc, {
    startY: 46,
    head: [['Date', 'Description', 'Category', 'Mode', 'Amount']],
    body: opts.transactions.map((t) => [
      t.txn_date,
      t.description || t.category_name,
      t.category_name,
      t.mode.toUpperCase(),
      `${t.type === 'income' ? '+' : '-'}${formatPaise(t.amount_paise, opts.currency)}`,
    ]),
  });

  doc.save(`dayledger-${opts.rangeLabel.replace(/\s+/g, '-')}.pdf`);
}
