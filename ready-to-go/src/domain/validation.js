// Form validation. Each problem is {key, params} — a translation key the UI renders,
// so messages explain what is wrong AND how to fix it in every language.
import { isValidISO, isValidTime, timeToMin, diffDays } from './dates.js';
import { parseAmount, isValidCurrency } from './money.js';
import { DAY_TRIP_TYPES, TRIP_TYPES, LIMITS, ACTIVITY_CATEGORIES, EXPENSE_CATEGORIES, EXPENSE_KINDS } from './constants.js';

const intRe = /^\d+$/;
function parseCount(v) {
  const s = String(v ?? '').trim();
  if (s === '') return { ok: false, reason: 'empty' };
  if (/^-/.test(s)) return { ok: false, reason: 'negative' };
  if (!intRe.test(s)) return { ok: false, reason: /[.,]/.test(s) ? 'decimal' : 'invalid' };
  return { ok: true, value: Number(s) };
}

/**
 * Validate a trip form draft (string inputs). Returns {errors, warnings, value} where
 * value is the normalised trip fields when there are no errors.
 */
export function validateTrip(d, { today, locale = 'en' } = {}) {
  const errors = {}, warnings = {};
  const name = (d.destinationName || '').trim();
  if (!name) errors.destination = { key: 'validation.destinationRequired' };
  else if (name.length < 2) errors.destination = { key: 'validation.destinationShort' };
  else if (name.length > LIMITS.nameMax) errors.destination = { key: 'validation.tooLong', params: { max: LIMITS.nameMax } };
  if ((d.originName || '').length > LIMITS.nameMax) errors.origin = { key: 'validation.tooLong', params: { max: LIMITS.nameMax } };

  if (!TRIP_TYPES.includes(d.tripType)) errors.tripType = { key: 'validation.tripTypeRequired' };
  const dayTrip = DAY_TRIP_TYPES.includes(d.tripType);

  if (!d.startDate) errors.startDate = { key: 'validation.startRequired' };
  else if (!isValidISO(d.startDate)) errors.startDate = { key: 'validation.dateInvalid' };
  else if (today && d.startDate < today) warnings.startDate = { key: 'validation.startPast' };

  if (dayTrip) {
    if (!d.startTime) errors.startTime = { key: 'validation.startTimeRequired' };
    else if (!isValidTime(d.startTime)) errors.startTime = { key: 'validation.timeInvalid' };
    if (!d.endTime) errors.endTime = { key: 'validation.endTimeRequired' };
    else if (!isValidTime(d.endTime)) errors.endTime = { key: 'validation.timeInvalid' };
    if (!errors.startTime && !errors.endTime) {
      const mins = timeToMin(d.endTime) - timeToMin(d.startTime);
      if (mins <= 0) errors.endTime = { key: 'validation.endTimeBeforeStart' };
      else if (d.tripType === 'half_day' && (mins < 60 || mins > 8 * 60)) errors.endTime = { key: 'validation.halfDayLength' };
      else if (d.tripType === 'full_day' && mins > 18 * 60) errors.endTime = { key: 'validation.fullDayLength' };
    }
  } else {
    if (!d.endDate) errors.endDate = { key: 'validation.endRequired' };
    else if (!isValidISO(d.endDate)) errors.endDate = { key: 'validation.dateInvalid' };
    else if (!errors.startDate && d.endDate < d.startDate) errors.endDate = { key: 'validation.endBeforeStart' };
    else if (!errors.startDate) {
      const n = diffDays(d.startDate, d.endDate) + 1;
      if (n > 366) errors.endDate = { key: 'validation.tooLongTrip' };
      else if (d.tripType === 'weekend' && (n < 2 || n > 4)) errors.endDate = { key: 'validation.weekendLength' };
      else if (d.tripType === 'multi_day' && n < 2) errors.endDate = { key: 'validation.multiDayLength' };
    }
  }

  const adults = parseCount(d.adults);
  if (!adults.ok) errors.adults = { key: adults.reason === 'empty' ? 'validation.adultsRequired' : adults.reason === 'decimal' ? 'validation.wholeNumber' : adults.reason === 'negative' ? 'validation.notNegative' : 'validation.numberInvalid' };
  else if (adults.value < 1) errors.adults = { key: 'validation.adultsMin' };
  else if (adults.value > LIMITS.adultsMax) errors.adults = { key: 'validation.travellersMax', params: { max: LIMITS.adultsMax } };
  const children = parseCount(d.children === '' || d.children == null ? '0' : d.children);
  if (!children.ok) errors.children = { key: children.reason === 'decimal' ? 'validation.wholeNumber' : children.reason === 'negative' ? 'validation.notNegative' : 'validation.numberInvalid' };
  else if (children.value > LIMITS.childrenMax) errors.children = { key: 'validation.travellersMax', params: { max: LIMITS.childrenMax } };

  if (!isValidCurrency(d.currency)) errors.currency = { key: 'validation.currencyRequired' };
  let budgetMinor = 0;
  if (String(d.budget ?? '').trim() !== '' && !errors.currency) {
    const b = parseAmount(d.budget, d.currency, locale);
    if (!b.ok) errors.budget = { key: `validation.amount_${b.reason}`, params: { digits: b.digits } };
    else budgetMinor = b.minor;
  }
  if ((d.requirements || '').length > LIMITS.textMax) errors.requirements = { key: 'validation.tooLong', params: { max: LIMITS.textMax } };

  const ok = Object.keys(errors).length === 0;
  return {
    ok, errors, warnings,
    value: ok ? {
      tripType: d.tripType,
      startDate: d.startDate,
      endDate: dayTrip ? d.startDate : d.endDate,
      startTime: dayTrip ? d.startTime : null,
      endTime: dayTrip ? d.endTime : null,
      travellers: { adults: adults.value, children: children.value },
      budget: { amountMinor: budgetMinor, currency: d.currency },
    } : null,
  };
}

