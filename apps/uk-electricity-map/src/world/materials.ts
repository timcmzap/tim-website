/** The material library. One instance of each, shared by the whole scene. */
import * as THREE from 'three';
import { std } from './patch';
import { T } from './textures';

export type Mats = ReturnType<typeof makeMaterials>;

/**
 * Keeps thin things visible without cheating their size up close.
 *
 * A 28 mm conductor half a kilometre away is a tenth of a pixel wide, and
 * simply disappears in ordinary rendering. Here each vertex knows how far it
 * sits from its own centre line (`aOff`); if the bar would be thinner than
 * about a pixel it is widened to that, and made proportionally see-through —
 * which is what a camera actually records.
 */
export const thin = { uPx: { value: 0.001 } };
export function thinPatch(s: THREE.WebGLProgramParametersWithUniforms, min = 0.55, fade = 1) {
  s.uniforms.uPx = thin.uPx;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\n attribute vec3 aOff; uniform float uPx; varying float vThin;')
    .replace('#include <project_vertex>', `
      vec3 thOff = aOff; mat3 thM = mat3(modelMatrix);
      #ifdef USE_INSTANCING
        thM = thM * mat3(instanceMatrix);
      #endif
      vec4 thC = vec4(transformed - aOff, 1.0);
      #ifdef USE_INSTANCING
        thC = instanceMatrix * thC;
      #endif
      thC = modelMatrix * thC;
      float thR = max(length(aOff), 0.0001);
      float thNeed = distance(thC.xyz, cameraPosition) * uPx * ${min.toFixed(2)};
      float thS = max(1.0, thNeed / thR); vThin = pow(clamp(1.0 / thS, 0.0, 1.0), ${fade.toFixed(2)});
      transformed += aOff * (thS - 1.0);
      #include <project_vertex>`);
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\n varying float vThin;')
    .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a = vThin;');
}

