// Shared UI primitives.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';
import { useT } from '../state/hooks.js';

export function Button({ variant = 'secondary', size, icon, iconEnd, busy, children, class: cls = '', type = 'button', ...rest }) {
  const t = useT();
  return (
    <button type={type} class={`btn btn-${variant}${size ? ' btn-' + size : ''}${busy ? ' is-busy' : ''} ${cls}`} aria-busy={busy ? 'true' : undefined} disabled={rest.disabled || busy} {...rest}>
      {busy ? <span class="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} /> : null}
      {children != null && <span class="btn-label">{children}</span>}
      {busy && <span class="visually-hidden">{t('states.working')}</span>}
      {iconEnd && !busy ? <Icon name={iconEnd} /> : null}
    </button>
  );
}
export function LinkButton({ href, variant = 'secondary', size, icon, iconEnd, children, class: cls = '', ...rest }) {
  return (
    <a href={href} class={`btn btn-${variant}${size ? ' btn-' + size : ''} ${cls}`} {...rest}>
      {icon ? <Icon name={icon} /> : null}
      <span class="btn-label">{children}</span>
      {iconEnd ? <Icon name={iconEnd} /> : null}
    </a>
  );
}
export function IconButton({ icon, label, variant = 'ghost', class: cls = '', ...rest }) {
  return (
    <button type="button" class={`icon-btn icon-btn-${variant} ${cls}`} aria-label={label} title={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

/** Field wrapper: label, required marker, hint, error (linked via aria-describedby). */
export function Field({ id, label, required, hint, error, warning, children, class: cls = '', optionalText }) {
  const t = useT();
  return (
    <div class={`field${error ? ' has-error' : ''} ${cls}`}>
      {label && (
        <label class="field-label" for={id}>
          {label}
          {required ? <span class="req" aria-hidden="true">*</span> : optionalText ? <span class="opt">{optionalText}</span> : null}
          {required && <span class="visually-hidden"> ({t('form.required')})</span>}
        </label>
      )}
      {children}
      {hint && !error && <p class="field-hint" id={`${id}-hint`}>{hint}</p>}
      {error && <p class="field-error" id={`${id}-error`} role="alert"><Icon name="alert" size={16} />{error}</p>}
      {warning && !error && <p class="field-warning" id={`${id}-warning`}><Icon name="info" size={16} />{warning}</p>}
    </div>
  );
}
export const describedBy = (id, { hint, error, warning }) => [error ? `${id}-error` : hint ? `${id}-hint` : null, warning && !error ? `${id}-warning` : null].filter(Boolean).join(' ') || undefined;

export function Segmented({ name, value, options, onChange, label, size, idPrefix }) {
  return (
    <div class={`segmented${size ? ' segmented-' + size : ''}`} role="radiogroup" aria-label={label}>
      {options.map(o => (
        <label key={o.value} class={`seg-opt${value === o.value ? ' is-on' : ''}`}>
          <input type="radio" name={name} value={o.value} id={idPrefix ? `${idPrefix}-${o.value}` : undefined} checked={value === o.value} onChange={() => onChange(o.value)} />
          {o.icon && <Icon name={o.icon} size={18} />}
          <span>{o.label}</span>
          {o.count != null && <span class="seg-count">{o.count}</span>}
        </label>
      ))}
    </div>
  );
}
export function ChipGroup({ label, options, values, onToggle, name, idPrefix }) {
  return (
    <div class="chips" role="group" aria-label={label}>
      {options.map(o => {
        const on = values.includes(o.value);
        return (
          <button type="button" key={o.value} id={idPrefix ? `${idPrefix}-${o.value}` : undefined} class={`chip${on ? ' is-on' : ''}`} aria-pressed={on ? 'true' : 'false'} onClick={() => onToggle(o.value)} data-name={name}>
            {on && <Icon name="check" size={16} />}
            {o.icon && !on && <Icon name={o.icon} size={16} />}
            <span>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
export function Stepper({ id, value, onChange, min = 0, max = 50, label, error, describedby }) {
  const n = /^\d+$/.test(String(value)) ? Number(value) : null;
  const t = useT();
  return (
    <div class={`stepper${error ? ' has-error' : ''}`}>
      <button type="button" class="stepper-btn" aria-label={t('form.decrease', { label })} disabled={n == null || n <= min} onClick={() => onChange(String(Math.max(min, (n ?? min) - 1)))}>−</button>
      <input id={id} class="input stepper-input" inputMode="numeric" value={value} onInput={e => onChange(e.currentTarget.value)} aria-invalid={error ? 'true' : undefined} aria-describedby={describedby} autocomplete="off" />
      <button type="button" class="stepper-btn" aria-label={t('form.increase', { label })} disabled={n != null && n >= max} onClick={() => onChange(String(Math.min(max, (n ?? min - 1) + 1)))}>+</button>
    </div>
  );
}
export function Badge({ tone = 'neutral', icon, children }) {
  return <span class={`badge badge-${tone}`}>{icon && <Icon name={icon} size={14} />}{children}</span>;
}
export function Card({ children, class: cls = '', as: Tag = 'section', ...rest }) {
  return <Tag class={`card ${cls}`} {...rest}>{children}</Tag>;
}
export function Skeleton({ w = '100%', h = 16, r, class: cls = '' }) {
  return <span class={`skeleton ${cls}`} style={{ width: w, height: typeof h === 'number' ? `${h}px` : h, borderRadius: r }} aria-hidden="true" />;
}
export function SkeletonCards({ count = 3, kind = 'trip' }) {
  const t = useT();
  return (
    <div class={`grid-cards skel-${kind}`} role="status" aria-label={t('states.loading')}>
      {Array.from({ length: count }, (_, i) => (
        <div class="card skel-card" key={i}>
          <Skeleton h={kind === 'trip' || kind === 'dest' ? 160 : 60} r="12px" />
          <div class="skel-lines"><Skeleton w="60%" h={22} /><Skeleton w="85%" /><Skeleton w="40%" /></div>
        </div>
      ))}
      <span class="visually-hidden">{t('states.loading')}</span>
    </div>
  );
}
export function EmptyState({ icon = 'suitcase', title, body, children, art }) {
  return (
    <div class="empty">
      <div class="empty-art" aria-hidden="true">{art || <Icon name={icon} size={34} />}</div>
      <h2 class="empty-title">{title}</h2>
      {body && <p class="empty-body">{body}</p>}
      {children && <div class="empty-actions">{children}</div>}
    </div>
  );
}
export function ErrorState({ title, body, onRetry, retrying, children }) {
  const t = useT();
  return (
    <div class="error-state" role="alert">
      <div class="empty-art error-art" aria-hidden="true"><Icon name="alert" size={30} /></div>
      <h2 class="empty-title">{title || t('states.errorTitle')}</h2>
      <p class="empty-body">{body || t('states.errorBody')}</p>
      <div class="empty-actions">
        {onRetry && <Button variant="primary" icon="refresh" onClick={onRetry} busy={retrying}>{t('states.retry')}</Button>}
        {children}
      </div>
    </div>
  );
}
export function Notice({ tone = 'info', icon, title, children, actions }) {
  return (
    <div class={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name={icon || (tone === 'error' || tone === 'warn' ? 'alert' : 'info')} size={20} />
      <div class="notice-body">{title && <strong class="notice-title">{title}</strong>}{children && <div>{children}</div>}</div>
      {actions && <div class="notice-actions">{actions}</div>}
    </div>
  );
}
export function Meter({ value, max = 100, tone, label, valueText }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const over = value > max;
  return (
    <div class={`meter${over ? ' is-over' : ''}${tone ? ' meter-' + tone : ''}`} role="meter" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)} aria-label={label} aria-valuetext={valueText}>
      <span class="meter-fill" style={{ inlineSize: `${pct}%` }} />
    </div>
  );
}
export function PageHeader({ title, subtitle, actions, back, eyebrow }) {
  return (
    <header class="page-header">
      <div class="page-header-text">
        {back}
        {eyebrow && <p class="page-eyebrow">{eyebrow}</p>}
        <h1 class="page-title" tabIndex={-1} id="page-title">{title}</h1>
        {subtitle && <p class="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div class="page-actions">{actions}</div>}
    </header>
  );
}
export function BackLink({ href, children, onClick }) {
  return <a class="back-link" href={href} onClick={onClick}><Icon name="back" size={18} /><span>{children}</span></a>;
}
/** Disclosure menu for secondary actions. */
export function Menu({ label, icon = 'more', items, align = 'end' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const btn = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = e => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const key = e => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    queueMicrotask(() => ref.current?.querySelector('.menu-item:not([disabled])')?.focus());
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  const onKey = e => {
    const els = [...(ref.current?.querySelectorAll('.menu-item:not([disabled])') || [])];
    const i = els.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); els[(i + 1) % els.length]?.focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); els[(i - 1 + els.length) % els.length]?.focus(); }
  };
  return (
    <div class="menu-wrap" ref={ref}>
      <button ref={btn} type="button" class="icon-btn icon-btn-ghost" aria-haspopup="menu" aria-expanded={open ? 'true' : 'false'} aria-label={label} title={label} onClick={() => setOpen(o => !o)}>
        <Icon name={icon} />
      </button>
      {open && (
        <div class={`menu menu-${align}`} role="menu" onKeyDown={onKey}>
          {items.filter(Boolean).map((it, i) => it.separator ? <div class="menu-sep" key={i} role="separator" /> : (
            <button type="button" role="menuitem" key={i} class={`menu-item${it.danger ? ' is-danger' : ''}`} disabled={it.disabled} onClick={() => { setOpen(false); btn.current?.focus(); it.onSelect(); }}>
              {it.icon && <Icon name={it.icon} size={18} />}<span>{it.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function VisuallyHidden({ children }) { return <span class="visually-hidden">{children}</span>; }
/** Error summary at the top of a form: links focus each problem field. */
export function ErrorSummary({ errors, labels, formId }) {
  const t = useT();
  const ref = useRef(null);
  const entries = Object.entries(errors);
  useEffect(() => { if (entries.length) ref.current?.focus(); }, [entries.length]);
  if (!entries.length) return null;
  return (
    <div class="error-summary" role="alert" tabIndex={-1} ref={ref} aria-labelledby={`${formId}-errsum`}>
      <h2 id={`${formId}-errsum`} class="error-summary-title"><Icon name="alert" size={18} />{t('form.errorSummary', { count: entries.length, n: entries.length })}</h2>
      <ul>
        {entries.map(([field, msg]) => (
          <li key={field}><a href={`#${formId}-${field}`} onClick={e => { e.preventDefault(); const el = document.getElementById(`${formId}-${field}`); el?.focus(); el?.scrollIntoView({ block: 'center', behavior: 'smooth' }); }}>{labels[field] ? `${labels[field]}: ` : ''}{msg}</a></li>
        ))}
      </ul>
    </div>
  );
}
