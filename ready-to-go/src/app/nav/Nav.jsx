// Navigation: sidebar (≥1200px), labelled icon rail (700–1199px, iPad), bottom tab
// bar + "More" sheet (<700px). All 8 sections are reachable at every width.
import { useEffect, useRef, useState } from 'preact/hooks';
import { NAV_ITEMS, TAB_ITEMS, MORE_ITEMS } from './items.js';
import { Icon } from '../../components/Icon.jsx';
import { useT, useStore } from '../../state/hooks.js';
import { navigate, SECTION } from '../router.js';

function go(e, hash) { e.preventDefault(); navigate(hash); }

function StorageStatus() {
  const t = useT();
  const kind = useStore(s => ({ k: s.backend.kind })).k;
  if (!kind) return null;
  const icon = kind === 'account' ? 'cloud' : kind === 'local' ? 'database' : 'alert';
  return (
    <a class={`storage-pill storage-${kind}`} href="#preferences" onClick={e => go(e, '#preferences')} title={t(`storage.${kind}.short`)}>
      <Icon name={icon} size={16} />
      <span class="storage-pill-text">{t(`storage.${kind}.short`)}</span>
    </a>
  );
}

export function Sidebar() {
  const t = useT();
  const section = useStore(s => ({ v: SECTION[s.route.name] })).v;
  return (
    <nav class="sidebar" aria-label={t('nav.label')}>
      <a class="brand" href="#home" onClick={e => go(e, '#home')}>
        <span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" width="30" height="30"><circle cx="16" cy="16" r="15" fill="none" stroke="currentColor" stroke-width="1.2" /><path d="M16 5l2.6 8.4L27 16l-8.4 2.6L16 27l-2.6-8.4L5 16l8.4-2.6z" fill="currentColor" /></svg></span>
        <span class="brand-text"><span class="brand-name">Ready to Go</span><span class="brand-tag">{t('brand.tagline')}</span></span>
      </a>
      <ul class="nav-list">
        {NAV_ITEMS.map(it => (
          <li key={it.id}>
            <a class={`nav-item${section === it.id ? ' is-active' : ''}${it.id === 'create' ? ' nav-create' : ''}`} href={it.hash} aria-current={section === it.id ? 'page' : undefined} onClick={e => go(e, it.hash)} data-nav={it.id}>
              <Icon name={it.icon} size={22} />
              <span class="nav-label">{t(it.label)}</span>
            </a>
          </li>
        ))}
      </ul>
      <div class="sidebar-foot"><StorageStatus /></div>
    </nav>
  );
}

export function TabBar() {
  const t = useT();
  const section = useStore(s => ({ v: SECTION[s.route.name] })).v;
  const [more, setMore] = useState(false);
  const moreBtn = useRef(null);
  const sheet = useRef(null);
  const moreActive = MORE_ITEMS.includes(section);
  useEffect(() => {
    if (!more) return undefined;
    const key = e => { if (e.key === 'Escape') { setMore(false); moreBtn.current?.focus(); } };
    document.addEventListener('keydown', key);
    queueMicrotask(() => sheet.current?.querySelector('a')?.focus());
    return () => document.removeEventListener('keydown', key);
  }, [more]);
  const items = TAB_ITEMS.map(id => NAV_ITEMS.find(n => n.id === id));
  return (
    <>
      <nav class="tabbar" aria-label={t('nav.label')}>
        {items.map(it => (
          <a key={it.id} class={`tab${section === it.id ? ' is-active' : ''}${it.id === 'create' ? ' tab-create' : ''}`} href={it.hash} aria-current={section === it.id ? 'page' : undefined} onClick={e => { setMore(false); go(e, it.hash); }} data-tab={it.id}>
            <span class="tab-icon"><Icon name={it.icon} size={22} /></span>
            <span class="tab-label">{t(it.label)}</span>
          </a>
        ))}
        <button ref={moreBtn} type="button" class={`tab${moreActive ? ' is-active' : ''}`} aria-expanded={more ? 'true' : 'false'} aria-controls="more-sheet" onClick={() => setMore(m => !m)} data-tab="more">
          <span class="tab-icon"><Icon name="menu" size={22} /></span>
          <span class="tab-label">{t('nav.more')}</span>
        </button>
      </nav>
      {more && <div class="sheet-backdrop" onClick={() => setMore(false)} />}
      <div id="more-sheet" class={`more-sheet${more ? ' is-open' : ''}`} ref={sheet} hidden={!more} role="dialog" aria-label={t('nav.more')}>
        <ul>
          {MORE_ITEMS.map(id => NAV_ITEMS.find(n => n.id === id)).map(it => (
            <li key={it.id}>
              <a class={`more-item${section === it.id ? ' is-active' : ''}`} href={it.hash} aria-current={section === it.id ? 'page' : undefined} onClick={e => { setMore(false); go(e, it.hash); }} data-more={it.id}>
                <Icon name={it.icon} size={22} /><span>{t(it.label)}</span><Icon name="chevron" size={18} class="more-chev" />
              </a>
            </li>
          ))}
        </ul>
        <StorageStatus />
      </div>
    </>
  );
}
