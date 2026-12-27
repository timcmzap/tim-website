import { useEffect, useState } from 'react';

/**
 * Watches the site's own theme switch. assets/main.js sets data-theme on the
 * root element; we mirror it so the 3D scene can move between warm daylight
 * and dusk rather than ignoring the toggle.
 */
export function useTheme(): 'light' | 'dark' {
  const read = () =>
    document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

  const [theme, setTheme] = useState<'light' | 'dark'>(read);

  useEffect(() => {
    const obs = new MutationObserver(() => setTheme(read()));
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => obs.disconnect();
  }, []);

  return theme;
}

/** True when the visitor has asked the OS to reduce motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query), f = () => setOn(mq.matches);
    f();
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, [query]);
  return on;
}

/** A handset, whichever way it is held. A narrow window counts too. */
const handset = () => window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 500;

/**
 * How the map is laid out.
 * - phone: opens over the whole screen, with a lighter world.
 * - sheet: held upright, so topics open as a sheet from the bottom.
 */
export function useLayout(): { phone: boolean; sheet: boolean } {
  const [hand] = useState(handset), narrow = useMedia('(max-width: 760px)'), upright = useMedia('(max-aspect-ratio: 11/10)');
  const phone = hand || narrow;
  return { phone, sheet: phone && upright };
}

/** Cheap WebGL capability probe, so we can fall back rather than crash. */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}
