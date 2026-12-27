type P = [number, number, number];
/** Heights are metres above the ground (or the waterline). */
export type Shot = { end: number; keys: { pos: P; target: P; fov?: number }[]; ease?: boolean; /** Refresh tree detail as the camera travels: for long moves. */ live?: boolean; focus?: P; radius?: number; exposure?: number };
export type Caption = { at: number; end: number; h: string; p?: string; n?: string; big?: boolean; src?: string; url?: string };
export type Label = { at: number; end: number; pos: P; text: string; color: string; stalk?: number; side?: 'left' | 'right' };
export type Cut = {
  length: number; set: 'physical' | 'money'; tint: number; lineScale: number; exposure?: number; theme?: 'light' | 'dark';
  shots: Shot[]; captions: Caption[]; labels: Label[];
  flow(key: string, area: boolean, t: number, color: string): { on: number; draw: number };
  widget(host: HTMLElement): (t: number) => void;
};
