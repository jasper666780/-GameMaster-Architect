import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeBudget, budgetsByCurrency } from '../../src/domain/budget.js';
import { validateExpense } from '../../src/domain/validation.js';

const trip = { budget: { amountMinor: 200000, currency: 'GBP' }, rates: {} };
const E = (kind, category, amountMinor, currency) => ({ kind, category, amountMinor, currency });

test('totals, categories, remaining and percentage are exact', () => {
  const ex = [E('actual', 'flights', 45050, 'GBP'), E('actual', 'food_drinks', 1999, 'GBP'), E('estimated', 'accommodation', 60000, 'GBP'), E('actual', 'food_drinks', 1001, 'GBP')];
  const s = summarizeBudget(trip, ex, []);
  assert.equal(s.actual.minor, 48050);
  assert.equal(s.actual.byCategory.food_drinks, 3000);
  assert.equal(s.estimated.minor, 60000);
  assert.equal(s.remainingMinor, 200000 - 48050);
  assert.equal(s.percentSpent, 48050 / 200000 * 100);
  assert.equal(Object.values(s.actual.byCategory).reduce((a, b) => a + b, 0), s.actual.minor);
});
test('other currencies stay separate until a rate is entered', () => {
  const ex = [E('actual', 'flights', 10000, 'GBP'), E('actual', 'food_drinks', 5000, 'EUR')];
  const s1 = summarizeBudget(trip, ex, []);
  assert.equal(s1.actual.minor, 10000);
  assert.deepEqual(s1.unconverted.EUR, { estimatedMinor: 0, actualMinor: 5000 });
  assert.ok(s1.hasUnconverted);
  const s2 = summarizeBudget({ ...trip, rates: { EUR: { rate: 0.85, enteredAt: 'x' } } }, ex, []);
  assert.equal(s2.actual.minor, 10000 + 4250);
  assert.equal(s2.converted.EUR.actualMinor, 5000);
  assert.ok(!s2.hasUnconverted);
});
test('itinerary estimates feed estimated totals by mapped category', () => {
  const acts = [{ category: 'dinner', estCost: { amountMinor: 4500, currency: 'GBP' } }, { category: 'transport', estCost: { amountMinor: 1200, currency: 'GBP' } }, { category: 'sightseeing', estCost: { amountMinor: 999, currency: 'GBP' }, status: 'replaced' }];
  const s = summarizeBudget(trip, [], acts);
  assert.equal(s.estimated.byCategory.food_drinks, 4500);
  assert.equal(s.estimated.byCategory.local_transport, 1200);
  assert.equal(s.estimated.minor, 5700);
});
test('zero budget gives no percentage; budgets never summed across currencies', () => {
  assert.equal(summarizeBudget({ budget: { amountMinor: 0, currency: 'USD' } }, [E('actual', 'other', 100, 'USD')]).percentSpent, null);
  assert.deepEqual(budgetsByCurrency([{ budget: { amountMinor: 100, currency: 'EUR' } }, { budget: { amountMinor: 50, currency: 'GBP' } }, { budget: { amountMinor: 25, currency: 'EUR' } }]), [{ currency: 'EUR', minor: 125 }, { currency: 'GBP', minor: 50 }]);
});
test('expense validation', () => {
  assert.equal(validateExpense({ kind: 'actual', category: 'flights', currency: 'EUR', amount: '-5', description: 'x' }).errors.amount.key, 'validation.amount_negative');
  assert.equal(validateExpense({ kind: 'actual', category: 'flights', currency: 'EUR', amount: '0', description: 'x' }).errors.amount.key, 'validation.amount_zero');
  assert.equal(validateExpense({ kind: 'actual', category: 'flights', currency: 'EUR', amount: 'ten', description: 'x' }).errors.amount.key, 'validation.amount_invalid');
  assert.equal(validateExpense({ kind: 'actual', category: 'flights', currency: 'EUR', amount: '10', description: '' }).errors.description.key, 'validation.descriptionRequired');
  assert.equal(validateExpense({ kind: 'actual', category: 'flights', currency: 'EUR', amount: '10.25', description: 'Taxi' }).minor, 1025);
});
