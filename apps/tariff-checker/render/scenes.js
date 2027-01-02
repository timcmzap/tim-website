/* What to photograph, and from where. */
const card = (build, view, o = {}) => ({ w: 1440, h: 1080, build, view, ...o });
import * as S from './street.js';
import { macan } from './macan.js';
const show = pos => ({ w: 1000, h: 560, build: k => { macan(k); k.quad([-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9], 'tarmac'); }, view: { pos, look: [0, 0, 0], frame: [-2.75, 2.75, -0.55, 2.5] } });
export const scenes = {
  street: { w: 5460, h: 600, seed: 11, build: k => S.street(k), across: [-120, 120, 32], view: { pos: [0, 15, 126], look: [0, 0, 5], frame: [-80, 80, -1.1, 16.48], pad: [0, 0, 0, 0] } },
  car: { w: 900, h: 420, build: k => { S.car(k); k.quad([-4, 0, -3], [4, 0, -3], [4, 0, 3], [-4, 0, 3], 'tarmac'); }, view: { pos: [1.5, 1.6, 12], look: [0, 0, 0], frame: [-2.6, 2.6, -0.3, 2.1] } },
  'macan-side': show([0.6, 1.3, 14]), 'macan-front': show([10, 2.6, 9]), 'macan-rear': show([-10, 2.8, 9]),
  detached: card((k, h) => h.detached(k, { panels: false }), { pos: [-9.5, 3.4, 25], look: [4.6, 0, -1] }),
  semi: card((k, h) => h.semi(k, { muteRight: true }), { pos: [-8, 3.4, 26], look: [6.1, 0, -1] }),
  end: card((k, h) => h.terrace(k, { active: 2, doors: ['doorSage', 'doorBlue', 'doorBlue'] }), { pos: [22, 3.4, 25], look: [8.5, 0, -1] }, { sun: [0.62, 0.72, 0.62] }),
  mid: card((k, h) => h.terrace(k, { active: 1, doors: ['doorSage', 'doorRed', 'doorRed'] }), { pos: [-5, 3.4, 26], look: [7.6, 0, -1] }),
  bungalow: card((k, h) => h.bungalow(k), { pos: [-7.5, 3.4, 24], look: [5.2, 0, -1] }),
  flats: card((k, h) => h.flats(k), { pos: [-9, 4, 38], look: [8.7, 0, -1] }),
  converted: card((k, h) => h.converted(k), { pos: [-9, 3.6, 25], look: [3.5, 0, -1] }),
};
