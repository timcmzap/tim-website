/** A wall screen that draws the open topic's figures: see screens.ts for what goes on it. */
import * as THREE from 'three';
import { std } from './patch';
import { paint, hasScreen, W, H } from './screens';

export function bigScreen(name: string, w: number, mine: (id: string) => boolean, rest: string) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d')!, tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, (w * H) / W), std({ name, color: '#000000', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 1.25, roughness: 1, envMapIntensity: 0, vertexColors: false }));
  void document.fonts?.load('600 40px "Funnel Display"'); void document.fonts?.load('600 40px "Funnel Sans"'); void document.fonts?.load('500 40px "Funnel Sans"');
  let id: string | null | undefined, from = 0, last = -1;
  return {
    face,
    /** Builds the figures up over about three seconds, once the camera has had time to arrive. */
    update(t: number, active: string | null, still: boolean) {
      const on = active && hasScreen(active) && mine(active) ? active : null; if (on !== id && (on || id === undefined)) { id = on; from = t; last = -1; }
      const p = still ? 1 : Math.min(1, Math.max(0, (t - from - 1.1) / 3)); if (p === last || (p < 1 && p - last < 0.016 && last >= 0)) return; paint(g, id ?? null, p, rest); tex.needsUpdate = true; last = p;
    },
  };
}
