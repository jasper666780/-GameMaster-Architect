// Bundled destination photo: shows the image's own flat colour while loading, fades
// in, and falls back to an elegant tile with the place name if the file can't load.
import { useEffect, useRef, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';

export function Photo({ src, alt = '', color = '#d9cdb5', class: cls = '', eager, fallbackLabel, children }) {
  const [state, setState] = useState(src ? 'loading' : 'error');
  // The image can arrive after first render (e.g. once the destination catalogue loads): start over when it changes.
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setState(src ? 'loading' : 'error'); }, [src]);
  return (
    <div class={`photo photo-${state} ${cls}`} style={{ backgroundColor: color }}>
      {src && state !== 'error' && (
        <img key={src} src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onLoad={() => setState('ready')} onError={() => setState('error')} />
      )}
      {state === 'error' && (
        <div class="photo-fallback" aria-hidden={alt ? undefined : 'true'} role={alt ? 'img' : undefined} aria-label={alt || undefined}>
          <Icon name="image" size={26} />
          {fallbackLabel && <span>{fallbackLabel}</span>}
        </div>
      )}
      {children}
    </div>
  );
}
