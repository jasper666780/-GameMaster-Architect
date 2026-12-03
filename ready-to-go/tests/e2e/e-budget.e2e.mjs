// TEST E — Budget: add/edit/delete expenses, category & overall totals, remaining, percentage,
// other currencies (separate until a rate is entered), negative and invalid amounts.
// Expected figures are computed independently here, in minor units.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, confirm, addDays } from '../helpers/harness.mjs';

function seed(store) {
  store.cols.set('data/users/viewer-test-1', new Map([
    ['trip-bbbb1', { id: 'bbbb1', destination: { name: 'Edinburgh' }, origin: { name: '' }, tripType: 'weekend', startDate: addDays(10), endDate: addDays(12), travellers: { adults: 2, children: 0 }, budget: { amountMinor: 150000, currency: 'GBP' }, styles: [], interests: [], requirements: '', rates: {}, createdAt: '2026-01-01T00:00:00Z', schemaVersion: 1 }],
  ]));
}
const items = store => store.docs()['exp-bbbb1']?.items || [];
async function addExpense(page, e) {
  await page.click('#add-expense');
  if (e.kind) await page.check(`#ee-kind-${e.kind}`, { force: true });
  await page.fill('#ee-description', e.desc ?? '');
  await page.fill('#ee-amount', e.amount ?? '');
  if (e.currency) await page.selectOption('#ee-currency', e.currency);
  if (e.category) await page.selectOption('#ee-category', e.category);
  await page.click('#ee-save');
}
const tile = (page, k) => page.locator(`[data-v=${k}]`).innerText();
const gbp = minor => '£' + (minor / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

test('E: totals are exact; currencies are never mixed without a rate', async () => {
  const h = await setup(); seed(h.store);
  const p = h.page;
  try {
    await h.go('#budget-bbbb1');
    assert.match(await p.locator('.expenses-card .empty').innerText(), /No expenses yet/);
    // Invalid inputs
    await addExpense(p, { desc: 'Taxi', amount: '-12', category: 'local_transport' });
    assert.match(await p.locator('#ee-amount-error').innerText(), /can’t be negative/);
    await p.fill('#ee-amount', 'twelve'); await p.click('#ee-save');
    assert.match(await p.locator('#ee-amount-error').innerText(), /using digits/);
    await p.fill('#ee-amount', '0'); await p.click('#ee-save');
    assert.match(await p.locator('#ee-amount-error').innerText(), /greater than 0/);
    await p.fill('#ee-amount', '12.345'); await p.click('#ee-save');
    assert.match(await p.locator('#ee-amount-error').innerText(), /2 decimal places/);
    await p.fill('#ee-description', ''); await p.fill('#ee-amount', '12'); await p.click('#ee-save');
    assert.match(await p.locator('#ee-description-error').innerText(), /short description/);
    assert.equal(items(h.store).length, 0, 'nothing saved while invalid');
    await p.fill('#ee-description', 'Taxi'); await p.click('#ee-save'); await p.waitForTimeout(300);
    // More expenses
    await addExpense(p, { desc: 'Train tickets', amount: '89.40', category: 'local_transport' }); await p.waitForTimeout(250);
    await addExpense(p, { desc: 'Hotel deposit', amount: '210.05', category: 'accommodation' }); await p.waitForTimeout(250);
    await addExpense(p, { kind: 'estimated', desc: 'Dinners', amount: '180', category: 'food_drinks' }); await p.waitForTimeout(250);
    await addExpense(p, { desc: 'Whisky tasting (paid in EUR)', amount: '50', currency: 'EUR', category: 'activities' }); await p.waitForTimeout(300);
    assert.equal(items(h.store).length, 5);
    // Independent expected values (GBP minor units)
    const actualGBP = 1200 + 8940 + 21005; // EUR excluded: no rate yet
    const planned = 18000;
    assert.equal(await tile(p, 'budget'), gbp(150000));
    assert.equal(await tile(p, 'actual'), gbp(actualGBP));
    assert.equal(await tile(p, 'estimated'), gbp(planned));
    assert.equal(await tile(p, 'remaining'), gbp(150000 - actualGBP));
    assert.equal(await tile(p, 'percent'), `${Math.round(actualGBP / 150000 * 100)}%`);
    assert.match(await p.locator('.notice-warn').innerText(), /aren’t included in the totals/);
    assert.match(await p.locator('[data-ccy=EUR]').innerText(), /€50\.00/);
    // Category totals
    assert.match(await p.locator('[data-cat=local_transport] .cb-v-actual').innerText(), new RegExp(gbp(1200 + 8940).replace('.', '\\.')));
    assert.match(await p.locator('[data-cat=accommodation] .cb-v-actual').innerText(), /£210\.05/);
    assert.match(await p.locator('[data-cat=food_drinks] .cb-v-planned').innerText(), /£180\.00/);
    // Enter a rate: 1 EUR = 0.8575 GBP -> €50 = £42.875 -> £42.88 (half away from zero)
    await p.fill('#rate-EUR', '0.8575'); await p.click('[data-ccy=EUR] .rate-form button[type=submit]'); await p.waitForTimeout(300);
    const eurInGbp = Math.round(5000 * 0.8575); // 4288
    assert.equal(eurInGbp, 4288);
    assert.equal(await tile(p, 'actual'), gbp(actualGBP + eurInGbp));
    assert.equal(await tile(p, 'remaining'), gbp(150000 - actualGBP - eurInGbp));
    assert.match(await p.locator('[data-cat=activities] .cb-v-actual').innerText(), /£42\.88/);
    assert.equal(await p.locator('.notice-warn').count(), 0, 'no unconverted warning once a rate exists');
    assert.equal(h.store.docs()['trip-bbbb1'].rates.EUR.rate, 0.8575);
    // Edit an expense amount
    await p.click('[data-expense] >> text=Hotel deposit');
    await p.click(`[data-expense]:has-text("Hotel deposit") .ex-actions .icon-btn >> nth=0`);
    await p.fill('#ee-amount', '250'); await p.click('#ee-save'); await p.waitForTimeout(300);
    assert.equal(await tile(p, 'actual'), gbp(1200 + 8940 + 25000 + eurInGbp));
    // Delete with confirmation
    await p.click(`[data-expense]:has-text("Taxi") .icon-btn-danger-ghost`);
    await confirm(p, false);
    assert.equal(items(h.store).length, 5);
    await p.click(`[data-expense]:has-text("Taxi") .icon-btn-danger-ghost`);
    await confirm(p, true); await p.waitForTimeout(300);
    assert.equal(items(h.store).length, 4);
    const finalActual = 8940 + 25000 + eurInGbp;
    assert.equal(await tile(p, 'actual'), gbp(finalActual));
    assert.equal(await tile(p, 'remaining'), gbp(150000 - finalActual));
    // Over budget shows "Over budget by"
    await addExpense(p, { desc: 'Splurge', amount: '2000', category: 'shopping' }); await p.waitForTimeout(300);
    assert.match(await p.locator('.tile.is-neg').innerText(), new RegExp(`Over budget by\\s*${gbp(finalActual + 200000 - 150000).replace(/[.$]/g, '\\$&')}`));
    // Overview groups budgets by currency
    await p.evaluate(() => { location.hash = '#budget'; }); await p.waitForSelector('.budget-trip');
    assert.match(await p.locator('.overview-totals').innerText(), /GBP[\s\S]*£1,500\.00/);
    assert.deepEqual(h.problems.filter(x => !/404/.test(x)), []);
  } finally { await h.close(); }
});
