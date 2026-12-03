import { currencyName } from '../i18n/format.js';
export const COMMON_CURRENCIES = ['USD', 'EUR', 'GBP', 'JPY', 'CNY', 'AUD', 'CAD', 'CHF', 'AED', 'SAR', 'INR', 'KRW', 'SGD', 'HKD', 'NZD', 'TRY', 'BRL', 'MXN', 'RUB', 'ZAR', 'THB', 'IDR', 'SEK', 'NOK', 'DKK', 'PLN', 'RON', 'ILS', 'EGP'];
let all = null;
export function allCurrencies() {
  if (all) return all;
  try { all = Intl.supportedValuesOf('currency').filter(c => !['XAG', 'XAU', 'XPD', 'XPT', 'XDR', 'XSU', 'XUA', 'XTS', 'XXX', 'XBA', 'XBB', 'XBC', 'XBD'].includes(c)); } catch { all = COMMON_CURRENCIES.slice(); }
  return all;
}
export function CurrencyOptions({ extra }) {
  const rest = allCurrencies().filter(c => !COMMON_CURRENCIES.includes(c));
  const list = extra && !COMMON_CURRENCIES.includes(extra) && !rest.includes(extra) ? [extra] : [];
  return (
    <>
      {list.map(c => <option key={c} value={c}>{c} — {currencyName(c)}</option>)}
      {COMMON_CURRENCIES.map(c => <option key={c} value={c}>{c} — {currencyName(c)}</option>)}
      <option disabled>──────────</option>
      {rest.map(c => <option key={c} value={c}>{c} — {currencyName(c)}</option>)}
    </>
  );
}
