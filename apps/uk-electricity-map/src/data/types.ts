/**
 * Shared types for the UK electricity map content.
 *
 * Kept in their own file so `content.ts` stays as close to pure prose as
 * possible — if you are here to edit copy, you want content.ts, not this file.
 */

export type Layer = 'physical' | 'commercial' | 'institutions' | 'bill';

export type Track = 'electron' | 'money';

export type Vec3 = [number, number, number];

export type ContentNode = {
  /** Stable slug. Used in URLs (#hash), in relatedIds, and as the React key. */
  id: string;
  title: string;
  /** Which layer toggles this node appears under. A node can appear in several. */
  layer: Layer[];
  /** Present if this node is a numbered stop on one of the two guided tours. */
  tourStop?: { track: Track; order: number };
  /** Where the camera sits, and what it looks at, when this node is opened. */
  camera: { position: Vec3; target: Vec3 };
  /** Where the clickable hotspot marker floats in the scene. */
  anchor: Vec3;
  /** The main panel copy. Target 80–150 words. Plain English, no jargon unexplained. */
  summary: string;
  /** Optional "go deeper" expansion, shown behind a disclosure toggle. */
  deeper?: string;
  /** Terms defined inline in the panel, so a newcomer never hits an unexplained acronym. */
  jargon?: { term: string; plain: string }[];
  /** Other node ids worth reading next. Rendered as links in the panel and the article. */
  relatedIds?: string[];
  /** Authoritative source for the claims in this node. Shown as a link in the panel footer. */
  source: string;
  /** Human-readable label for the source link. */
  sourceLabel: string;
  /** ISO date the claims were last checked against the source. Rendered as "Last verified". */
  verifiedOn: string;
};
