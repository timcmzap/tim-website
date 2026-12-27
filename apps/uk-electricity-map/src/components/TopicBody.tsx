import type { ReactNode } from 'react';
import { nodeById } from '../data/content';
import type { ContentNode } from '../data/types';

export const formatDate = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The body of a topic: the same in the map's panel and in the article. */
export default function TopicBody({ n, link }: { n: ContentNode; link: (id: string, label: string) => ReactNode }) {
  const other = nodeById(n.mirror);
  return (
    <>
      {n.facts && <dl className="uem-facts">{n.facts.map((f) => <div key={f.k}><dt>{f.k}</dt><dd>{f.v}</dd></div>)}</dl>}
      <p className="uem-body">{n.summary}</p>
      {n.deeper && <details className="uem-details"><summary>More detail</summary><p>{n.deeper}</p></details>}
      {n.jargon && <dl className="uem-jargon">{n.jargon.map((j) => <div key={j.term}><dt>{j.term}</dt><dd>{j.plain}</dd></div>)}</dl>}
      {other && <p className="uem-mirror"><span>{other.mode === 'physical' ? 'On the physical layer' : 'On the commercial layer'}</span>{link(other.id, other.title)}</p>}
      {n.relatedIds && <p className="uem-related"><span>Related</span>{n.relatedIds.map((id) => <span key={id}>{link(id, nodeById(id)!.title)}</span>)}</p>}
      <p className="uem-source"><a href={n.source} target="_blank" rel="noopener noreferrer">{n.sourceLabel}</a><span>Checked {formatDate(n.verifiedOn)}</span></p>
    </>
  );
}
