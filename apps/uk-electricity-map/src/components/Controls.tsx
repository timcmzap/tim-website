import { useEffect, useState, type RefObject } from 'react';
import { ORDER, content, layers, nodeById, sections, tourFor } from '../data/content';
import { billBreakdown } from '../data/billBreakdown';
import { READINGS, TIES, VOLTAGES } from '../data/voltages';
import { useStore } from '../store';

/** The one big choice on the page. */
export function LayerSwitch() {
  const { mode, setMode, lens, setLens } = useStore();
  return (
    <div className="uem-switchgroup">
      <div className="uem-switch" role="group" aria-label="Layer">
        {ORDER.map((m) => (
          <button key={m} aria-pressed={mode === m} onClick={() => setMode(m)} title={layers[m].blurb}><strong>{layers[m].title}</strong></button>
        ))}
      </div>
      {mode === 'commercial' && (
        <div className="uem-lens" role="group" aria-label="Show">
          <button aria-pressed={lens === 'money'} onClick={() => setLens('money')}>Where the money goes</button>
          <button aria-pressed={lens === 'who'} onClick={() => setLens('who')}>Who does what</button>
        </div>
      )}
    </div>
  );
}

export function TourBar() {
  const { mode, touring, stopIndex, activeId, startTour, exitTour, goToStop } = useStore();
  const stops = tourFor(mode), away = touring && stops[stopIndex]?.id !== activeId;
  if (!touring) return <button className="uem-btn uem-btn--primary uem-tourstart" onClick={() => startTour()}>{layers[mode].tour}<small>{stops.length} stops</small></button>;
  return (
    <div className="uem-tour">
      {away ? <button className="uem-btn uem-btn--primary" onClick={() => goToStop(stopIndex)}>Resume at stop {stopIndex + 1}</button> : <span className="uem-tour__label">{layers[mode].tour}</span>}
      <button className="uem-textbtn" onClick={exitTour}>End tour</button>
    </div>
  );
}

function BillBar() {
  const { activeId, openNode } = useStore(), seg = billBreakdown.segments, lit = seg.find((s) => s.nodeId === activeId);
  return (
    <div className="uem-key uem-key--bill uem-ui">
      <p className="uem-key__title">Where {billBreakdown.ratePencePerKwh}p per kWh goes <span>Illustrative, before VAT</span></p>
      <div className="uem-bill">
        {seg.map((s) => (
          <button key={s.nodeId} style={{ flexGrow: s.percent, ['--c' as never]: s.color }} className={activeId === s.nodeId ? 'is-active' : lit ? 'is-dim' : ''} title={`${s.label}: ${s.percent}%`} aria-label={`${s.label}, ${s.percent} percent. Open topic.`} onClick={() => openNode(s.nodeId)}>{s.percent >= 5 ? `${s.percent}%` : ''}</button>
        ))}
      </div>
      <ul>{seg.map((s) => <li key={s.nodeId}><i style={{ background: s.color }} />{s.label}</li>)}</ul>
    </div>
  );
}

/** Whatever explains the colours on screen. */
export function Key() {
  const { mode, lens, activeId } = useStore();
  if (nodeById(activeId)?.view.inside) return null; // no lines to explain indoors
  if (mode === 'commercial' && lens === 'money') return <BillBar />;
  const rows = Object.values(mode === 'physical' ? VOLTAGES : mode === 'data' ? READINGS : TIES);
  return (
    <div className="uem-key uem-ui">
      <ul>{rows.map((r) => <li key={r.label}><i style={{ background: r.color }} />{r.label}</li>)}</ul>
      {mode === 'physical' && <p>Pulses show which way power is flowing. Dashed lines are buried or under the sea.</p>}
      {mode === 'data' && <p>Pulses show which way the numbers travel. The data hall stands in for computers in many places.</p>}
    </div>
  );
}

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

export function Tools({ wrap }: { wrap: RefObject<HTMLDivElement> }) {
  const { mode, activeId, clean, setClean, home, openNode } = useStore(), [list, setList] = useState(false), [full, setFull] = useState(false);
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  useEffect(() => { if (!list) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setList(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [list]);
  const canFull = typeof document !== 'undefined' && document.fullscreenEnabled;
  return (
    <div className="uem-tools uem-ui">
      {list && !clean && (
        <div className="uem-list" role="dialog" aria-label="All topics">
          {ORDER.map((m) => (
            <div key={m} className={m === mode ? 'is-here' : ''}>
              <h3>{layers[m].title}</h3>
              {sections.filter((s) => s.mode === m).map((s) => <div key={s.id}><h4>{s.title}</h4><ul>{s.nodeIds.map((id) => <li key={id}><button aria-current={id === activeId} onClick={() => { openNode(id); setList(false); }}>{nodeById(id)!.title}</button></li>)}</ul></div>)}
            </div>
          ))}
        </div>
      )}
      <div className="uem-tools__row">
        {!clean && <button onClick={() => setList((v) => !v)} aria-expanded={list}><Icon d="M4 6h16M4 12h16M4 18h10" /><span>Topics ({content.length})</span></button>}
        {!clean && <button onClick={home} title="Back to the overview"><Icon d="M4 11l8-7 8 7v9H4z" /><span>Overview</span></button>}
        <button onClick={() => { setList(false); setClean(!clean); }} aria-pressed={clean} title={clean ? 'Show markers' : 'Hide markers'}><Icon d={clean ? 'M4 4l16 16M10 6a9 9 0 0 1 11 6 13 13 0 0 1-3 4M6 8a13 13 0 0 0-3 4 9 9 0 0 0 12 5' : 'M3 12s3-6 9-6 9 6 9 6-3 6-9 6-9-6-9-6zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5'} /><span>{clean ? 'Show markers' : 'Just the view'}</span></button>
        {canFull && <button onClick={() => (full ? document.exitFullscreen() : wrap.current?.requestFullscreen())} title="Full screen"><Icon d={full ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} /><span>{full ? 'Exit' : 'Full screen'}</span></button>}
      </div>
    </div>
  );
}

/** Announces the topic when it changes. The panel itself holds the text. */
export function LiveRegion() {
  const { activeId, mode, touring, stopIndex } = useStore(), n = nodeById(activeId);
  return <div className="uem-sr-only" role="status" aria-live="polite">{n ? `${layers[mode].title} layer. ${touring ? `Stop ${stopIndex + 1} of ${tourFor(mode).length}. ` : ''}${n.title}.` : `${layers[mode].title} layer.`}</div>;
}
