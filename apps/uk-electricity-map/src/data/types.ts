/**
 * Shared types for the map's content.
 *
 * Kept apart from the copy so physical.ts and commercial.ts stay as close to
 * pure prose as possible. If you are here to edit words, open those instead.
 */

/** The two layers. Every topic belongs to exactly one of them. */
export type Mode = 'physical' | 'commercial';

/** Inside the commercial layer: where the money goes, or who is responsible. */
export type Lens = 'money' | 'who';

export type Vec3 = [number, number, number];

export type ContentNode = {
  /** Stable slug. Used in URLs (#hash), in relatedIds, and as the React key. */
  id: string;
  mode: Mode;
  /** Commercial topics only. */
  lens?: Lens;
  title: string;
  /** Two or three words for the marker on the map. */
  short: string;
  /** Second line of the marker: a voltage, a role, a share of the bill. */
  tag?: string;
  /** Position on this layer's guided tour, if it has one. */
  stop?: number;
  /** Camera and target in metres. Heights are above local ground (or sea level). `inside` keeps the camera within the meter room. */
  view: { pos: Vec3; target: Vec3; fov?: number; inside?: boolean };
  /** Marker position: x, height above ground, z. A stalk drops to the ground from it. */
  pin: Vec3;
  /** Headline numbers, shown as a small table above the text. */
  facts?: { k: string; v: string }[];
  /** Main copy, 80–150 words. */
  summary: string;
  /** Optional second level, behind a disclosure toggle. */
  deeper?: string;
  /** Terms defined where they are first needed. */
  jargon?: { term: string; plain: string }[];
  /** The topic on the other layer that shares this piece of infrastructure. */
  mirror?: string;
  relatedIds?: string[];
  source: string;
  sourceLabel: string;
  /** ISO date the claims were last checked against the source. Shown to readers. */
  verifiedOn: string;
};
