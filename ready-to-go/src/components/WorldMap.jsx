// A genuinely interactive vector world map (d3-geo + d3-zoom): real projection and
// coordinates, pan/zoom by mouse, touch pinch, keyboard and buttons, markers, great-
// circle routes, and click-to-pin. Country outlines only — no street tiles (stated in UI).
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo';
import { zoom as d3zoom, zoomIdentity } from 'd3-zoom';
import { select, pointer } from 'd3-selection';
import 'd3-transition';
import { feature, mesh } from 'topojson-client';
import { useT } from '../state/hooks.js';
import { Icon } from './Icon.jsx';
import { Button, ErrorState } from './ui.jsx';
import { number } from '../i18n/format.js';

let geoCache = null;
async function loadGeo(onProgress) {
  if (geoCache) return geoCache;
  const res = await fetch('geo/countries-50m.json');
  if (!res.ok) throw new Error(String(res.status));
  const total = Number(res.headers.get('content-length')) || 0;
  let text;
  if (res.body && res.body.getReader) {
    const reader = res.body.getReader(); const chunks = []; let got = 0;
    for (;;) { const { done, value } = await reader.read(); if (done) break; chunks.push(value); got += value.length; onProgress?.(got, total); }
    const all = new Uint8Array(got); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
    text = new TextDecoder().decode(all);
  } else text = await res.text();
  const topo = JSON.parse(text);
  geoCache = { land: feature(topo, topo.objects.land), borders: mesh(topo, topo.objects.countries, (a, b) => a !== b) };
  return geoCache;
}

const reduceMotion = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

