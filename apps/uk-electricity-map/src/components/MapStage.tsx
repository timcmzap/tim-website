import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react';
import { hasWebGL, useIsMobile, useReducedMotion, useTheme } from '../hooks';
import { useStore } from '../store';
import { layers, scaleNote } from '../data/content';
import Panel from './Panel';
import Pins from './Pins';
import { Key, LayerSwitch, LiveRegion, Tools, TourBar } from './Controls';
import posterLight from '../assets/poster-light.jpg';
import posterDark from '../assets/poster-dark.jpg';

/**
 * The 3D bundle is a separate chunk, fetched only when the visitor asks for
 * it. Until then the page costs one picture and the article.
 */
const Scene = lazy(() => import('../scene/Scene'));

/** If the 3D fails part-way (lost graphics context, no memory), fall back to words. */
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
  const { started, start, startTour, setMode, ready, clean } = useStore();
  const theme = useTheme(), reducedMotion = useReducedMotion(), isMobile = useIsMobile();
  const [webgl, setWebgl] = useState(true), [failed, setFailed] = useState(false), wrap = useRef<HTMLDivElement>(null);
  const poster = theme === 'dark' ? posterDark : posterLight;
  useEffect(() => setWebgl(hasWebGL()), []);

  useEffect(() => { if (started && !failed) wrap.current?.scrollIntoView({ block: 'center', behavior: 'auto' }); }, [started, failed]);

  // On a phone the tour is the better first experience, so start with it.
  const go = (mode: 'physical' | 'commercial') => { setMode(mode); start(); if (isMobile) startTour(mode); };

  if (!started || failed) {
    const ok = webgl && !failed;
    return (
      <section className="uem-stage" aria-label="Interactive map">
        <div className="uem-poster">
          <img className="uem-poster__art" src={poster} width={1920} height={1080} alt="Rendered view of pylons crossing farmland, with a power station and an offshore wind farm on the horizon" />
          <div className="uem-poster__cta">
            {ok ? (
              <>
                <h2>Choose a layer to start with</h2>
                <div className="uem-poster__choices">
                  {(['physical', 'commercial'] as const).map((m) => (
                    <button key={m} className="uem-choice" onClick={() => go(m)}><strong>{layers[m].title}</strong><span>{layers[m].blurb}</span></button>
                  ))}
                </div>
                <p className="uem-poster__alt">You can switch at any time. Prefer to read? <a href="#the-written-version">It is all written out below</a>.</p>
              </>
            ) : (
              <>
                <h2>{failed ? 'The 3D map stopped working' : 'This browser cannot show the 3D map'}</h2>
                <p>{failed ? 'Your device may have run short of graphics memory.' : 'It needs WebGL, which is unavailable or switched off.'} Every topic is written out below.</p>
                <a className="uem-btn uem-btn--primary" href="#the-written-version">Read the written version</a>
              </>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="uem-stage" aria-label="Interactive map">
      <div className={`uem-canvas-wrap ${clean ? 'is-clean' : ''}`} ref={wrap}>
        <Guard onFail={() => setFailed(true)}>
          <Suspense fallback={null}><Scene theme={theme} reducedMotion={reducedMotion} isMobile={isMobile} /></Suspense>
        </Guard>
        {ready && !clean && <Pins />}
        {ready && !clean && <div className="uem-top uem-ui"><LayerSwitch /><TourBar /></div>}
        {ready && !clean && <Key />}
        {ready && !clean && <Panel />}
        {ready && <Tools wrap={wrap} />}
        <Loading poster={poster} />
        <LiveRegion />
      </div>
      <p className="uem-stage__note">{scaleNote}</p>
    </section>
  );
}
