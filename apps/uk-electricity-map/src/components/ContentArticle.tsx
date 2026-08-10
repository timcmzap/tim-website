import { content, sections, nodeById, tourFor } from '../data/content';
import { billBreakdown } from '../data/billBreakdown';
import type { ContentNode } from '../data/types';

/**
 * The readable article.
 *
 * This is not a fallback in the apologetic sense. It is the screen-reader
 * experience, the no-WebGL experience, the slow-connection experience and the
 * thing search engines index — so it has to stand up as a piece of writing on
 * its own, with the 3D scene removed entirely.
 *
 * Everything here is generated from content.ts. No prose lives in this file.
 */

function formatDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00Z');
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Human-readable description of where a node sits in the two guided tours. */
function tourLabel(node: ContentNode): string | null {
  if (!node.tourStop) return null;
  const { track, order } = node.tourStop;
  const total = tourFor(track).length;
  const name = track === 'electron' ? 'Follow the electron' : 'Follow the money';
  return `${name} — stop ${order} of ${total}`;
}

function NodeArticle({ node }: { node: ContentNode }) {
  const related = (node.relatedIds ?? [])
    .map((id) => nodeById(id))
    .filter((n): n is ContentNode => Boolean(n));

  const tour = tourLabel(node);

  return (
    <article className="uem-node" id={node.id} aria-labelledby={`${node.id}-heading`}>
      <h3 id={`${node.id}-heading`} className="uem-node__title">
        {node.title}
      </h3>

      {tour && <p className="uem-node__tour">{tour}</p>}

      <p className="uem-node__summary">{node.summary}</p>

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
        <p className="uem-node__related">
          <span className="uem-node__related-label">Connects to:</span>{' '}
          {related.map((r, i) => (
            <span key={r.id}>
              <a href={`#${r.id}`}>{r.title}</a>
              {i < related.length - 1 ? ', ' : ''}
            </span>
          ))}
        </p>
      )}

      <p className="uem-node__source">
        Source:{' '}
        <a href={node.source} target="_blank" rel="noopener noreferrer">
          {node.sourceLabel}
        </a>
        <span className="uem-node__verified">
          Last verified: {formatDate(node.verifiedOn)}
        </span>
      </p>
    </article>
  );
}

function TourOutline() {
  const tracks: { track: 'electron' | 'money'; title: string; blurb: string }[] = [
    {
      track: 'electron',
      title: 'Follow the electron',
      blurb:
        'The physical journey, from a turbine in the North Sea to a socket in a warehouse.',
    },
    {
      track: 'money',
      title: 'Follow the money',
      blurb:
        'The same infrastructure, travelled backwards: from the bill to everyone it pays.',
    },
  ];

  return (
    <nav className="uem-tours" aria-label="Guided tour contents">
      {tracks.map(({ track, title, blurb }) => (
        <div key={track} className="uem-tours__track">
          <h3>{title}</h3>
          <p className="uem-tours__blurb">{blurb}</p>
          <ol className="uem-tours__list">
            {tourFor(track).map((n) => (
              <li key={n.id}>
                <a href={`#${n.id}`}>{n.title}</a>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </nav>
  );
}

function BillAnatomy() {
  const { segments, caveat, method, illustrativeRatePencePerKwh, vat } = billBreakdown;

  return (
    <section className="uem-section" id="bill-anatomy" aria-labelledby="bill-anatomy-heading">
      <h2 id="bill-anatomy-heading">Anatomy of a business electricity rate</h2>

      <p className="uem-caveat" role="note">
        <strong>Illustrative only.</strong> {caveat}
      </p>

      <p className="uem-section__intro">
        Expressed as a share of a delivered rate of about{' '}
        {illustrativeRatePencePerKwh}p per kilowatt hour, before VAT. Each element
        links back to the part of the system that causes it.
      </p>

      <table className="uem-table">
        <caption className="uem-table__caption">
          Illustrative breakdown of a business electricity unit rate, excluding VAT
        </caption>
        <thead>
          <tr>
            <th scope="col">Element</th>
            <th scope="col" className="uem-table__num">
              Share
            </th>
            <th scope="col">What it pays for</th>
          </tr>
        </thead>
        <tbody>
          {segments.map((s) => (
            <tr key={s.nodeId}>
              <th scope="row">
                <a href={`#${s.nodeId}`}>{s.label}</a>
              </th>
              <td className="uem-table__num">{s.percent}%</td>
              <td>{s.note}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <p className="uem-note">{vat}</p>
      <p className="uem-note uem-note--method">
        <strong>Method:</strong> {method}
      </p>
    </section>
  );
}

export default function ContentArticle() {
  const verifiedDates = content.map((n) => n.verifiedOn).sort();
  const latest = verifiedDates[verifiedDates.length - 1];

  return (
    <div className="uem-article">
      <section className="uem-section uem-section--lede">
        <h2 id="the-written-version">The written version</h2>
        <p className="uem-section__intro">
          Everything in the map, as an article. Same content, no 3D required —
          readable on a phone, by a screen reader, or by anyone who would simply
          rather read than orbit a camera around a diorama.
        </p>
        <TourOutline />
      </section>

      {sections.map((section) => (
        <section
          key={section.id}
          className="uem-section"
          id={section.id}
          aria-labelledby={`${section.id}-heading`}
        >
          <h2 id={`${section.id}-heading`}>{section.title}</h2>
          <p className="uem-section__intro">{section.intro}</p>
          {section.nodeIds.map((id) => {
            const node = nodeById(id);
            return node ? <NodeArticle key={id} node={node} /> : null;
          })}
        </section>
      ))}

      <BillAnatomy />

      <footer className="uem-colophon">
        <p>
          {content.length} topics, each checked against a primary source. Most
          recently verified {formatDate(latest)}. Structural facts are stable;
          figures move, and every figure here is dated in the text so you can tell
          when it has gone stale. Claims that could not be sourced are listed
          openly rather than guessed at.
        </p>
      </footer>
    </div>
  );
}
