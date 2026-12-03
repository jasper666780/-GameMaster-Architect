import test from 'node:test';
import assert from 'node:assert/strict';
import { currencyDigits, parseAmount, convertMinor, formatMoney, minorToInput, parseRate, asciiDigits } from '../../src/domain/money.js';

test('currency minor-unit digits come from Intl', () => {
  assert.equal(currencyDigits('USD'), 2);
  assert.equal(currencyDigits('JPY'), 0);
  assert.equal(currencyDigits('KWD'), 3);
});
test('parseAmount: valid inputs in en and de locales', () => {
  assert.deepEqual(parseAmount('1500.50', 'GBP', 'en'), { ok: true, minor: 150050 });
  assert.deepEqual(parseAmount('1,500.50', 'GBP', 'en'), { ok: true, minor: 150050 });
  assert.deepEqual(parseAmount('1,500', 'GBP', 'en'), { ok: true, minor: 150000 });
  assert.deepEqual(parseAmount('1500,5', 'GBP', 'en'), { ok: true, minor: 150050 });
  assert.deepEqual(parseAmount('1.500,50', 'EUR', 'de-DE'), { ok: true, minor: 150050 });
  assert.deepEqual(parseAmount('12000', 'JPY', 'ja-JP'), { ok: true, minor: 12000 });
  assert.deepEqual(parseAmount('٢٥٠', 'AED', 'ar'), { ok: true, minor: 25000 });
  assert.deepEqual(parseAmount('1.234', 'KWD', 'en'), { ok: true, minor: 1234 });
});
test('parseAmount: rejects bad input with reasons', () => {
  assert.equal(parseAmount('', 'USD').reason, 'empty');
  assert.equal(parseAmount('-50', 'USD').reason, 'negative');
  assert.equal(parseAmount('abc', 'USD').reason, 'invalid');
  assert.equal(parseAmount('10.555', 'USD').reason, 'decimals');
  assert.equal(parseAmount('10.5', 'JPY').reason, 'decimals');
  assert.equal(parseAmount('99999999999', 'USD').reason, 'too_large');
  assert.equal(parseAmount('0', 'USD', 'en', { allowZero: false }).reason, 'zero');
  assert.equal(parseAmount('1e5', 'USD').reason, 'invalid');
});
test('convertMinor uses the rate once and rounds to target minor unit', () => {
  assert.equal(convertMinor(10000, 'EUR', 'GBP', 0.85), 8500);          // €100 -> £85.00
  assert.equal(convertMinor(189000, 'GBP', 'JPY', 190.5), 360045);       // £1,890 -> ¥360,045
  assert.equal(convertMinor(333, 'USD', 'EUR', 0.333), 111);             // 3.33*0.333=1.10889 -> 1.11
  assert.equal(convertMinor(500, 'USD', 'USD', 7), 500);
  assert.throws(() => convertMinor(1, 'USD', 'EUR', 0));
});
test('formatting helpers', () => {
  assert.match(formatMoney(150050, 'GBP', 'en-GB'), /£1,500\.50/);
  assert.match(formatMoney(12000, 'JPY', 'ja-JP'), /12,000/);
  assert.equal(minorToInput(150050, 'EUR', 'de-DE'), '1500,50');
  assert.deepEqual(parseRate('0,85', 'de-DE'), { ok: true, rate: 0.85 });
  assert.equal(parseRate('-1').ok, false);
  assert.equal(asciiDigits('۱۲۳'), '123');
});
