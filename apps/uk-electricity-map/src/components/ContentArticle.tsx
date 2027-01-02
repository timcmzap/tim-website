import { useEffect, useRef } from 'react';
import { content, layers, scaleNote, sections, nodeById, tourFor } from '../data/content';
import { basisLabel, billBreakdown } from '../data/billBreakdown';
import type { ContentNode, Mode } from '../data/types';
import TopicBody, { formatDate } from './TopicBody';

/**
 * The written version, for browsers that cannot show the map. It is fetched
 * and shown only when someone there presses "Prefer to read". Built from the
 * same content files as the map; no explanatory prose lives here.
 */
const anchor = (id: string, label: string) => <a href={`#${id}`}>{label}</a>;

function Topic({ n }: { n: ContentNode }) {
  return (
    <article className="uem-node" id={n.id} aria-labelledby={`${n.id}-h`}>
      <h4 id={`${n.id}-h`}>{n.title}</h4>
      <TopicBody n={n} link={anchor} />
    </article>
  );
}

function Bill() {
  const { segments, caveat, method, ratePencePerKwh, vat, source, sourceLabel, verifiedOn } = billBreakdown;
  return (
    <section className="uem-section" id="bill-anatomy" aria-labelledby="bill-h">
      <h3 id="bill-h">A business electricity rate, taken apart</h3>
      <p className="uem-section__intro">Shares of a delivered rate of about {ratePencePerKwh}p per kWh, before VAT.</p>
      <p className="uem-caveat" role="note"><strong>Illustrative.</strong> {caveat}</p>
      <div className="uem-tablewrap" tabIndex={0} role="region" aria-label="Bill breakdown table">
        <table className="uem-table">
          <thead><tr><th scope="col">Part of the rate</th><th scope="col">Share</th><th scope="col">p/kWh</th><th scope="col">What it pays for</th><th scope="col">Basis</th></tr></thead>
          <tbody>{segments.map((s) => (
            <tr key={s.nodeId}><th scope="row"><i style={{ background: s.color }} aria-hidden="true" /><a href={`#${s.nodeId}`}>{s.label}</a></th><td>{s.percent}%</td><td>{((s.percent * ratePencePerKwh) / 100).toFixed(1)}</td><td>{s.note}</td><td>{basisLabel[s.basis]}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <p className="uem-note">{vat}</p>
      <p className="uem-note">{method}</p>
      <p className="uem-source"><a href={source} target="_blank" rel="noopener noreferrer">{sourceLabel}</a><span>Checked {formatDate(verifiedOn)}</span></p>
    </section>
  );
}

function Part({ mode, n }: { mode: Mode; n: number }) {
  return (
    <div className="uem-part" id={`${mode}-layer`}>
      <header>
        <h2>Part {n}: the {layers[mode].title.toLowerCase()} layer</h2>
        <p>{layers[mode].intro}</p>
        <details className="uem-details"><summary>{layers[mode].tour}: the {tourFor(mode).length} stops in order</summary><ol>{tourFor(mode).map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.title}</a></li>)}</ol></details>
      </header>
      {mode === 'commercial' && <Bill />}
      {sections.filter((s) => s.mode === mode).map((s) => (
        <section key={s.id} className="uem-section" id={s.id} aria-labelledby={`${s.id}-h`}>
          <h3 id={`${s.id}-h`}>{s.title}</h3>
          <p className="uem-section__intro">{s.intro}</p>
          {s.nodeIds.map((id) => <Topic key={id} n={nodeById(id)!} />)}
        </section>
      ))}
    </div>
  );
}

export default function ContentArticle() {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.scrollIntoView({ block: 'start' }); title.current?.focus({ preventScroll: true }); }, []);
  const dates = content.map((n) => n.verifiedOn).sort(), recent = content.filter((n) => n.verifiedOn === dates[dates.length - 1]).length;
  return (
    <div className="uem-article">
      <header className="uem-lede">
        <h2 id="the-written-version" tabIndex={-1} ref={title}>The written version</h2>
        <p>Everything on the map, in the same three parts. <a href="#physical-layer">Physical</a> covers the equipment and how it works. <a href="#data-layer">Data</a> covers what happens to a meter reading. <a href="#commercial-layer">Commercial</a> covers who is paid and who decides.</p>
      </header>
      <Part mode="physical" n={1} />
      <Part mode="data" n={2} />
      <Part mode="commercial" n={3} />
      <footer className="uem-colophon">
        <p>{content.length} topics. {recent} were checked against their source on {formatDate(dates[dates.length - 1])}; each one shows its own date. Figures move, so follow the source before relying on one. {scaleNote}</p>
      </footer>
    </div>
  );
}
