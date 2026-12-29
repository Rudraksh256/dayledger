import type {
  GroupExpense,
  GroupMember,
  GroupSettlement,
  SplitMethod,
} from '../types/models';

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

export function currencySymbol(currency = 'INR'): string {
  return CURRENCY_SYMBOLS[currency] ?? `${currency} `;
}

export function formatPaise(paise: number, currency = 'INR'): string {
  const neg = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  const formatted = major.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US');
  const sym = currencySymbol(currency);
  const frac = minor === 0 ? '' : `.${String(minor).padStart(2, '0')}`;
  return `${neg ? '-' : ''}${sym}${formatted}${frac}`;
}

export function parseRupeesToPaise(input: string): number {
  const cleaned = input.replace(/[^\d.]/g, '');
  if (!cleaned) return 0;
  const val = Number(cleaned);
  if (!Number.isFinite(val) || val <= 0) return 0;
  return Math.round(val * 100);
}

/**
 * Largest-remainder integer paise distribution.
 * Guarantees SUM(result.share_paise) === totalPaise deterministically.
 */
export function distributePaise(
  totalPaise: number,
  entries: Array<{ member_id: string; weight: number }>
): Array<{ member_id: string; share_paise: number }> {
  const total = Math.round(totalPaise);
  const valid = entries.filter((e) => e.weight > 0);
  if (valid.length === 0 || total <= 0) {
    return entries.map((e) => ({ member_id: e.member_id, share_paise: 0 }));
  }

  const weightSum = valid.reduce((sum, e) => sum + e.weight, 0);
  const floored = valid.map((e) => {
    const exact = (total * e.weight) / weightSum;
    const floor = Math.floor(exact);
    return {
      member_id: e.member_id,
      floor,
      remainder: exact - floor,
    };
  });

  const used = floored.reduce((sum, f) => sum + f.floor, 0);
  let remaining = total - used;

  // Sort by largest fractional remainder, tie-break deterministically by member_id
  const order = [...floored].sort((a, b) => {
    if (Math.abs(b.remainder - a.remainder) > 1e-12) {
      return b.remainder - a.remainder;
    }
    return a.member_id.localeCompare(b.member_id);
  });

  const bonus = new Map<string, number>();
  for (let i = 0; i < order.length && remaining > 0; i++) {
    bonus.set(order[i].member_id, 1);
    remaining -= 1;
  }

  const byId = new Map<string, number>();
  for (const f of floored) {
    byId.set(f.member_id, f.floor + (bonus.get(f.member_id) ?? 0));
  }

  return entries.map((e) => ({
    member_id: e.member_id,
    share_paise: byId.get(e.member_id) ?? 0,
  }));
}

export function calculateShares(
  totalPaise: number,
  method: SplitMethod,
  inputs: Array<{ member_id: string; value: number }>
): { shares: Array<{ member_id: string; share_paise: number; split_value: number }>; error?: string } {
  const total = Math.round(totalPaise);
  if (total <= 0) return { shares: [], error: 'Total must be greater than zero' };
  if (inputs.length === 0) return { shares: [], error: 'Select at least one member' };

  if (method === 'equal') {
    const distributed = distributePaise(
      total,
      inputs.map((i) => ({ member_id: i.member_id, weight: 1 }))
    );
    return {
      shares: distributed.map((d) => ({ ...d, split_value: 1 })),
    };
  }

  if (method === 'exact') {
    const exactPaise = inputs.map((i) => ({
      member_id: i.member_id,
      share_paise: Math.round(i.value),
      split_value: Math.round(i.value),
    }));
    const sum = exactPaise.reduce((s, x) => s + x.share_paise, 0);
    if (sum !== total) {
      return {
        shares: exactPaise,
        error: `Exact amounts sum to ${formatPaise(sum)} instead of ${formatPaise(total)}`,
      };
    }
    return { shares: exactPaise };
  }

  if (method === 'percentage') {
    const pctSum = inputs.reduce((s, x) => s + x.value, 0);
    if (Math.abs(pctSum - 100) > 0.01) {
      return {
        shares: [],
        error: `Percentages sum to ${pctSum.toFixed(2)}% instead of 100%`,
      };
    }
    const distributed = distributePaise(
      total,
      inputs.map((i) => ({ member_id: i.member_id, weight: i.value }))
    );
    const valMap = new Map(inputs.map((i) => [i.member_id, i.value]));
    return {
      shares: distributed.map((d) => ({ ...d, split_value: valMap.get(d.member_id) ?? 0 })),
    };
  }

  // shares (weights)
  const wSum = inputs.reduce((s, x) => s + x.value, 0);
  if (wSum <= 0) {
    return { shares: [], error: 'Total shares must be greater than zero' };
  }
  const distributed = distributePaise(
    total,
    inputs.map((i) => ({ member_id: i.member_id, weight: i.value }))
  );
  const valMap = new Map(inputs.map((i) => [i.member_id, i.value]));
  return {
    shares: distributed.map((d) => ({ ...d, split_value: valMap.get(d.member_id) ?? 0 })),
  };
}

/**
 * Positive balance = member is owed money; negative = member owes money.
 * Only CONFIRMED settlements reduce balances.
 */
export function computeMemberBalances(
  members: GroupMember[],
  expenses: GroupExpense[],
  settlements: GroupSettlement[]
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const m of members) balances[m.id] = 0;

  for (const exp of expenses) {
    for (const p of exp.payers) {
      balances[p.member_id] = (balances[p.member_id] ?? 0) + p.amount_paise;
    }
    for (const s of exp.shares) {
      balances[s.member_id] = (balances[s.member_id] ?? 0) - s.share_paise;
    }
  }

  for (const st of settlements) {
    if (st.status !== 'confirmed') continue;
    balances[st.from_member_id] = (balances[st.from_member_id] ?? 0) + st.amount_paise;
    balances[st.to_member_id] = (balances[st.to_member_id] ?? 0) - st.amount_paise;
  }

  return balances;
}

export interface DebtInstruction {
  from_member_id: string;
  to_member_id: string;
  amount_paise: number;
}

/**
 * Greedy min-cash-flow simplification: pairs largest debtor with largest creditor.
 */
export function simplifyDebts(balances: Record<string, number>): DebtInstruction[] {
  const debtors: Array<{ id: string; amount: number }> = [];
  const creditors: Array<{ id: string; amount: number }> = [];

  for (const [id, bal] of Object.entries(balances)) {
    if (bal < 0) debtors.push({ id, amount: -bal });
    else if (bal > 0) creditors.push({ id, amount: bal });
  }

  debtors.sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));
  creditors.sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id));

  const out: DebtInstruction[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    if (pay > 0) {
      out.push({
        from_member_id: debtors[i].id,
        to_member_id: creditors[j].id,
        amount_paise: pay,
      });
    }
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount === 0) i++;
    if (creditors[j].amount === 0) j++;
  }
  return out;
}

export function buildUpiLink(
  upiId: string,
  payeeName: string,
  amountPaise: number,
  note: string
): string {
  const rupees = (amountPaise / 100).toFixed(2);
  const params = new URLSearchParams({
    pa: upiId,
    pn: payeeName,
    am: rupees,
    cu: 'INR',
    tn: note.slice(0, 50),
  });
  return `upi://pay?${params.toString()}`;
}
