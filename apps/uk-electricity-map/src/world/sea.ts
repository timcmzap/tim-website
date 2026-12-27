/** The North Sea: layered wave normals, sky reflections, surf and foam. */
import * as THREE from 'three';
import { inAir } from './patch';

export function sea(waves: THREE.Texture, piles: THREE.Vector3[]) {
  const pileU = piles.slice(0, 48).map((p) => new THREE.Vector4(p.x, p.z, 3.4, 0));
  while (pileU.length < 48) pileU.push(new THREE.Vector4(1e6, 1e6, 1, 0));
  const u = { tWave: { value: waves }, uDeep: { value: new THREE.Color('#12303a') }, uPiles: { value: pileU } };
  const mat = inAir(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.1, metalness: 0, envMapIntensity: 1 }), (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D tWave; uniform vec3 uDeep; uniform vec4 uPiles[48]; float foamG; float rghG; vec3 nrmG;
      #define wv(p, s, d) texture2D(tWave, (p) / (s) + (d) * uTime / (s))`)
      .replace('#include <map_fragment>', `
        vec2 p = vW.xz; float dist = distance(vW, cameraPosition);
        mat2 R1 = mat2(0.80, 0.60, -0.60, 0.80), R2 = mat2(0.28, -0.96, 0.96, 0.28), R3 = mat2(-0.55, 0.835, -0.835, -0.55);
        vec2 warp = (texture2D(tWave, p / 2170.0).xy - 0.5) * 60.0;
        vec4 a = wv(R1 * p, 27.0, vec2(-1.1, 0.7)), a2 = wv(R3 * (p + 33.0), 41.3, vec2(1.2, 0.5)), b = wv(R2 * p, 88.7, vec2(1.6, 1.1)), c = wv(p, 9.3, vec2(-0.9, -0.4)), e = wv(R1 * R2 * (p + warp), 371.0, vec2(-3.4, 1.9)), g = wv(R3 * p, 2310.0, vec2(-6.0, 2.0));
        float n1 = exp(-dist / 160.0), n2 = exp(-dist / 520.0), n3 = exp(-dist / 1900.0);
        vec2 sl = ((c.xy - 0.5) * 0.30 * n1 + (a.xy - 0.5) * R1 * 0.34 * n2 + (a2.xy - 0.5) * R3 * 0.30 * n2 + (b.xy - 0.5) * R2 * 0.26 * mix(0.12, 1.0, n3) + (e.xy - 0.5) * 0.16 * mix(0.35, 1.0, n3));
        // Gust patches: some water is ruffled, some is slick.
        float gust = smoothstep(0.25, 0.75, g.w * 0.7 + e.w * 0.3); sl *= mix(0.62, 1.12, gust);
        nrmG = normalize(vec3(sl.x * 2.0, 1.0, sl.y * 2.0));
        rghG = mix(0.06, 0.34, 1.0 - exp(-dist / 700.0)) + gust * 0.06;
        float coast = 90.0 * sin(p.y / 1150.0 + 0.4) + 55.0 * sin(p.y / 430.0 + 1.3) + 18.0 * sin(p.y / 130.0); float ch = coast - p.x; // metres offshore
        float shal = exp(-max(ch, 0.0) / 120.0);
        vec3 body = mix(uDeep, vec3(0.115, 0.165, 0.135), shal * 0.85) * (0.85 + e.w * 0.3);
        // Breakers: crests that bend with the shore, break, and run up.
        float w = ch + (e.w - 0.5) * 26.0 + (a.w - 0.5) * 9.0; float ph = w / 27.0 + uTime * 0.20; float cr = fract(ph);
        float line = smoothstep(0.0, 0.06, cr) * (1.0 - smoothstep(0.08, 0.55, cr)); float zone = smoothstep(130.0, 20.0, ch) * smoothstep(-40.0, -2.0, ch);
        float lace = smoothstep(0.42, 0.72, a.w * 0.55 + c.w * 0.6); float br = smoothstep(0.35, 0.7, wv(vec2(p.y, floor(ph) * 37.0), 190.0, vec2(0.0)).w);
        foamG = line * zone * lace * mix(0.35, 1.0, br) + smoothstep(9.0, 0.0, abs(ch + 2.0)) * lace * 0.6;
        // Whitecaps, sparse.
        foamG += smoothstep(0.80, 0.90, a.w * 0.5 + b.w * 0.5) * smoothstep(0.55, 0.8, g.w) * 0.55 * n3;
        // Wash around each foundation, trailing down-tide.
        for (int i = 0; i < 48; i++) { vec2 q = p - uPiles[i].xy; float d2 = dot(q, q); if (d2 > 9000.0) continue; float d = sqrt(d2) - uPiles[i].z; float wake = smoothstep(70.0, 0.0, q.y) * step(0.0, q.y) * smoothstep(3.0 + q.y * 0.11, 0.0, abs(q.x)); foamG += (smoothstep(2.6, 0.0, d) * 0.9 + wake * 0.38) * lace; }
        foamG = clamp(foamG, 0.0, 1.0);
        diffuseColor.rgb = mix(body, vec3(0.80, 0.83, 0.83), foamG);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(rghG, 0.9, foamG);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(nrmG, 0.0)).xyz);');
  }, 'sea');
  const geo = new THREE.PlaneGeometry(60000, 90000, 60, 90); geo.rotateX(-Math.PI / 2); geo.translate(-29200, 0, 0);
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.name = 'sea';
  return { mesh, uniforms: u };
}
