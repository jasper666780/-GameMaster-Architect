// Accessible combobox for places: curated destinations + 5,000 largest cities.
// Free text is always allowed; picking a suggestion also stores coordinates.
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { useT, useStore } from '../state/hooks.js';
import { loadCatalog, loadCities, fold } from '../data/catalog.js';
import { regionName } from '../i18n/format.js';
import { Icon } from './Icon.jsx';

export function PlaceSearch({ id, value, onInput, onSelect, placeholder, invalid, describedby, required }) {
  const t = useT();
  const catalog = useStore(s => ({ v: s.catalog.items })).v;
  const [cities, setCities] = useState(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef(null);
  const ensureData = () => { loadCatalog().catch(() => {}); if (!cities) loadCities().then(setCities).catch(() => setCities([])); };
  const q = fold(value);
  const results = useMemo(() => {
    if (q.length < 2) return [];
    const out = [];
    for (const d of catalog) {
      const hay = [d.city, d.id, regionName(d.cc)].map(fold).join(' ');
      if (hay.includes(q)) out.push({ key: 'd-' + d.id, name: d.city, cc: d.cc, lat: d.lat, lon: d.lon, catalogId: d.id, curated: true });
      if (out.length >= 4) break;
    }
    const seen = new Set(out.map(o => fold(o.name) + o.cc));
    if (cities) {
      for (const c of cities) {
        const n = fold(c[0]);
        if (!n.startsWith(q) && !(q.length >= 4 && n.includes(q))) continue;
        const k = n + c[1];
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ key: 'c-' + c[0] + c[1] + c[2], name: c[0], cc: c[1], lat: c[2], lon: c[3] });
        if (out.length >= 8) break;
      }
    }
    return out;
  }, [q, catalog, cities]);
  useEffect(() => { setActive(-1); }, [q]);
  useEffect(() => {
    const close = e => { if (!wrap.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, []);
  const choose = r => { onSelect({ name: r.name, countryCode: r.cc, lat: r.lat, lon: r.lon, catalogId: r.catalogId || null }); setOpen(false); };
  const onKey = e => {
    if (!open && (e.key === 'ArrowDown')) { setOpen(true); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(results.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(-1, a - 1)); }
    else if (e.key === 'Enter' && open && active >= 0 && results[active]) { e.preventDefault(); choose(results[active]); }
    else if (e.key === 'Escape') setOpen(false);
  };
  const listId = `${id}-list`;
  const show = open && results.length > 0;
  return (
    <div class="combo" ref={wrap}>
      <Icon name="pin" class="combo-icon" />
      <input id={id} class="input combo-input" role="combobox" aria-autocomplete="list" aria-expanded={show ? 'true' : 'false'} aria-controls={listId}
        aria-activedescendant={show && active >= 0 ? `${listId}-${active}` : undefined} autocomplete="off" spellcheck={false}
        value={value} placeholder={placeholder} aria-invalid={invalid ? 'true' : undefined} aria-describedby={describedby} aria-required={required ? 'true' : undefined}
        onFocus={() => { ensureData(); setOpen(true); }} onInput={e => { onInput(e.currentTarget.value); setOpen(true); }} onKeyDown={onKey} />
      <ul id={listId} role="listbox" class="combo-list" hidden={!show} aria-label={t('place.suggestions')}>
        {results.map((r, i) => (
          <li key={r.key} id={`${listId}-${i}`} role="option" aria-selected={i === active ? 'true' : 'false'} class={`combo-opt${i === active ? ' is-active' : ''}`}
            onPointerDown={e => e.preventDefault()} onClick={() => choose(r)}>
            <Icon name={r.curated ? 'compass' : 'pin'} size={18} />
            <span class="combo-name">{r.name}</span>
            <span class="combo-meta">{regionName(r.cc)}{r.curated ? ` · ${t('place.curated')}` : ''}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
