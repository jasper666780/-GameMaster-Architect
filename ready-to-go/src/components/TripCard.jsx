import { Photo } from './Photo.jsx';
import { Badge, IconButton, LinkButton } from './ui.jsx';
import { Icon } from './Icon.jsx';
import { useT, useStore } from '../state/hooks.js';
import { tripStatus, tripDuration } from '../domain/trips.js';
import { STATUS_TONE } from '../domain/status-tone.js';
import { formatDateRange, formatTime, durationText, travellersText, money, regionName } from '../i18n/format.js';
import { catalogFor } from '../state/selectors.js';
import { navigate } from '../app/router.js';

export function StatusBadge({ trip, now }) {
  const t = useT();
  const st = tripStatus(trip, now);
  return <Badge tone={STATUS_TONE[st]}>{t(`status.${st}`)}</Badge>;
}
export function tripDatesText(trip, settings) {
  if (trip.tripType === 'half_day' || trip.tripType === 'full_day') return `${formatDateRange(trip.startDate, trip.startDate, settings)} · ${formatTime(trip.startTime, settings)}–${formatTime(trip.endTime, settings)}`;
  return formatDateRange(trip.startDate, trip.endDate, settings);
}

export function TripCard({ trip, onDelete, compact = false, now }) {
  const t = useT();
  const settings = useStore(s => ({ v: s.settings })).v;
  const catalog = useStore(s => ({ v: s.catalog.items })).v;
  const dest = catalogFor(trip, catalog);
  const open = e => { e.preventDefault(); navigate(`#trip-${trip.id}`); };
  return (
    <article class={`trip-card card${compact ? ' is-compact' : ''}`} data-trip-id={trip.id} aria-labelledby={`tc-${trip.id}`}>
      <a class="trip-card-media" href={`#trip-${trip.id}`} onClick={open} tabIndex={-1} aria-hidden="true">
        <Photo src={dest?.image.card} color={dest?.image.color || '#d9cdb5'} fallbackLabel={trip.destination?.name} />
        <span class="trip-card-badges"><StatusBadge trip={trip} now={now} />{trip.sample && <Badge tone="sample">{t('trip.sample')}</Badge>}</span>
      </a>
      <div class="trip-card-body">
        <h3 class="trip-card-title" id={`tc-${trip.id}`}>
          <a href={`#trip-${trip.id}`} onClick={open}><bdi>{trip.destination?.name}</bdi></a>
        </h3>
        {trip.destination?.countryCode && <p class="trip-card-country">{regionName(trip.destination.countryCode)}</p>}
        <dl class="trip-facts">
          <div><dt><Icon name="calendar" size={16} /><span class="visually-hidden">{t('trip.dates')}</span></dt><dd>{tripDatesText(trip, settings)}</dd></div>
          <div><dt><Icon name="clock" size={16} /><span class="visually-hidden">{t('trip.duration')}</span></dt><dd>{durationText(tripDuration(trip))}</dd></div>
          <div><dt><Icon name="users" size={16} /><span class="visually-hidden">{t('trip.travellers')}</span></dt><dd>{travellersText(trip.travellers)}</dd></div>
          {!compact && <div><dt><Icon name="wallet" size={16} /><span class="visually-hidden">{t('trip.budget')}</span></dt><dd>{trip.budget?.amountMinor ? money(trip.budget.amountMinor, trip.budget.currency) : t('trip.noBudget')}</dd></div>}
        </dl>
      </div>
      <div class="trip-card-actions">
        <LinkButton href={`#trip-${trip.id}`} variant="primary" size="sm" onClick={open} aria-label={t('actions.openNamed', { name: trip.destination?.name })}>{t('actions.open')}</LinkButton>
        <LinkButton href={`#edit-${trip.id}`} variant="ghost" icon="edit" onClick={e => { e.preventDefault(); navigate(`#edit-${trip.id}`); }} aria-label={t('actions.editNamed', { name: trip.destination?.name })}>{t('actions.edit')}</LinkButton>
        {!compact && <LinkButton href={`#itinerary-${trip.id}`} variant="ghost" icon="route" onClick={e => { e.preventDefault(); navigate(`#itinerary-${trip.id}`); }} aria-label={t('actions.itineraryNamed', { name: trip.destination?.name })}>{t('nav.itinerary')}</LinkButton>}
        {!compact && <LinkButton href={`#budget-${trip.id}`} variant="ghost" icon="wallet" onClick={e => { e.preventDefault(); navigate(`#budget-${trip.id}`); }} aria-label={t('actions.budgetNamed', { name: trip.destination?.name })}>{t('nav.budget')}</LinkButton>}
        {onDelete && <IconButton icon="trash" variant="danger-ghost" label={t('actions.deleteNamed', { name: trip.destination?.name })} onClick={() => onDelete(trip)} />}
      </div>
    </article>
  );
}