export function makeMaterials() {
  const m = (name: string, p: THREE.MeshStandardMaterialParameters) => std({ name, ...p });
  const tx = (t: { map: THREE.Texture; normalMap?: THREE.Texture }, n = 1) => ({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(n, n) });
  const thinSteel = (color: string, key: string) => {
    const g = T.galv();
    return std({ name: key, color, map: g.map, roughness: 0.7, metalness: 0.2, alphaToCoverage: true }, 'thin', (s) => thinPatch(s));
  };
  // Large paved areas: break up the repeat with a second scale and slow stains.
  const area = (name: string, p: THREE.MeshStandardMaterialParameters, amt = 1) => std({ name, polygonOffset: true, ...p }, 'area' + amt, (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `
      vec2 wq = (cameraPosition + vFogDir).xz; float wd = length(vFogDir); mat2 wr = mat2(0.79, 0.61, -0.61, 0.79);
      vec3 m1 = texture2D(map, vMapUv).rgb, m2 = texture2D(map, wr * vMapUv * 0.37 + 0.3).rgb;
      vec3 mAvg = textureLod(map, vMapUv, 9.0).rgb; vec3 mm = mix(m1, (m1 + m2) * 0.5, 0.6); mm = mix(mm, mAvg, smoothstep(60.0, 260.0, wd) * 0.85);
      float st = csNoise(wq / 23.0) * 0.5 + csNoise(wq / 7.3 + 9.0) * 0.3 + csNoise(wq / 1.9 + 3.0) * 0.2; diffuseColor.rgb *= mm * (1.0 + (st - 0.5) * ${(0.42 * amt).toFixed(2)});`);
  });
  const lit = (name: string, hex: string) => { const x = m(name, { color: '#222', emissive: hex, emissiveIntensity: 0, roughness: 0.4 }); return x; };
  return {
    // Metalwork
    tower: thinSteel('#6d767b', 'tower'),
    wire: std({ name: 'wire', color: '#8f9498', roughness: 0.5, metalness: 0.25, transparent: true, depthWrite: false }, 'wire', (s) => thinPatch(s, 0.64, 0.66)),
    galv: m('galv', { color: '#a9b1b5', ...tx(T.galv(), 0.3), roughness: 0.55, metalness: 0.28 }),
    enamel: m('enamel', { color: '#f4f6f6', ...tx(T.galv(), 0.15), roughness: 0.5 }),
    alu: m('alu', { color: '#c3c8cb', roughness: 0.34, metalness: 0.8 }),
    darkSteel: m('darkSteel', { color: '#41474c', roughness: 0.6, metalness: 0.4 }),
    white: m('white', { color: '#e6e9ea', roughness: 0.38, metalness: 0.0 }),
    yellow: m('yellow', { color: '#e0a911', roughness: 0.48, metalness: 0.0 }),
    red: m('red', { color: '#a8281d', roughness: 0.5 }),
    black: m('black', { color: '#17191b', roughness: 0.7 }),
    paint: m('paint', { color: '#ffffff', roughness: 0.55 }),
    gloss: m('gloss', { color: '#ffffff', roughness: 0.22, metalness: 0.15 }),
    copper: m('copper', { color: '#6f8f7e', roughness: 0.7, metalness: 0.2 }),
    // Insulators
    porcelain: m('porcelain', { color: '#a9b1b2', roughness: 0.16 }),
    porcelainBrown: m('porcelainBrown', { color: '#54301f', roughness: 0.18 }),
    polymer: m('polymer', { color: '#8f979c', roughness: 0.45 }),
    glassDisc: m('glassDisc', { color: '#9fc4b7', roughness: 0.1, metalness: 0.05 }),
    // Masonry
    brickRed: m('brickRed', { ...tx(T.brick([[150, 78, 58], [164, 88, 62], [138, 68, 52], [172, 98, 72], [126, 66, 54]])), roughness: 0.92 }),
    brickBuff: m('brickBuff', { ...tx(T.brick([[174, 154, 124], [166, 145, 116], [182, 162, 132], [158, 137, 110]], [176, 170, 158])), roughness: 0.92 }),
    render: m('render', { ...tx(T.render([228, 222, 208]), 0.5), roughness: 0.95 }),
    concrete: m('concrete', { ...tx(T.concrete(), 0.6), roughness: 0.93 }),
    clad: m('clad', { ...tx(T.cladding()), roughness: 0.48, metalness: 0.12 }),
    panels: m('panels', { ...tx(T.panels([232, 234, 232])), roughness: 0.6 }),
    roller: m('roller', { ...tx(T.roller()), roughness: 0.5, metalness: 0.2 }),
    brickBrown: m('brickBrown', { ...tx(T.brick([[128, 92, 74], [116, 82, 68], [140, 102, 82], [108, 74, 62]])), roughness: 0.92 }),
    // Roofs
    tileRed: m('tileRed', { ...tx(T.roof([[148, 80, 54], [132, 70, 50], [160, 92, 64], [120, 66, 50]], 0.2, 0.12, 0.6)), roughness: 0.92 }),
    tileBrown: m('tileBrown', { ...tx(T.roof([[104, 84, 70], [92, 76, 66], [116, 94, 78], [84, 72, 64]], 0.3, 0.2, 1)), roughness: 0.92 }),
    slate: m('slate', { ...tx(T.roof([[92, 98, 106], [80, 86, 96], [104, 108, 114], [88, 88, 98]], 0.28, 0.2, 0)), roughness: 0.66 }),
    felt: m('felt', { ...tx(T.concrete([92, 94, 96]), 0.4), roughness: 0.95 }),
    // Ground surfaces
    gravel: area('gravel', { ...tx(T.gravel([[186, 183, 175], [168, 165, 158], [202, 198, 189], [150, 148, 142]])), roughness: 0.97, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    asphalt: area('asphalt', { ...tx(T.asphalt(), 0.6), roughness: 0.94, polygonOffsetFactor: -2, polygonOffsetUnits: -6 }),
    slab: area('slab', { ...tx(T.concrete([176, 173, 166]), 0.5), roughness: 0.94, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    paving: area('paving', { ...tx(T.concrete([176, 172, 164]), 0.5), roughness: 0.94, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    line: m('line', { color: '#d9d9d2', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }),
    timber: m('timber', { ...tx(T.bark(), 0.4), color: '#d6cbb8', roughness: 0.95 }),
    boards: m('boards', { ...tx(T.boards(), 0.5), roughness: 0.94 }),
    pole: m('pole', { ...tx(T.bark(), 0.35), color: '#a89a86', roughness: 0.95 }),
    trunk: m('trunk', { ...tx(T.bark(), 0.5), color: '#77705f', roughness: 0.96 }),
    // Farm plant: roof membrane, chopped silage and the plastic sheet over it
    membrane: m('membrane', { color: '#ffffff', roughness: 0.46 }),
    silage: m('silage', { ...tx(T.gravel([[214, 204, 170], [178, 166, 128], [236, 226, 196], [140, 132, 96]]), 1), roughness: 1 }),
    sheet: m('sheet', { color: '#1a1b1c', roughness: 0.58, side: THREE.DoubleSide }),
    // Glass and light
    glass: m('glass', { color: '#1b2329', roughness: 0.06, metalness: 0.0, envMapIntensity: 1.5 }),
    window: m('window', { color: '#20282e', roughness: 0.07, envMapIntensity: 1.4, emissive: '#ffb765', emissiveIntensity: 0 }),
    windowLit: m('windowLit', { color: '#20282e', roughness: 0.07, envMapIntensity: 1.4, emissive: '#ffb765', emissiveIntensity: 0 }),
    pv: m('pv', { ...tx(T.pv(), 0.2), roughness: 0.13, metalness: 0.1, envMapIntensity: 1.1 }),
    lamp: lit('lamp', '#ffd9a0'),
    beacon: lit('beacon', '#ff2a18'),
    // Cut-outs
    palisade: m('palisade', { ...tx(T.palisade()), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.3 }),
    mesh: m('mesh', { ...tx(T.mesh()), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.2 }),
  };
}
