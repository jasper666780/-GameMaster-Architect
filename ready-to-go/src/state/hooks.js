import { useEffect, useRef, useState, useReducer } from 'preact/hooks';
import { getState, subscribe } from './store.js';
import { t as translate, getLang, onLanguageChange } from '../i18n/engine.js';

export function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every(k => Object.is(a[k], b[k]));
}
/** Subscribe to a slice of state; re-renders only when the slice changes. */
export function useStore(selector, eq = shallowEqual) {
  const [, force] = useReducer(x => x + 1, 0);
  const sel = useRef(selector); sel.current = selector;
  const val = useRef(); val.current = selector(getState());
  useEffect(() => {
    const check = () => {
      const v = sel.current(getState());
      if (!eq(v, val.current)) { val.current = v; force(); }
    };
    const off = subscribe(check);
    check(); // a change between this render and subscribing would otherwise be missed
    return off;
  }, []);
  return val.current;
}
/** Re-render on language change; returns t. */
export function useT() {
  const [, setLang] = useState(getLang());
  useEffect(() => onLanguageChange(setLang), []);
  return translate;
}
/** Current time, refreshed every `ms`. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}
export function useMediaQuery(q) {
  const get = () => { try { return window.matchMedia(q).matches; } catch { return false; } };
  const [m, setM] = useState(get);
  useEffect(() => {
    let mq; try { mq = window.matchMedia(q); } catch { return undefined; }
    const h = () => setM(mq.matches);
    mq.addEventListener?.('change', h);
    return () => mq.removeEventListener?.('change', h);
  }, [q]);
  return m;
}
