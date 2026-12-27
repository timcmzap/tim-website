import { useEffect, useRef } from 'react';
import { layers, nodeById, tourFor } from '../data/content';
import { useStore } from '../store';
import TopicBody from './TopicBody';

/** The reading panel. A column beside the picture, or a sheet below it on a phone. */
export default function Panel() {
  const { activeId, openNode, mode, touring, stopIndex, goToStop, exitTour } = useStore();
  const n = nodeById(activeId), stops = tourFor(mode), inTour = touring && stops[stopIndex]?.id === activeId, box = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (!n) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.uem-list')) openNode(null); if (inTour && e.key === 'ArrowRight' && e.target === title.current) goToStop(stopIndex + 1); if (inTour && e.key === 'ArrowLeft' && e.target === title.current) goToStop(stopIndex - 1); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [n, openNode, inTour, stopIndex, goToStop]);
  useEffect(() => { if (!n) return; box.current?.scrollTo(0, 0); title.current?.focus({ preventScroll: true }); }, [n?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) return null;
  const end = stopIndex === stops.length - 1, otherMode = mode === 'physical' ? 'commercial' : 'physical';
  return (
    <div className="uem-panel uem-ui" role="dialog" aria-modal="false" aria-labelledby="uem-panel-title">
      <div className="uem-panel__bar">
        <span>{inTour ? `Stop ${stopIndex + 1} of ${stops.length}` : layers[mode].title}</span>
        <button onClick={() => openNode(null)} aria-label="Close panel"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg></button>
        {inTour && <i style={{ width: `${((stopIndex + 1) / stops.length) * 100}%` }} aria-hidden="true" />}
      </div>
      <div className="uem-panel__scroll" ref={box}>
        <h2 id="uem-panel-title" tabIndex={-1} ref={title}>{n.title}</h2>
        <TopicBody n={n} link={(id, label) => <button className="uem-linkbtn" onClick={() => openNode(id)}>{label}</button>} />
      </div>
      {inTour && (
        <div className="uem-panel__nav">
          <button className="uem-btn uem-btn--ghost" onClick={() => goToStop(stopIndex - 1)} disabled={stopIndex === 0}>Back</button>
          {end ? <button className="uem-btn uem-btn--primary" onClick={() => { exitTour(); useStore.getState().startTour(otherMode); }}>{layers[otherMode].tour}</button> : <button className="uem-btn uem-btn--primary" onClick={() => goToStop(stopIndex + 1)}>Next: {stops[stopIndex + 1].short}</button>}
        </div>
      )}
    </div>
  );
}
