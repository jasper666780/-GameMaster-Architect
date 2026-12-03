/** Expand plural forms: pl('duration.days', { one: '{n} jour', other: '{n} jours' }) */
export const pl = (key, forms) => Object.fromEntries(Object.entries(forms).map(([c, v]) => [`${key}_${c}`, v]));
