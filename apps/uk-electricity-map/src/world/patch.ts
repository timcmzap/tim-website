/**
 * Shared shader changes, applied once to three's built-in chunks so that every
 * material in the scene agrees about the air it is standing in:
 *
 *  - aerial perspective: distance haze that is thicker near the ground and
 *    warmer towards the sun, instead of a flat grey fade
 *  - cloud shadows: soft patches of shade drifting over land, sea and steel
 */
import * as THREE from 'three';

export const air = {
  uHaze: { value: new THREE.Color('#b9c9d8') },
  uHazeSun: { value: new THREE.Color('#ffe9cc') },
  uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.4) },
  uHazeDensity: { value: 0.000055 },
  uSky: { value: null as THREE.CubeTexture | null },
  uTime: { value: 0 },
  uCloudShade: { value: 0.55 },
};

export function patchShaders() {
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  if (C.fog_pars_fragment.includes('applyAir')) return; // the chunks are global: patch them once
  const lib = THREE.ShaderLib as unknown as Record<string, { uniforms: Record<string, unknown> }>;
  const U = THREE.UniformsLib as unknown as Record<string, Record<string, unknown>>;
  void lib; void U;

  C.fog_pars_vertex = `#ifdef USE_FOG
    varying float vFogDepth; varying vec3 vFogDir;
  #endif`;
  C.fog_vertex = `#ifdef USE_FOG
    vFogDepth = -mvPosition.z;
    vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;
  #endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogDir;
    uniform vec3 uHaze; uniform vec3 uHazeSun; uniform vec3 uSunDir; uniform float uHazeDensity; uniform samplerCube uSky;
    vec3 applyAir(vec3 c) {
      float d = length(vFogDir); vec3 dir = vFogDir / max(d, 0.001);
      // Exponential height fog, integrated along the ray (scale height 900 m).
      float h = max(cameraPosition.y, 0.0); float k = 1.0 / 900.0;
      float t = dir.y * d * k;
      float opt = uHazeDensity * d * exp(-h * k) * (abs(t) > 0.0001 ? (1.0 - exp(-t)) / t : 1.0);
      float f = 1.0 - exp(-opt * (1.0 + opt * 0.35));
      float s = pow(max(dot(dir, uSunDir), 0.0), 6.0);
      c = mix(c, mix(uHaze, uHazeSun, s * 0.55), clamp(f, 0.0, 1.0));
      // The last few kilometres dissolve into the actual sky behind them, so
      // neither the edge of the land nor the sea ends in a line.
      float e = smoothstep(8000.0, 21000.0, d);
      if (e > 0.0) c = mix(c, textureLod(uSky, vec3(dir.x, max(dir.y, -0.07), dir.z), 3.0).rgb, e * (2.0 - e));
      return c;
    }
  #endif`;
  C.fog_fragment = '';
  // Haze belongs in linear light, before the film curve. Colours leave the
  // shader compressed; post.ts expands them again.
  C.tonemapping_fragment = `#ifdef USE_FOG
    gl_FragColor.rgb = applyAir(gl_FragColor.rgb);
  #endif
  gl_FragColor.rgb = max(gl_FragColor.rgb, vec3(0.0)); gl_FragColor.rgb /= 1.0 + max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));`;

  // Cloud shadows on every directional light.
  C.lights_pars_begin = `
    uniform float uTime; uniform float uCloudShade;
    float csHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float csNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(csHash(i), csHash(i + vec2(1, 0)), f.x), mix(csHash(i + vec2(0, 1)), csHash(i + vec2(1, 1)), f.x), f.y); }
    float cloudShade(vec3 wp) {
      vec2 p = (wp.xz + vec2(uTime * 6.0, uTime * 2.0)) / 1150.0;
      float n = csNoise(p) * 0.6 + csNoise(p * 2.3 + 7.1) * 0.28 + csNoise(p * 5.1 + 3.3) * 0.12;
      return 1.0 - uCloudShade * smoothstep(0.52, 0.70, n);
    }
  ` + C.lights_pars_begin;
  C.lights_fragment_begin = C.lights_fragment_begin.replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    `getDirectionalLightInfo( directionalLight, directLight );
     directLight.color *= cloudShade(cameraPosition + transpose(mat3(viewMatrix)) * (-vViewPosition));`,
  );
}

/** Wire the shared uniforms into a material (call once per material). */
export function inAir<T extends THREE.Material>(m: T, extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void, key = ''): T {
  m.onBeforeCompile = (s) => {
    for (const [k, u] of Object.entries(air)) s.uniforms[k] = u;
    extra?.(s);
  };
  m.customProgramCacheKey = () => 'air' + key;
  return m;
}

export function std(p: THREE.MeshStandardMaterialParameters, key = '', extra?: (s: THREE.WebGLProgramParametersWithUniforms) => void) {
  return inAir(new THREE.MeshStandardMaterial({ vertexColors: true, ...p }), extra, key);
}