export function validateActivity(d, { tripDays = [], locale = 'en' } = {}) {
  const errors = {};
  const name = (d.name || '').trim();
  if (!name) errors.name = { key: 'validation.activityNameRequired' };
  else if (name.length > LIMITS.nameMax) errors.name = { key: 'validation.tooLong', params: { max: LIMITS.nameMax } };
  if (!ACTIVITY_CATEGORIES.includes(d.category)) errors.category = { key: 'validation.categoryRequired' };
  if (!d.date || (tripDays.length && !tripDays.includes(d.date))) errors.date = { key: 'validation.dayRequired' };
  if (d.startTime && !isValidTime(d.startTime)) errors.startTime = { key: 'validation.timeInvalid' };
  if (d.endTime && !isValidTime(d.endTime)) errors.endTime = { key: 'validation.timeInvalid' };
  if (d.endTime && !d.startTime && !errors.endTime) errors.startTime = { key: 'validation.startTimeForEnd' };
  if (d.startTime && d.endTime && !errors.startTime && !errors.endTime && !d.endsNextDay && timeToMin(d.endTime) <= timeToMin(d.startTime)) {
    errors.endTime = { key: 'validation.activityEndBeforeStart' };
  }
  let estMinor = null;
  if (String(d.cost ?? '').trim() !== '') {
    if (!isValidCurrency(d.costCurrency)) errors.cost = { key: 'validation.currencyRequired' };
    else {
      const c = parseAmount(d.cost, d.costCurrency, locale);
      if (!c.ok) errors.cost = { key: `validation.amount_${c.reason}`, params: { digits: c.digits } };
      else estMinor = c.minor;
    }
  }
  for (const f of ['description', 'notes', 'locationName', 'replanNote']) {
    if ((d[f] || '').length > LIMITS.textMax) errors[f] = { key: 'validation.tooLong', params: { max: LIMITS.textMax } };
  }
  return { ok: Object.keys(errors).length === 0, errors, estMinor };
}

export function validateExpense(d, { locale = 'en' } = {}) {
  const errors = {};
  if (!EXPENSE_KINDS.includes(d.kind)) errors.kind = { key: 'validation.kindRequired' };
  if (!EXPENSE_CATEGORIES.includes(d.category)) errors.category = { key: 'validation.categoryRequired' };
  if (!isValidCurrency(d.currency)) errors.currency = { key: 'validation.currencyRequired' };
  let minor = null;
  if (!errors.currency) {
    const a = parseAmount(d.amount, d.currency, locale, { allowZero: false });
    if (!a.ok) errors.amount = { key: a.reason === 'empty' ? 'validation.amountRequired' : `validation.amount_${a.reason}`, params: { digits: a.digits } };
    else minor = a.minor;
  }
  const desc = (d.description || '').trim();
  if (!desc) errors.description = { key: 'validation.descriptionRequired' };
  else if (desc.length > LIMITS.nameMax) errors.description = { key: 'validation.tooLong', params: { max: LIMITS.nameMax } };
  if (d.date && !isValidISO(d.date)) errors.date = { key: 'validation.dateInvalid' };
  return { ok: Object.keys(errors).length === 0, errors, minor };
}
