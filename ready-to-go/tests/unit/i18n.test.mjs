// Translation completeness and RTL hygiene. Runs against the generated locale files
// (src/i18n/locales/*.json), so run `npm run build` (or make-locales) first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { LANGUAGES } from '../../src/i18n/languages.js';
import * as C from '../../src/domain/constants.js';
import * as S from '../../src/settings/defaults.js';

const root = new URL('../../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');
const loadLocale = code => JSON.parse(read(`src/i18n/locales/${code}.json`));
const en = loadLocale('en');
const CATS = ['zero', 'one', 'two', 'few', 'many', 'other'];
const PLURAL_RE = new RegExp(`^(.*)_(${CATS.join('|')})$`);
const pluralBases = new Set(Object.keys(en).filter(k => k.endsWith('_other')).map(k => k.slice(0, -'_other'.length)));
const placeholders = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort();
const exists = key => en[key] != null || en[`${key}_other`] != null;

/** A plural category that matches exactly one integer (Hebrew "two" = 2) may spell the number out instead of using {n}. */
function exactCategory(intl, cat) {
  const pr = new Intl.PluralRules(intl);
  let hits = 0;
  for (let n = 0; n <= 1000; n++) if (pr.select(n) === cat) hits++;
  return hits === 1;
}

test('registry: 17 languages, each with a locale file; Arabic and Hebrew are right-to-left', () => {
  assert.equal(LANGUAGES.length, 17);
  const files = readdirSync(new URL('src/i18n/locales/', root)).map(f => f.replace(/\.json$/, '')).sort();
  assert.deepEqual(files, LANGUAGES.map(l => l.code).sort());
  for (const l of LANGUAGES) assert.equal(l.dir, ['ar', 'he'].includes(l.code) ? 'rtl' : 'ltr', l.code);
  for (const l of LANGUAGES) assert.doesNotThrow(() => new Intl.PluralRules(l.intl), l.code);
});

for (const lang of LANGUAGES) {
  test(`locale ${lang.code}: complete, no extras, no empty values, placeholders match English`, () => {
    const dict = loadLocale(lang.code);
    const problems = [];
    // every non-plural English key
    for (const k of Object.keys(en)) {
      const m = k.match(PLURAL_RE);
      if (m && pluralBases.has(m[1])) continue;
      if (dict[k] == null) problems.push(`missing ${k}`);
    }
    // every plural category this language uses
    const cats = new Intl.PluralRules(lang.intl).resolvedOptions().pluralCategories;
    for (const b of pluralBases) for (const c of cats) if (dict[`${b}_${c}`] == null) problems.push(`missing plural ${b}_${c}`);
    // values
    for (const [k, v] of Object.entries(dict)) {
      if (typeof v !== 'string' || !v.trim()) { problems.push(`empty ${k}`); continue; }
      const m = k.match(PLURAL_RE);
      const base = m && pluralBases.has(m[1]) ? m[1] : null;
      const ref = base ? en[`${base}_other`] : en[k];
      if (ref == null) { problems.push(`extra ${k}`); continue; }
      let want = placeholders(ref);
      const got = placeholders(v);
      if (base && m[2] !== 'other' && !got.includes('n') && exactCategory(lang.intl, m[2])) want = want.filter(p => p !== 'n');
      if (want.join() !== got.join()) problems.push(`placeholders ${k}: {${got}} vs English {${want}}`);
    }
    assert.deepEqual(problems, [], problems.slice(0, 15).join('\n'));
  });
}

test('locales are actually translated (not copies of English)', () => {
  // Brand and proper nouns stay; the rest of the interface should differ from English.
  for (const lang of LANGUAGES.filter(l => l.code !== 'en')) {
    const dict = loadLocale(lang.code);
    const keys = Object.keys(en).filter(k => !k.startsWith('dest.') && dict[k] != null && en[k].length > 12);
    const same = keys.filter(k => dict[k] === en[k]);
    assert.ok(same.length / keys.length < 0.03, `${lang.code}: ${same.length}/${keys.length} identical to English, e.g. ${same.slice(0, 5).join(', ')}`);
  }
});

test('every destination has a translated tagline and description in every language', () => {
  const ids = JSON.parse(read('public/data/destinations.json')).map(d => d.id);
  assert.equal(ids.length, 40);
  for (const lang of LANGUAGES) {
    const dict = loadLocale(lang.code);
    for (const id of ids) for (const f of ['tagline', 'about']) assert.ok(dict[`dest.${id}.${f}`], `${lang.code} dest.${id}.${f}`);
  }
});

