import { useEffect, useState } from 'react';
import { content, nodeById, tourFor } from '../data/content';
import { billBreakdown } from '../data/billBreakdown';
import type { Layer } from '../data/types';
import { useStore } from '../store';

const LAYERS: { id: Layer; label: string; hint: string }[] = [
  { id: 'physical', label: 'Physical', hint: 'Infrastructure and power flow' },
  { id: 'commercial', label: 'Commercial', hint: 'Contracts, trading and money flow' },
  { id: 'institutions', label: 'Institutions', hint: 'Who governs and operates each part' },
  { id: 'bill', label: 'Bill anatomy', hint: 'Where each penny of the rate goes' },
];

export function LayerToggles() {
  const layer = useStore((s) => s.layer);
  const setLayer = useStore((s) => s.setLayer);

  return (
    <div className="uem-layers" role="group" aria-label="Map layer">
      {LAYERS.map((l) => (
        <button
          key={l.id}
          className={`uem-chip ${layer === l.id ? 'is-active' : ''}`}
          aria-pressed={layer === l.id}
          title={l.hint}
          onClick={() => setLayer(l.id)}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}

export function TourControls() {
  const track = useStore((s) => s.track);
  const stopIndex = useStore((s) => s.stopIndex);
  const activeId = useStore((s) => s.activeId);
  const startTour = useStore((s) => s.startTour);
  const exitTour = useStore((s) => s.exitTour);
  const goToStop = useStore((s) => s.goToStop);
  const [listOpen, setListOpen] = useState(false);

  const stops = track ? tourFor(track) : [];
  const onStop = track ? stops[stopIndex]?.id === activeId : false;

  return (
    <div className="uem-tourbar">
      <div className="uem-tourbar__tracks" role="group" aria-label="Guided tour">
        <button
          className={`uem-chip ${track === 'electron' ? 'is-active' : ''}`}
          aria-pressed={track === 'electron'}
          onClick={() => startTour('electron')}
        >
          Follow the electron
        </button>
        <button
          className={`uem-chip ${track === 'money' ? 'is-active' : ''}`}
          aria-pressed={track === 'money'}
          onClick={() => startTour('money')}
        >
          Follow the money
        </button>
        {track && (
          <button className="uem-chip uem-chip--quiet" onClick={exitTour}>
            Explore freely
          </button>
        )}
      </div>

      {track && (
        <div className="uem-tourbar__progress">
          <div
            className="uem-progress"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={stops.length}
            aria-valuenow={stopIndex + 1}
            aria-label="Tour progress"
          >
            <span style={{ width: `${((stopIndex + 1) / stops.length) * 100}%` }} />
          </div>

          <button
            className="uem-chip uem-chip--quiet"
            aria-expanded={listOpen}
            onClick={() => setListOpen((v) => !v)}
          >
            Stop {stopIndex + 1} of {stops.length} ▾
          </button>

          {!onStop && (
            <button className="uem-chip" onClick={() => goToStop(stopIndex)}>
              Rejoin tour
            </button>
          )}

          {listOpen && (
            <ol className="uem-jumplist">
              {stops.map((s, i) => (
                <li key={s.id}>
                  <button
                    className={i === stopIndex ? 'is-current' : ''}
                    onClick={() => {
                      goToStop(i);
                      setListOpen(false);
                    }}
                  >
                    <span className="uem-jumplist__num">{i + 1}</span>
                    {s.title}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The bill-anatomy stacked bar. Each segment is a button that opens the node
 * responsible for that cost, which is the whole point of the layer: every
 * slice of the bill traces back to a thing in the landscape.
 */
export function BillBar() {
  const layer = useStore((s) => s.layer);
  const activeId = useStore((s) => s.activeId);
  const openNode = useStore((s) => s.openNode);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (layer === 'bill') {
      const id = requestAnimationFrame(() => setMounted(true));
      return () => cancelAnimationFrame(id);
    }
    setMounted(false);
    return undefined;
  }, [layer]);

  if (layer !== 'bill') return null;

  return (
    <div className="uem-bill">
      <div className="uem-bill__head">
        <strong>Where a business electricity rate goes</strong>
        <span className="uem-bill__caveat">Illustrative — see method below the map</span>
      </div>

      <div className="uem-bill__bar" role="list">
        {billBreakdown.segments.map((s) => {
          const node = nodeById(s.nodeId);
          return (
            <button
              key={s.nodeId}
              role="listitem"
              className={`uem-bill__seg ${activeId === s.nodeId ? 'is-active' : ''}`}
              style={{
                width: mounted ? `${s.percent}%` : '0%',
                background: s.colorVar,
              }}
              title={`${s.label} — ${s.percent}%`}
              aria-label={`${s.label}, ${s.percent} percent. Opens ${node?.title ?? s.label}.`}
              onClick={() => openNode(s.nodeId)}
            >
              <span className="uem-bill__pct">{s.percent}%</span>
            </button>
          );
        })}
      </div>

      <ul className="uem-bill__key">
        {billBreakdown.segments.map((s) => (
          <li key={s.nodeId}>
            <span className="uem-bill__swatch" style={{ background: s.colorVar }} />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Keyboard route into every hotspot.
 *
 * A canvas cannot be tabbed through, so this list is the real focus order:
 * tour stops first, in tour order, then the rest. Visually compact but never
 * hidden from assistive technology.
 */
export function HotspotList() {
  const layer = useStore((s) => s.layer);
  const activeId = useStore((s) => s.activeId);
  const openNode = useStore((s) => s.openNode);

  const effective = layer === 'bill' ? 'commercial' : layer;
  const visible = content
    .filter((n) => n.layer.includes(effective))
    .sort((a, b) => {
      const ao = a.tourStop?.order ?? 99;
      const bo = b.tourStop?.order ?? 99;
      return ao - bo;
    });

  return (
    <details className="uem-hotspotlist">
      <summary>All {visible.length} points in this layer</summary>
      <ul>
        {visible.map((n) => (
          <li key={n.id}>
            <button
              className={activeId === n.id ? 'is-current' : ''}
              onClick={() => openNode(n.id)}
            >
              {n.title}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Announces the active topic when the tour advances. */
export function LiveRegion() {
  const activeId = useStore((s) => s.activeId);
  const node = activeId ? nodeById(activeId) : null;
  return (
    <div className="uem-sr-only" role="status" aria-live="polite" aria-atomic="true">
      {node ? `${node.title}. ${node.summary}` : ''}
    </div>
  );
}
