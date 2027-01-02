import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { hasWebGL, useLayout, useReducedMotion, useTheme } from '../hooks';
import { useStore } from '../store';
import { ORDER, layers, scaleNote } from '../data/content';
import type { Mode } from '../data/types';
import Panel from './Panel';
import Pins from './Pins';
import { Key, LayerSwitch, LiveRegion, Tools, TourBar } from './Controls';
import posterLight from '../assets/poster-light.jpg';
import posterDark from '../assets/poster-dark.jpg';

/**
 * The 3D bundle is a separate chunk, fetched only when the visitor points at,
 * touches or tabs to the picture. Until then the page costs one picture.
 */
const fetchScene = () => import('../scene/Scene');
const Scene = lazy(fetchScene);
/** A head start while someone is still choosing. If it fails, pressing a button tries again. */
const headStart = () => { fetchScene().catch(() => {}); };
/** The same content in words. Offered only where the map cannot be shown. */
const ContentArticle = lazy(() => import('./ContentArticle'));

/** If the 3D fails part-way (lost graphics context, no memory), say so, and offer another go or the words. */
class Guard extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Loading({ poster }: { poster: string }) {
  const progress = useStore((s) => s.progress), label = useStore((s) => s.progressLabel), ready = useStore((s) => s.ready);
  const pct = Math.round(progress * 100);
  return (
    <div className={`uem-loading ${ready ? 'is-done' : ''}`} aria-hidden={ready}>
      <img src={poster} alt="" />
      <div className="uem-loading__box">
        <div className="uem-loading__bar" role="progressbar" aria-label="Building the map" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}><span style={{ width: `${pct}%` }} /></div>
        <p>{label ? `${label}…` : 'Fetching the map…'}</p>
      </div>
    </div>
  );
}

export default function MapStage() {
  const { started, start, startTour, setMode, ready, clean, activeId } = useStore();
  const theme = useTheme(), reducedMotion = useReducedMotion(), { phone, sheet } = useLayout();
  const [webgl, setWebgl] = useState(true), [failed, setFailed] = useState(false), [open, setOpen] = useState(false), [reading, setReading] = useState(false), [hint, setHint] = useState<Mode | null>(null), [run, setRun] = useState(0), wrap = useRef<HTMLDivElement>(null), built = useRef(0);
  const poster = theme === 'dark' ? posterDark : posterLight, live = started && !failed, over = live && phone && open, shown = live && (!phone || open);
  useEffect(() => setWebgl(hasWebGL()), []);
  useEffect(() => { if (ready) built.current = performance.now(); }, [ready]);

  useEffect(() => { if (live && !phone) wrap.current?.scrollIntoView({ block: wrap.current.offsetHeight + 170 > window.innerHeight ? 'start' : 'center', behavior: 'auto' }); }, [live, phone]);

  // On a phone the map covers the screen, so hold the page still and let Back close it.
  useEffect(() => { document.documentElement.classList.toggle('uem-lock', over); return () => document.documentElement.classList.remove('uem-lock'); }, [over]);
  useEffect(() => { const f = () => setOpen(false); window.addEventListener('popstate', f); return () => window.removeEventListener('popstate', f); }, []);
  const close = () => (history.state?.uem ? history.back() : setOpen(false));

  const rebuild = () => { useStore.setState({ ready: false, progress: 0, progressLabel: '' }); setFailed(false); setRun((n) => n + 1); };
  // Phones reclaim graphics memory from pages in the background. Build again on return, unless it has only just failed.
  const lost = () => {
    if (performance.now() - built.current < 15000) return setFailed(true);
    const again = () => { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', again); rebuild(); };
    document.addEventListener('visibilitychange', again); again();
  };

  // On a phone the tour is the better first experience, so start with it. Coming back, carry on where you were.
  const go = (mode: Mode) => {
    const s = useStore.getState(), back = s.ready && s.mode === mode && (s.activeId || s.touring); setMode(mode); start();
    if (failed) rebuild();
    if (!phone) return;
    if (!back) startTour(mode);
    history.pushState({ uem: 1 }, ''); setOpen(true);
  };
  const ok = webgl && !failed;

  return (
    <>
    <section className="uem-stage" aria-label="Interactive map">
      {!shown && (
        <div className="uem-poster" onPointerEnter={ok ? headStart : undefined} onFocus={ok ? headStart : undefined}>
          <img className="uem-poster__art" src={poster} width={1920} height={1080} alt="Rendered view of pylons crossing farmland, with a power station and an offshore wind farm on the horizon" />
          {ok ? (
            <div className="uem-poster__pick">
              <h2 className="uem-sr-only">{started ? 'Go back into the map' : 'Choose a layer to start with'}</h2>
              {/* Says what each layer is as you point at it. Screen readers get the same words on the button. */}
              <p aria-hidden="true">{hint ? layers[hint].blurb : started ? 'Go back into the map' : 'Choose a layer to start with'}</p>
              <div className="uem-poster__choices">
                {ORDER.map((m) => (
                  <button key={m} className="uem-choice" onClick={() => go(m)} onPointerEnter={(e) => e.pointerType === 'mouse' && setHint(m)} onPointerLeave={() => setHint(null)} onFocus={() => setHint(m)} onBlur={() => setHint(null)}>{layers[m].title}<span className="uem-sr-only">. {layers[m].blurb}</span></button>
                ))}
              </div>
            </div>
          ) : (
            <div className="uem-poster__cta">
              <h2>{failed ? 'The 3D map stopped working' : 'This browser cannot show the 3D map'}</h2>
              <p>{failed ? 'Your device may have run short of graphics memory.' : 'It needs WebGL, which is unavailable or switched off. Try another browser or device.'}</p>
              <div className="uem-poster__fix">
                {failed && <button className="uem-btn uem-btn--primary" onClick={() => go(useStore.getState().mode)}>Try again</button>}
                <button className="uem-btn uem-btn--ghost" aria-expanded={reading} onClick={() => setReading(!reading)}>{reading ? 'Hide the text' : 'Prefer to read'}</button>
              </div>
            </div>
          )}
        </div>
      )}
      {live && (
        <div className={`uem-canvas-wrap ${clean ? 'is-clean' : ''} ${phone ? 'is-phone' : ''} ${sheet ? 'is-sheet' : ''} ${phone && !sheet ? 'is-side' : ''} ${activeId ? 'has-panel' : ''} ${shown ? '' : 'is-away'}`} ref={wrap} role={over ? 'dialog' : undefined} aria-modal={over || undefined} aria-label={over ? 'Interactive map' : undefined}>
          <Guard key={run} onFail={() => setFailed(true)}>
            <Suspense fallback={null}><Scene theme={theme} reducedMotion={reducedMotion} phone={phone} sheet={sheet} shown={shown} onLost={lost} /></Suspense>
          </Guard>
          {ready && !clean && <Pins />}
          {ready && !clean && <div className="uem-top uem-ui"><LayerSwitch /><TourBar /></div>}
          {ready && !clean && <Key />}
          {ready && !clean && <Panel />}
          {ready && <Tools wrap={wrap} />}
          <Loading poster={poster} />
          {phone && <button className="uem-close" onClick={close} aria-label="Close the map"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>}
          <LiveRegion />
        </div>
      )}
      <p className="uem-stage__note">{scaleNote}</p>
    </section>
    {!ok && reading && <Suspense fallback={null}><ContentArticle /></Suspense>}
    </>
  );
}
