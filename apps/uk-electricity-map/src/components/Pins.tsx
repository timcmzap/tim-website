import { useEffect, useRef } from 'react';
import { pinsFor } from '../data/content';
import type { ContentNode } from '../data/types';
import { segmentFor } from '../data/billBreakdown';
import { READINGS, nodeReading, nodeVoltage, TIES, VOLTAGES } from '../data/voltages';
import { pins } from '../scene/pins';
import { useStore } from '../store';
import { landAt } from './landAt';

const colour = (n: ContentNode) => n.mode === 'physical' ? VOLTAGES[nodeVoltage[n.id]]?.color ?? '#9AA3A8' : n.mode === 'data' ? READINGS[nodeReading[n.id] ?? 'site'].color : n.lens === 'who' ? (['desnz', 'lccc', 'neso'].includes(n.id) ? TIES.owns.color : TIES.regulates.color) : segmentFor(n.id)?.color ?? '#F2EEE6';

function Pin({ n, active, rank }: { n: ContentNode; active: boolean; rank: number }) {
  const el = useRef<HTMLButtonElement>(null), stalk = useRef<HTMLSpanElement>(null), openNode = useStore((s) => s.openNode);
  useEffect(() => { const [x, h, z] = n.pin, y = landAt(x, z); pins.add(n.id, { el: el.current!, stalk: stalk.current!, top: { x, y: y + h, z }, foot: { x, y, z }, rank }); return () => pins.remove(n.id); }, [n]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => pins.rank(n.id, rank), [n, rank]);
  const seg = n.lens === 'money' ? segmentFor(n.id) : undefined;
  return (
    <button ref={el} className={`uem-pin ${active ? 'is-active' : ''}`} style={{ ['--c' as never]: colour(n), visibility: 'hidden' }} onClick={() => openNode(n.id)} aria-label={`${n.short}${n.tag ? `, ${n.tag}` : ''}`}>
      <span className="uem-pin__dot" aria-hidden="true" />
      <span className="uem-pin__text"><b>{n.short}</b>{n.tag && <small>{seg ? `${seg.percent}% · ${n.tag}` : n.tag}</small>}</span>
      <span className="uem-pin__stalk" ref={stalk} aria-hidden="true" />
    </button>
  );
}

/** Lower ranks win when two markers would overlap. */
const rankOf = (n: ContentNode, active: boolean) => (active ? 0 : n.id === 'the-bill' || n.id === 'supplier' ? 1 : segmentFor(n.id) ? 3 - segmentFor(n.id)!.percent / 100 : n.stop ? 4 : 5);

export default function Pins() {
  const { mode, lens, activeId } = useStore();
  return <div className="uem-pins uem-ui" role="group" aria-label="Places on the map">{pinsFor(mode, lens).map((n) => <Pin key={n.id} n={n} active={n.id === activeId} rank={rankOf(n, n.id === activeId)} />)}</div>;
}
