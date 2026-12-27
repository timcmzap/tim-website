/**
 * Sky, baked once.
 *
 * A single-scattering atmosphere (Rayleigh + Mie) with ray-marched cumulus is
 * far too slow to draw every frame, but it only has to be right once. It is
 * rendered into an HDR cube map at start-up, used as the backdrop, and blurred
 * into the environment light — so the steel, glass and water all reflect the
 * same sky you are looking at.
 */
import * as THREE from 'three';

export type SkyLook = { sun: THREE.Vector3; cover: number; cloudGain: number; exposure: number; turbidity: number; night: number };

const frag = /* glsl */ `
precision highp float;
varying vec3 vDir;
uniform vec3 uSun; uniform float uCover, uGain, uExp, uTurb, uNight; uniform bool uDisc;
const float PI = 3.14159265, Re = 6360e3, Ra = 6420e3;
const vec3 bR = vec3(5.8e-6, 13.5e-6, 33.1e-6);
float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float a = 0.5, t = 0.0; for (int i = 0; i < 6; i++) { t += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return t; }
vec2 sph(vec3 o, vec3 d, float r) { float b = dot(o, d), c = dot(o, o) - r*r, h = b*b - c; if (h < 0.0) return vec2(1e9, -1e9); h = sqrt(h); return vec2(-b-h, -b+h); }
vec3 atmosphere(vec3 d, vec3 s, out vec3 trans) {
  vec3 o = vec3(0.0, Re + 60.0, 0.0); vec2 e = sph(o, d, Ra); vec2 g = sph(o, d, Re);
  float tmax = e.y; if (g.x > 0.0) tmax = min(tmax, g.x);
  float bM = 21e-6 * uTurb; float mu = dot(d, s);
  float pR = 3.0/(16.0*PI)*(1.0+mu*mu); float gg = 0.76;
  float pM = 3.0/(8.0*PI)*((1.0-gg*gg)*(1.0+mu*mu))/((2.0+gg*gg)*pow(1.0+gg*gg-2.0*gg*mu, 1.5));
  float ds = tmax/32.0, oR = 0.0, oM = 0.0; vec3 sR = vec3(0), sM = vec3(0);
  for (int i = 0; i < 32; i++) { vec3 p = o + d*(float(i)+0.5)*ds; float h = length(p)-Re; float hR = exp(-h/8000.0)*ds, hM = exp(-h/1200.0)*ds; oR += hR; oM += hM;
    float te = sph(p, s, Ra).y, l = te/8.0, lR = 0.0, lM = 0.0; bool ok = true;
    for (int j = 0; j < 8; j++) { vec3 q = p + s*(float(j)+0.5)*l; float hh = length(q)-Re; if (hh < 0.0) { ok = false; break; } lR += exp(-hh/8000.0)*l; lM += exp(-hh/1200.0)*l; }
    if (ok) { vec3 tau = bR*(oR+lR) + bM*1.1*(oM+lM); vec3 a = exp(-tau); sR += a*hR; sM += a*hM; } }
  trans = exp(-(bR*oR + bM*1.1*oM));
  // Second-order light, roughly: stops the zenith going black at low sun.
  vec3 ms = (vec3(0.012, 0.022, 0.045) + vec3(0.13, 0.17, 0.22) * exp(-max(d.y, 0.0) * 9.0)) * smoothstep(-0.15, 0.3, s.y);
  return 21.0*(sR*bR*pR + sM*bM*pM) + ms;
}
float dens(vec3 p) {
  float h = (p.y - 950.0) / 1150.0; if (h < 0.0 || h > 1.0) return 0.0;
  vec3 q = p / 2100.0;
  float big = noise(q * 0.45 + 4.7) * 0.55 + noise(q * 1.1 + 11.0) * 0.45;
  float base = fbm(q * 2.2 + 3.0);
  float shape = big * 0.62 + base * 0.62 - (1.0 - uCover);
  shape -= smoothstep(0.35, 1.0, h) * 0.22;             // rounded tops
  shape *= smoothstep(0.0, 0.08, h);                     // flat bases
  shape -= fbm(q * 13.0) * 0.10;                         // cauliflower edges
  return clamp(shape * 7.0, 0.0, 1.0);
}
void main() {
  vec3 d = normalize(vDir); vec3 dd = d; dd.y = max(dd.y, 0.0); dd = normalize(dd + vec3(0.0, 0.0008, 0.0));
  vec3 tr; vec3 c = atmosphere(dd, uSun, tr);
  // Sunlight colour after the atmosphere, for lighting the clouds.
  vec3 sunT; atmosphere(normalize(vec3(uSun.x, max(uSun.y, 0.03), uSun.z)), uSun, sunT);
  if (dd.y > 0.015 && uGain > 0.0) {
    float t0 = 950.0/dd.y, t1 = 2100.0/dd.y; t1 = min(t1, t0 + 9000.0); const int N = 72; float ds = (t1-t0)/float(N);
    float T = 1.0; vec3 L = vec3(0.0); float j = hash(d*913.0);
    float mu = dot(dd, uSun); float ph = mix(0.75, 2.6, pow(max(mu, 0.0), 8.0));
    vec3 amb = mix(vec3(0.30,0.40,0.56), vec3(0.10,0.10,0.17), smoothstep(0.25, 0.0, uSun.y));
    for (int i = 0; i < N; i++) { vec3 p = dd*(t0 + (float(i)+j)*ds); float n = dens(p);
      if (n > 0.01) { float l = 0.0; for (int k = 1; k <= 5; k++) l += dens(p + uSun*float(k)*float(k)*18.0) * 45.0*float(k);
        float sh = exp(-l*0.0075)*0.8 + exp(-l*0.0014)*0.2; float hh = clamp((p.y-950.0)/1150.0, 0.0, 1.0);
        vec3 li = sunT*2.1*sh*ph + amb*(0.55+0.75*hh); float a = 1.0-exp(-n*ds*0.011); L += T*a*li; T *= 1.0-a; if (T < 0.01) break; } }
    float fade = exp(-t0/15000.0); L *= uGain; float aa = (1.0-T)*fade; c = c*(1.0-aa) + mix(c*aa, L*fade, 1.0);
    // High thin cirrus.
    vec2 q = dd.xz/dd.y; float ci = smoothstep(0.50, 0.95, fbm(vec3(q.x*0.8, q.y*2.6, 3.0)+fbm(vec3(q*0.7, 9.0)))) * 0.22 * smoothstep(0.03, 0.3, dd.y);
    c = mix(c, sunT*1.2+vec3(0.22,0.26,0.32), ci*T);
  }
  // Light scattered many times over takes the green out of a low horizon.
  c *= mix(vec3(1.0), vec3(1.03, 1.02, 1.17), exp(-max(d.y, 0.0) * 14.0) * smoothstep(0.1, 0.4, uSun.y));
  if (uNight > 0.0) {
    c += vec3(0.010,0.015,0.034)*uNight*(0.6+0.4*d.y);
  }
  if (uDisc) c += sunT * 260.0 * smoothstep(0.99994, 0.99997, dot(d, uSun));
  // Below the horizon: soft land-coloured bounce, only ever seen in reflections (from height the true horizon sits a little below level).
  if (d.y < 0.0) c = mix(c, vec3(dot(c, vec3(0.33)))*vec3(0.55,0.56,0.42), smoothstep(-0.10, -0.30, d.y));
  gl_FragColor = vec4(min(c*uExp, vec3(180.0)), 1.0);
}`;

export function bakeSky(renderer: THREE.WebGLRenderer, look: SkyLook, size: number) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, toneMapped: false,
    uniforms: {
      uSun: { value: look.sun }, uCover: { value: look.cover }, uGain: { value: look.cloudGain }, uExp: { value: look.exposure },
      uTurb: { value: look.turbidity }, uNight: { value: look.night }, uDisc: { value: false },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: frag,
  });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), mat));
  const make = (s: number, disc: boolean) => {
    mat.uniforms.uDisc.value = disc;
    const rt = new THREE.WebGLCubeRenderTarget(s, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const cam = new THREE.CubeCamera(0.1, 100, rt);
    const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    cam.update(renderer, scene);
    renderer.toneMapping = tm;
    return rt;
  };
  const backdrop = make(size, true);
  const small = make(128, false);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromCubemap(small.texture);
  small.dispose(); pmrem.dispose(); mat.dispose();
  return { background: backdrop.texture, environment: env.texture, dispose: () => { backdrop.dispose(); env.dispose(); } };
}
