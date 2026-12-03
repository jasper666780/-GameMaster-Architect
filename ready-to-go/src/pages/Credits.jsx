import { useEffect, useState } from 'preact/hooks';
import { useT, useStore } from '../state/hooks.js';
import { PageHeader, BackLink, Skeleton, ErrorState } from '../components/ui.jsx';
import { loadCatalog } from '../data/catalog.js';
import { navigate } from '../app/router.js';

export function Credits() {
  const t = useT();
  const cat = useStore(s => ({ v: s.catalog })).v;
  useEffect(() => { loadCatalog().catch(() => {}); }, []);
  return (
    <div class="page"><div class="page-inner">
      <PageHeader back={<BackLink href="#preferences" onClick={e => { e.preventDefault(); navigate('#preferences'); }}>{t('nav.settings')}</BackLink>} title={t('credits.title')} subtitle={t('credits.subtitle')} />
      <section class="card" aria-labelledby="cr-data">
        <h2 id="cr-data" class="card-title">{t('credits.data')}</h2>
        <ul class="credit-list">
          <li><strong>GeoNames</strong> — {t('credits.geonames')} · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a></li>
          <li><strong>Natural Earth</strong> ({t('credits.via')} world-atlas) — {t('credits.naturalEarth')} · {t('credits.publicDomain')}</li>
          <li><strong>Google Fonts</strong> — Cormorant Garamond, Manrope, Noto · SIL Open Font License</li>
        </ul>
      </section>
      <section class="card" aria-labelledby="cr-photos">
        <h2 id="cr-photos" class="card-title">{t('credits.photos')}</h2>
        <p class="small-note">{t('credits.photosNote')}</p>
        {cat.status === 'error' ? <ErrorState onRetry={() => loadCatalog({ force: true }).catch(() => {})} /> : cat.status !== 'ready' ? <Skeleton h={200} /> : (
          <div class="scroll"><table class="credit-table" role="table">
            <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">{t('credits.place')}</th><th role="columnheader" scope="col">{t('credits.photographer')}</th><th role="columnheader" scope="col">{t('credits.licence')}</th><th role="columnheader" scope="col">{t('credits.source')}</th></tr></thead>
            <tbody>{cat.items.map(d => (
              <tr key={d.id} role="row"><td role="cell"><bdi>{d.city}</bdi></td><td role="cell"><bdi>{d.image.credit.artist}</bdi></td>
                <td role="cell">{d.image.credit.licenceUrl ? <a href={d.image.credit.licenceUrl} target="_blank" rel="noopener noreferrer">{d.image.credit.licence}</a> : d.image.credit.licence}</td>
                <td role="cell"><a href={d.image.credit.source} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </div></div>
  );
}
