import { useEffect, useRef } from 'react';
import { nodeById, tourFor } from '../data/content';
import { useStore } from '../store';

function formatDate(iso: string): string {
  return new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * The content panel — the same component whether you got here by clicking a
 * hotspot or by advancing the tour.
 *
 * Sits on a solid --surface background, never translucent over the render, so
 * text contrast holds up whatever is behind it. On mobile it becomes a bottom
 * sheet (see styles.css).
 */
export default function Panel() {
  const activeId = useStore((s) => s.activeId);
  const openNode = useStore((s) => s.openNode);
  const track = useStore((s) => s.track);
  const stopIndex = useStore((s) => s.stopIndex);
  const next = useStore((s) => s.next);
  const prev = useStore((s) => s.prev);
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const node = activeId ? nodeById(activeId) : null;
  const stops = track ? tourFor(track) : [];
  const inTour = Boolean(track) && stops[stopIndex]?.id === activeId;

  // Escape closes, wherever focus is.
  useEffect(() => {
    if (!node) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        openNode(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [node, openNode]);

  // Move focus into the panel when it opens, so keyboard users are not left
  // behind in the scene.
  useEffect(() => {
    if (node) closeRef.current?.focus();
  }, [node?.id]);

  if (!node) return null;

  const related = (node.relatedIds ?? [])
    .map((id) => nodeById(id))
    .filter(Boolean);

  return (
    <div
      className="uem-panel"
      role="dialog"
      aria-modal="false"
      aria-labelledby="uem-panel-title"
      ref={ref}
    >
      <div className="uem-panel__bar">
        {inTour && (
          <span className="uem-panel__step">
            {track === 'electron' ? 'Electron' : 'Money'} · {stopIndex + 1} of{' '}
            {stops.length}
          </span>
        )}
        <button
          ref={closeRef}
          className="uem-panel__close"
          onClick={() => openNode(null)}
          aria-label="Close panel"
        >
          ✕
        </button>
      </div>

      <div className="uem-panel__scroll">
        <h2 id="uem-panel-title" className="uem-panel__title">
          {node.title}
        </h2>
        <p className="uem-panel__summary">{node.summary}</p>

        {node.deeper && (
          <details className="uem-details">
            <summary>Go deeper</summary>
            <p>{node.deeper}</p>
          </details>
        )}

        {node.jargon && node.jargon.length > 0 && (
          <dl className="uem-jargon">
            {node.jargon.map((j) => (
              <div key={j.term} className="uem-jargon__row">
                <dt>{j.term}</dt>
                <dd>{j.plain}</dd>
              </div>
            ))}
          </dl>
        )}

        {related.length > 0 && (
          <p className="uem-panel__related">
            <span className="uem-node__related-label">Connects to:</span>{' '}
            {related.map((r, i) => (
              <span key={r!.id}>
                <button className="uem-linkbtn" onClick={() => openNode(r!.id)}>
                  {r!.title}
                </button>
                {i < related.length - 1 ? ', ' : ''}
              </span>
            ))}
          </p>
        )}

        <p className="uem-panel__source">
          <a href={node.source} target="_blank" rel="noopener noreferrer">
            {node.sourceLabel}
          </a>
          <span className="uem-node__verified">
            Last verified: {formatDate(node.verifiedOn)}
          </span>
        </p>
      </div>

      {inTour && (
        <div className="uem-panel__nav">
          <button
            className="uem-btn uem-btn--ghost"
            onClick={prev}
            disabled={stopIndex === 0}
          >
            ← Previous
          </button>
          <button
            className="uem-btn uem-btn--primary"
            onClick={next}
            disabled={stopIndex === stops.length - 1}
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
