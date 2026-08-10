import { Suspense, lazy, useEffect, useState } from 'react';
import { hasWebGL, useIsMobile, useReducedMotion, useTheme } from '../hooks';
import { useStore } from '../store';
import Panel from './Panel';
import { BillBar, HotspotList, LayerToggles, LiveRegion, TourControls } from './Controls';

/**
 * The 3D bundle is a separate chunk and is only fetched once the visitor
 * presses "Start exploring". Until then the page costs a poster image and the
 * article, so it loads fast for the majority who never open the canvas.
 */
const Scene = lazy(() => import('../scene/Scene'));

function Poster({ onStart, webgl }: { onStart: () => void; webgl: boolean }) {
  return (
    <div className="uem-poster">
      <div className="uem-poster__art" aria-hidden="true">
        {/* An inline SVG rather than a raster file: a few hundred bytes,
            sharp at any size, and it themes itself. */}
        <svg viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="uem-sky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bg-2)" />
              <stop offset="100%" stopColor="var(--bg)" />
            </linearGradient>
          </defs>
          <rect width="1200" height="520" fill="url(#uem-sky)" />
          <path
            d="M0 380 C 160 340 260 400 400 372 C 560 340 700 392 860 360 C 980 336 1100 372 1200 352 L1200 520 L0 520 Z"
            fill="var(--accent-soft)"
          />
          <path
            d="M0 430 C 200 404 320 452 520 430 C 720 408 900 448 1200 420 L1200 520 L0 520 Z"
            fill="var(--line)"
          />
          {[210, 400, 590, 780].map((x, i) => (
            <g key={x} stroke="var(--ink-3)" strokeWidth="3" fill="none" opacity={0.75 - i * 0.1}>
              <path d={`M${x - 16} 400 L${x} 300 L${x + 16} 400`} />
              <path d={`M${x - 26} 322 L${x + 26} 322`} />
              <path d={`M${x - 20} 348 L${x + 20} 348`} />
            </g>
          ))}
          <path
            d="M210 316 C 305 336 305 336 400 316 C 495 336 495 336 590 316 C 685 336 685 336 780 316"
            stroke="var(--accent)"
            strokeWidth="2.5"
            fill="none"
            opacity="0.8"
          />
          {[[120, 250], [150, 236], [180, 258]].map(([x, y]) => (
            <g key={x} stroke="var(--ink-3)" strokeWidth="2.5" fill="none">
              <path d={`M${x} ${y} L${x} ${y + 120}`} />
              <path d={`M${x} ${y} l-22 -12 M${x} ${y} l20 -14 M${x} ${y} l4 24`} />
            </g>
          ))}
          <rect x="940" y="330" width="150" height="70" rx="4" fill="var(--ink-3)" opacity="0.5" />
          <path d="M940 330 L1015 300 L1090 330 Z" fill="var(--ink-3)" opacity="0.65" />
        </svg>
      </div>

      <div className="uem-poster__cta">
        {webgl ? (
          <>
            <h2>An interactive map of the GB electricity system</h2>
            <p>
              Fly through the physical chain from offshore wind to a factory
              meter, then follow the money back the other way. Roughly ten
              minutes end to end.
            </p>
            <button className="uem-btn uem-btn--primary uem-btn--lg" onClick={onStart}>
              Start exploring
            </button>
            <p className="uem-poster__alt">
              Prefer to read? The full piece is written out{' '}
              <a href="#the-written-version">below</a>.
            </p>
          </>
        ) : (
          <>
            <h2>Your browser cannot run the 3D map</h2>
            <p>
              WebGL is unavailable, so the interactive scene will not load. The
              entire piece is available as an article below — it contains all
              the same content.
            </p>
            <a className="uem-btn uem-btn--primary uem-btn--lg" href="#the-written-version">
              Read the written version
            </a>
          </>
        )}
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div className="uem-loading" role="status" aria-live="polite">
      <div className="uem-loading__bar">
        <span />
      </div>
      <p>Building the landscape…</p>
    </div>
  );
}

export default function MapStage() {
  const started = useStore((s) => s.started);
  const start = useStore((s) => s.start);
  const startTour = useStore((s) => s.startTour);
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const isMobile = useIsMobile();
  const [webgl, setWebgl] = useState(true);

  useEffect(() => setWebgl(hasWebGL()), []);

  // Phones get dropped straight into the guided tour: free orbit on a small
  // screen is a poor first experience and most people never find the hotspots.
  const handleStart = () => {
    start();
    if (isMobile) startTour('electron');
  };

  return (
    <section className="uem-stage" aria-label="Interactive map">
      {!started ? (
        <Poster onStart={handleStart} webgl={webgl} />
      ) : (
        <div className="uem-canvas-wrap">
          <Suspense fallback={<Loading />}>
            <Scene theme={theme} reducedMotion={reducedMotion} isMobile={isMobile} />
          </Suspense>

          <div className="uem-overlay uem-overlay--top">
            <LayerToggles />
            <TourControls />
          </div>

          <BillBar />
          <Panel />

          <div className="uem-overlay uem-overlay--bottom">
            <HotspotList />
          </div>

          <LiveRegion />
        </div>
      )}
    </section>
  );
}
