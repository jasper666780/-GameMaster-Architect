import { Photo } from './Photo.jsx';
import { useT } from '../state/hooks.js';
import { regionName } from '../i18n/format.js';
import { navigate } from '../app/router.js';

export function DestinationCard({ d, headingLevel = 3 }) {
  const t = useT();
  const H = `h${headingLevel}`;
  const go = e => { e.preventDefault(); navigate(`#destination-${d.id}`); };
  return (
    <article class="dest-card card" data-dest={d.id}>
      <a href={`#destination-${d.id}`} onClick={go} class="dest-card-link">
        <Photo src={d.image.card} color={d.image.color} alt="" fallbackLabel={d.city} />
        <div class="dest-card-body">
          <H class="dest-card-title"><bdi>{d.city}</bdi></H>
          <p class="dest-card-country">{regionName(d.cc)}</p>
          <p class="dest-card-tagline">{t(`dest.${d.id}.tagline`)}</p>
          <ul class="dest-tags" aria-label={t('explore.categories')}>
            {d.cats.slice(0, 3).map(c => <li key={c}>{t(`destCat.${c}`)}</li>)}
          </ul>
        </div>
      </a>
    </article>
  );
}