function sourceFiles(dir = 'src/') {
  const out = [];
  for (const e of readdirSync(new URL(dir, root), { withFileTypes: true })) {
    if (e.isDirectory()) out.push(...sourceFiles(`${dir}${e.name}/`));
    else if (/\.(jsx?|mjs)$/.test(e.name)) out.push(`${dir}${e.name}`);
  }
  return out;
}

test('every literal translation key used in the source exists in English', () => {
  const missing = [];
  for (const f of sourceFiles()) {
    const src = read(f);
    for (const m of src.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) if (!exists(m[1])) missing.push(`${f}: ${m[1]}`);
    for (const m of src.matchAll(/\b(?:key|labelKey|titleKey|bodyKey|hintKey)\s*:\s*['"]([a-z][\w]*\.[\w.]+)['"]/g)) if (!exists(m[1])) missing.push(`${f}: ${m[1]}`);
  }
  assert.deepEqual(missing, []);
});

test('every vocabulary value has its translation key (keys built at runtime)', () => {
  const families = {
    'tripType.': C.TRIP_TYPES, 'style.': C.TRAVEL_STYLES, 'interest.': C.INTEREST_SUGGESTIONS, 'req.': C.REQUIREMENT_SUGGESTIONS,
    'actCat.': C.ACTIVITY_CATEGORIES, 'expCat.': C.EXPENSE_CATEGORIES, 'destCat.': C.DEST_CATEGORIES, 'region.': C.REGIONS,
    'replan.': C.REPLAN_REASONS, 'budget.kind.': C.EXPENSE_KINDS, 'status.': ['upcoming', 'in_progress', 'completed', 'all'],
    'trips.sort.': ['newest', 'oldest', 'departure', 'destination'],
    'settings.date.': S.DATE_FORMATS, 'settings.time.': S.TIME_FORMATS, 'settings.theme.': S.THEMES, 'settings.units.': S.UNITS,
    'pref.pace.': S.PACES, 'pref.budget.': S.BUDGET_STYLES, 'pref.food.': S.FOOD_PREFS, 'pref.acc.': S.ACCOMMODATION_PREFS,
    'pref.access.': S.ACCESSIBILITY_PREFS, 'pref.act.': S.ACTIVITY_PREFS, 'pref.crowds.': S.CROWD_PREFS,
    'validation.amount_': ['empty', 'invalid', 'negative', 'decimals', 'too_large', 'zero'],
    'validation.rate_': ['empty', 'invalid', 'range'],
    'storage.error.': ['unavailable', 'busy', 'not_allowed', 'revoked', 'quota_exceeded', 'too_large', 'corrupt', 'timeout'],
    'settings.importReason.': ['not_json', 'not_ours', 'too_big'],
    'warn.mealTime.': ['breakfast', 'dinner'],
  };
  const missing = [];
  for (const [prefix, values] of Object.entries(families)) for (const v of values) if (!exists(prefix + v)) missing.push(prefix + v);
  for (const v of C.TRIP_TYPES) if (!exists(`tripType.${v}.hint`)) missing.push(`tripType.${v}.hint`);
  for (const v of C.REQUIREMENT_SUGGESTIONS) if (!exists(`req.${v}.text`)) missing.push(`req.${v}.text`);
  for (const kind of ['account', 'local', 'memory']) for (const p of ['short', 'title', 'body']) if (!exists(`storage.${kind}.${p}`)) missing.push(`storage.${kind}.${p}`);
  assert.deepEqual(missing, []);
});

test('CSS uses logical properties only (no physical left/right), so right-to-left layouts mirror', () => {
  const offenders = [];
  const physical = /(?:^|[\s;{])(?:margin|padding|border)-(?:left|right)\b|(?:^|[\s;{])(?:left|right)\s*:|text-align:\s*(?:left|right)|float:\s*(?:left|right)|clear:\s*(?:left|right)/;
  for (const e of readdirSync(new URL('src/styles/', root))) {
    if (!e.endsWith('.css')) continue;
    read(`src/styles/${e}`).split('\n').forEach((line, i) => {
      const code = line.replace(/\/\*.*?\*\//g, '');
      if (physical.test(code)) offenders.push(`${e}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(offenders, []);
});