export function WorldMap({ markers, routes, selectedId, onSelect, pinMode, onPin, fitKey, label }) {
  const t = useT();
  const wrap = useRef(null);
  const svgRef = useRef(null);
  const zoomRef = useRef(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [geo, setGeo] = useState(geoCache);
  const [status, setStatus] = useState(geoCache ? 'ready' : 'loading');
  const [progress, setProgress] = useState({ got: 0, total: 0 });
  const [tf, setTf] = useState(zoomIdentity);
  const fetchGeo = () => { setStatus('loading'); loadGeo((got, total) => setProgress({ got, total })).then(g => { setGeo(g); setStatus('ready'); }).catch(() => setStatus('error')); };
  useEffect(() => { if (!geoCache) fetchGeo(); }, []);
  useEffect(() => {
    const el = wrap.current; if (!el) return undefined;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [status]);
  const projection = useMemo(() => (size.w ? geoNaturalEarth1().fitExtent([[8, 8], [size.w - 8, size.h - 8]], { type: 'Sphere' }) : null), [size.w, size.h]);
  const path = useMemo(() => (projection ? geoPath(projection) : null), [projection]);
  const paths = useMemo(() => (path && geo ? { sphere: path({ type: 'Sphere' }), grat: path(geoGraticule10()), land: path(geo.land), borders: path(geo.borders) } : null), [path, geo]);
  useEffect(() => {
    if (!svgRef.current || !size.w) return undefined;
    const z = d3zoom().scaleExtent([1, 80]).translateExtent([[0, 0], [size.w, size.h]]).extent([[0, 0], [size.w, size.h]]).on('zoom', e => setTf(e.transform));
    zoomRef.current = z;
    select(svgRef.current).call(z).on('dblclick.zoom', null);
    return () => select(svgRef.current).on('.zoom', null);
  }, [size.w, size.h, status]);
  const apply = (fn, animate = true) => { const s = select(svgRef.current); if (!zoomRef.current) return; (animate && !reduceMotion() ? s.transition().duration(350) : s).call(fn); };
  const zoomBy = k => apply(sel => sel.call(zoomRef.current.scaleBy, k));
  const reset = () => apply(sel => sel.call(zoomRef.current.transform, zoomIdentity));
  const panBy = (dx, dy) => apply(sel => sel.call(zoomRef.current.translateBy, dx / tf.k, dy / tf.k), false);
  // Fit to the markers that matter (fitKey changes when the trip/day changes).
  useEffect(() => {
    if (!projection || !zoomRef.current || status !== 'ready') return;
    const pts = markers.filter(m => m.fit).map(m => projection([m.lon, m.lat])).filter(Boolean);
    if (!pts.length) { reset(); return; }
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const pad = 60;
    const k = Math.min(40, Math.max(1, Math.min((size.w - pad * 2) / Math.max(x1 - x0, 1), (size.h - pad * 2) / Math.max(y1 - y0, 1))));
    const kk = pts.length === 1 ? Math.min(12, 40) : k;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    apply(sel => sel.call(zoomRef.current.transform, zoomIdentity.translate(size.w / 2 - cx * kk, size.h / 2 - cy * kk).scale(kk)));
  }, [fitKey, projection, status]);
  const onKey = e => {
    const step = 60;
    if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomBy(1.6); }
    else if (e.key === '-' || e.key === '_') { e.preventDefault(); zoomBy(1 / 1.6); }
    else if (e.key === '0') { e.preventDefault(); reset(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); panBy(step, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); panBy(-step, 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); panBy(0, step); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); panBy(0, -step); }
  };
  const onClick = e => {
    if (!pinMode || !projection) return;
    const [x, y] = pointer(e, svgRef.current);
    const [px, py] = tf.invert([x, y]);
    const ll = projection.invert([px, py]);
    if (!ll || !Number.isFinite(ll[0]) || Math.abs(ll[1]) > 90) return;
    onPin({ lon: Math.round(ll[0] * 1e4) / 1e4, lat: Math.round(ll[1] * 1e4) / 1e4 });
  };
  if (status === 'error') return <div class="map-frame map-error"><ErrorState title={t('map.loadErrorTitle')} body={t('map.loadErrorBody')} onRetry={fetchGeo} /></div>;
  const pct = progress.total ? Math.round((progress.got / progress.total) * 100) : null;
  return (
    <div class={`map-frame${pinMode ? ' is-pinning' : ''}`}>
      <div class="map-canvas" ref={wrap}>
        {status === 'loading' && (
          <div class="map-loading" role="status">
            <div class="map-progress"><span style={{ inlineSize: pct != null ? `${pct}%` : '35%' }} class={pct == null ? 'indeterminate' : ''} /></div>
            <p>{t('map.loading')} {pct != null ? `${pct}%` : `${number(Math.round(progress.got / 1024))} KB`}</p>
          </div>
        )}
        {status === 'ready' && size.w > 0 && paths && (
          <svg ref={svgRef} width={size.w} height={size.h} class="map-svg" role="application" aria-label={label} aria-describedby="map-keys" tabindex="0" onKeyDown={onKey} onClick={onClick} data-k={tf.k.toFixed(3)} data-x={tf.x.toFixed(1)}>
            <g transform={tf.toString()}>
              <path d={paths.sphere} class="map-ocean" />
              <path d={paths.grat} class="map-grat" />
              <path d={paths.land} class="map-land" />
              <path d={paths.borders} class="map-borders" />
              {routes.map(r => <path key={r.id} d={path({ type: 'LineString', coordinates: r.coords })} class={`map-route route-${r.tone || 'navy'}`} />)}
            </g>
            <g class="map-markers">
              {markers.map(m => {
                const p = projection([m.lon, m.lat]);
                if (!p) return null;
                const [x, y] = tf.apply(p);
                if (x < -20 || y < -20 || x > size.w + 20 || y > size.h + 20) return null;
                const sel = m.id === selectedId;
                return (
                  <g key={m.id} class={`mk mk-${m.kind}${sel ? ' is-selected' : ''}`} transform={`translate(${x},${y})`} data-marker={m.id}
                    role="button" tabindex={m.kind === 'dest' ? '-1' : '0'} aria-label={m.label} aria-pressed={sel ? 'true' : 'false'}
                    onClick={e => { if (pinMode) return; /* let the click pin the spot */ e.stopPropagation(); onSelect(m.id); }}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onSelect(m.id); } }}>
                    <circle r={22} class="mk-hit" />
                    {m.kind === 'stop' ? <><circle r={sel ? 13 : 11} class="mk-dot" /><text class="mk-num" y={4}>{m.num}</text></> : <circle r={sel ? 8 : m.kind === 'trip' ? 7 : 5} class="mk-dot" />}
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </div>
      {status === 'ready' && (
        <div class="map-controls" role="group" aria-label={t('map.controls')}>
          <button type="button" class="map-btn" onClick={() => zoomBy(1.6)} aria-label={t('map.zoomIn')} title={t('map.zoomIn')}><Icon name="plus" /></button>
          <button type="button" class="map-btn" onClick={() => zoomBy(1 / 1.6)} aria-label={t('map.zoomOut')} title={t('map.zoomOut')}><Icon name="zoomOut" /></button>
          <button type="button" class="map-btn" onClick={reset} aria-label={t('map.reset')} title={t('map.reset')}><Icon name="globe" /></button>
        </div>
      )}
      <p id="map-keys" class="visually-hidden">{t('map.keys')}</p>
    </div>
  );
}
