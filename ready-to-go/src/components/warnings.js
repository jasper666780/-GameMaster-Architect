// Schedule-check warnings (domain/schedule-checks.js) as sentences in the app language.
// Shared by the itinerary and the assistant's change previews.
import { formatTime } from '../i18n/format.js';

export function scheduleWarningText(t, w, settings) {
  const p = w.params || {};
  switch (w.type) {
    case 'overlap': return t('warn.overlap', { name: p.name, start: formatTime(p.start, settings), end: formatTime(p.end, settings) });
    case 'long': return t('warn.long', { hours: p.hours });
    case 'mealTime': return t(`warn.mealTime.${p.meal}`);
    case 'outsideWindow': return t('warn.outsideWindow', { start: formatTime(p.start, settings), end: formatTime(p.end, settings) });
    case 'tightTransfer': return t('warn.tightTransfer', { from: p.from, gap: p.gap, need: p.need });
    case 'packedDay': return t('warn.packedDay', { hours: p.hours });
    default: return w.type;
  }
}
