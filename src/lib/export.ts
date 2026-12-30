import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatPaise } from './money';
import { formatDisplayDate } from './dates';
import type { Transaction } from '../types/models';

export function exportTransactionsCsv(txns: Transaction[], _currency: string, filename = 'dayledger-report.csv') {
  const ordered = [...txns].sort((a, b) => a.txn_date.localeCompare(b.txn_date) || (a.created_at ?? '').localeCompare(b.created_at ?? ''));
  let runningPaise = 0;
  const header = ['Date', 'Type', 'Category', 'Description', 'Mode', 'Source', 'Amount', 'Balance'];
  const rows = ordered.map((t) => {
    runningPaise += t.type === 'income' ? t.amount_paise : -t.amount_paise;
    const sign = t.type === 'income' ? '+' : '-';
    return [
      formatDisplayDate(t.txn_date),
      t.type,
      t.category_name,
      `"${(t.description || '').replace(/"/g, '""')}"`,
      t.mode,
      t.source_type,
      `${sign}${(t.amount_paise / 100).toFixed(2)}`,
      (runningPaise / 100).toFixed(2),
    ];
  });

  // Append a Spending by Category summary table (ready to select & chart in Excel / Google Sheets)
  const byCat = new Map<string, number>();
  for (const t of ordered) {
    if (t.type !== 'expense') continue;
    byCat.set(t.category_name, (byCat.get(t.category_name) ?? 0) + t.amount_paise);
  }
  const catSummary = Array.from(byCat.entries()).sort((a, b) => b[1] - a[1]);
  const summaryLines =
    catSummary.length > 0
      ? [
          '',
          'Spending by Category Summary',
          'Category,Total Spent',
          ...catSummary.map(([cat, paise]) => `"${cat.replace(/"/g, '""')}",${(paise / 100).toFixed(2)}`),
        ]
      : [];

  const csv = [header.join(','), ...rows.map((r) => r.join(',')), ...summaryLines].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// jsPDF's built-in Helvetica font does not include the Unicode ₹ glyph (renders as "¹" with wide spacing)
function pdfMoney(paise: number, currency: string): string {
  return formatPaise(paise, currency).replace(/₹/g, 'Rs. ');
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
  doc.text('DayLedger - Private Report', 14, 18);
  doc.setFontSize(11);
  doc.setTextColor(100);
  doc.text(`${opts.title} (${opts.rangeLabel})`, 14, 26);

  doc.setTextColor(20);
  doc.setFontSize(12);
  doc.text(`Income: ${pdfMoney(opts.totalIncome, opts.currency)}`, 14, 38);
  doc.text(`Spending: ${pdfMoney(opts.totalExpense, opts.currency)}`, 80, 38);
  doc.text(`Net: ${pdfMoney(opts.totalIncome - opts.totalExpense, opts.currency)}`, 146, 38);

  // Draw crisp vector Category Spending Bar Chart directly in PDF
  const byCat = new Map<string, number>();
  for (const t of opts.transactions) {
    if (t.type !== 'expense') continue;
    byCat.set(t.category_name, (byCat.get(t.category_name) ?? 0) + t.amount_paise);
  }
  const catRows = Array.from(byCat.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  let tableStartY = 48;
  if (catRows.length > 0) {
    const maxVal = Math.max(1, catRows[0][1]);
    doc.setFontSize(11);
    doc.setTextColor(40);
    doc.text('Spending by Category', 14, 50);

    let y = 56;
    const barMaxW = 105;
    for (const [cat, paise] of catRows) {
      const w = Math.max(2, (paise / maxVal) * barMaxW);
      doc.setFontSize(9);
      doc.setTextColor(60);
      doc.text(cat.slice(0, 18), 14, y + 4);
      doc.setFillColor(235, 238, 244);
      doc.roundedRect(55, y, barMaxW, 5, 1.5, 1.5, 'F');
      doc.setFillColor(16, 185, 129);
      doc.roundedRect(55, y, w, 5, 1.5, 1.5, 'F');
      doc.setTextColor(30);
      doc.text(pdfMoney(paise, opts.currency), 164, y + 4);
      y += 8;
    }
    tableStartY = y + 6;
  }

  const orderedTxns = [...opts.transactions].sort(
    (a, b) => a.txn_date.localeCompare(b.txn_date) || (a.created_at ?? '').localeCompare(b.created_at ?? '')
  );
  let runningPaise = 0;
  autoTable(doc, {
    startY: tableStartY,
    head: [['Date', 'Description', 'Category', 'Mode', 'Amount', 'Balance']],
    body: orderedTxns.map((t) => {
      runningPaise += t.type === 'income' ? t.amount_paise : -t.amount_paise;
      return [
        formatDisplayDate(t.txn_date),
        t.description || t.category_name,
        t.category_name,
        t.mode.toUpperCase(),
        `${t.type === 'income' ? '+' : '-'}${pdfMoney(t.amount_paise, opts.currency)}`,
        pdfMoney(runningPaise, opts.currency),
      ];
    }),
  });

  doc.save(`dayledger-${opts.rangeLabel.replace(/\s+/g, '-')}.pdf`);
}
