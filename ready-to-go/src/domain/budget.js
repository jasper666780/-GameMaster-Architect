// Budget maths in minor units. Every (category, currency) bucket is converted ONCE
// with a user-entered rate; totals are sums of converted buckets, so category totals
// always add up exactly to the overall figure. Currencies without a rate are kept apart.
import { convertMinor } from './money.js';
import { EXPENSE_CATEGORIES, ACTIVITY_TO_EXPENSE } from './constants.js';

const zeroCats = () => Object.fromEntries(EXPENSE_CATEGORIES.map(c => [c, 0]));

/** Collect raw sums: kind -> currency -> category -> minor. */
function bucketize(trip, expenses, activities) {
  const b = { estimated: {}, actual: {} };
  const add = (kind, ccy, cat, minor) => { ((b[kind][ccy] ||= zeroCats())[cat] += minor); };
  for (const e of expenses || []) add(e.kind === 'actual' ? 'actual' : 'estimated', e.currency, EXPENSE_CATEGORIES.includes(e.category) ? e.category : 'other', e.amountMinor || 0);
  for (const a of activities || []) if (a.estCost?.amountMinor > 0 && a.status !== 'replaced') add('estimated', a.estCost.currency, ACTIVITY_TO_EXPENSE[a.category] || 'other', a.estCost.amountMinor);
  return b;
}

export function summarizeBudget(trip, expenses = [], activities = []) {
  const ccy = trip.budget?.currency;
  const rates = trip.rates || {};
  const raw = bucketize(trip, expenses, activities);
  const out = {
    currency: ccy,
    budgetMinor: trip.budget?.amountMinor || 0,
    estimated: { minor: 0, byCategory: zeroCats() },
    actual: { minor: 0, byCategory: zeroCats() },
    unconverted: {}, // ccy -> {estimatedMinor, actualMinor}
    converted: {},   // ccy -> {rate, estimatedMinor, actualMinor} (original currency amounts)
    itineraryEstimateMinorByCcy: {},
  };
  for (const a of activities || []) if (a.estCost?.amountMinor > 0 && a.status !== 'replaced') out.itineraryEstimateMinorByCcy[a.estCost.currency] = (out.itineraryEstimateMinorByCcy[a.estCost.currency] || 0) + a.estCost.amountMinor;
  for (const kind of ['estimated', 'actual']) {
    for (const [c, cats] of Object.entries(raw[kind])) {
      const sum = Object.values(cats).reduce((s, v) => s + v, 0);
      if (sum === 0) continue;
      const rate = c === ccy ? 1 : rates[c]?.rate;
      if (c !== ccy && !(rate > 0)) {
        const u = (out.unconverted[c] ||= { estimatedMinor: 0, actualMinor: 0 });
        u[kind + 'Minor'] += sum;
        continue;
      }
      if (c !== ccy) { const cv = (out.converted[c] ||= { rate, enteredAt: rates[c]?.enteredAt, estimatedMinor: 0, actualMinor: 0 }); cv[kind + 'Minor'] += sum; }
      for (const [cat, v] of Object.entries(cats)) {
        if (!v) continue;
        const conv = convertMinor(v, c, ccy, rate);
        out[kind].byCategory[cat] += conv;
        out[kind].minor += conv;
      }
    }
  }
  out.remainingMinor = out.budgetMinor - out.actual.minor;
  out.percentSpent = out.budgetMinor > 0 ? (out.actual.minor / out.budgetMinor) * 100 : null;
  out.percentPlanned = out.budgetMinor > 0 ? (out.estimated.minor / out.budgetMinor) * 100 : null;
  out.hasUnconverted = Object.keys(out.unconverted).length > 0;
  return out;
}
/** Group trip budgets by currency (never summed across currencies). */
export function budgetsByCurrency(trips) {
  const m = {};
  for (const t of trips) { const c = t.budget?.currency; if (!c) continue; m[c] = (m[c] || 0) + (t.budget.amountMinor || 0); }
  return Object.entries(m).map(([currency, minor]) => ({ currency, minor })).sort((a, b) => b.minor - a.minor);
}
