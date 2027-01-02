/**
 * The "camera": renders the scene in HDR, then develops it.
 *
 *   scene (4x MSAA, half-float) -> contact shading from depth -> glow
 *   -> exposure, film curve, a touch of grading -> screen
 *
 * Colours are stored compressed (c / (1 + max c)) while anti-aliasing is
 * resolved, so thin dark wires keep their weight against a bright sky.
 */
import * as THREE from 'three';

const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const expand = 'vec3 ex(vec3 c){ return c / max(1.0 - max(c.r, max(c.g, c.b)), 0.004); }';

export class Post {
  private rt: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private ao2: THREE.WebGLRenderTarget; private mips: THREE.WebGLRenderTarget[] = [];
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private scene2 = new THREE.Scene(); private cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mAo: THREE.ShaderMaterial; private mBlur: THREE.ShaderMaterial; private mDown: THREE.ShaderMaterial; private mUp: THREE.ShaderMaterial; private mOut: THREE.ShaderMaterial;
  private mGlow: THREE.ShaderMaterial; private one: THREE.WebGLRenderTarget;
  /** Contact shading looks this far, as a share of its outdoor distance. */
  reach = 1; exposure = 1; glow = 0.05; focusTint = 0; aoOn: boolean;
  constructor(private gl: THREE.WebGLRenderer, private hi: boolean) {
    this.aoOn = hi; const hf = THREE.HalfFloatType, mk = (o: object) => new THREE.WebGLRenderTarget(4, 4, { type: hf, depthBuffer: false, ...o });
    this.rt = mk({ depthBuffer: true, samples: hi ? 4 : 2 }); this.rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    this.ao = mk({ type: THREE.UnsignedByteType }); this.ao2 = mk({ type: THREE.UnsignedByteType });
    for (let i = 0; i < 5; i++) this.mips.push(mk({}));
    const S = (u: object, f: string) => new THREE.ShaderMaterial({ uniforms: u as never, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false });
    this.mAo = S({ tD: { value: null }, uP: { value: new THREE.Matrix4() }, uI: { value: new THREE.Matrix4() }, uR: { value: 3 }, uPx: { value: new THREE.Vector2() } }, `
      varying vec2 vUv; uniform sampler2D tD; uniform mat4 uP, uI; uniform float uR; uniform vec2 uPx;
      // Always read depth at the exact pixel it was written for, or flat ground shades itself in bands.
      vec3 vp(vec2 u){ u = (floor(u / uPx) + 0.5) * uPx; vec4 q = uI * vec4(u * 2.0 - 1.0, texture2D(tD, u).r * 2.0 - 1.0, 1.0); return q.xyz / q.w; }
      float h(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main(){ float d0 = texture2D(tD, vUv).r; if (d0 > 0.999999) { gl_FragColor = vec4(1.0); return; }
        vec2 u0 = (floor(vUv / uPx - 0.25) + 0.5) * uPx; vec3 p = vp(u0); vec3 a = vp(u0 + vec2(uPx.x, 0.0)) - p, b = p - vp(u0 - vec2(uPx.x, 0.0)), c = vp(u0 + vec2(0.0, uPx.y)) - p, d = p - vp(u0 - vec2(0.0, uPx.y));
        vec3 dx = abs(a.z) < abs(b.z) ? a : b, dy = abs(c.z) < abs(d.z) ? c : d; vec3 n = normalize(cross(dx, dy));
        float R = clamp(-p.z * 0.028, 0.35, 5.5) * uR; float rs = clamp(R * uP[1][1] / -p.z * 0.5, 0.004, 0.12); float an = h(gl_FragCoord.xy) * 6.283, o = 0.0;
        for (int i = 0; i < 14; i++) { float t = (float(i) + 0.5) / 14.0, r = rs * t, g = an + float(i) * 2.399963; vec3 s = vp(u0 + vec2(cos(g) * uP[0][0] / uP[1][1], sin(g)) * r) - p; float l = length(s); o += max((dot(n, s) + p.z * 0.0022) / l - 0.10, 0.0) * smoothstep(R * 1.6, R * 0.2, l); }
        gl_FragColor = vec4(vec3(clamp(1.0 - o / 14.0 * 2.5, 0.0, 1.0)), 1.0); }`);
    this.mBlur = S({ tA: { value: null }, tD: { value: null }, uPx: { value: new THREE.Vector2() }, uN: { value: 1 }, uF: { value: 1000 } }, `
      varying vec2 vUv; uniform sampler2D tA, tD; uniform vec2 uPx; uniform float uN, uF; float lz(vec2 u){ float z = texture2D(tD, u).r * 2.0 - 1.0; return 2.0 * uN * uF / (uF + uN - z * (uF - uN)); }
      void main(){ float z0 = lz(vUv), s = 0.0, w = 0.0; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 u = vUv + vec2(float(i), float(j)) * uPx; float k = exp(-abs(lz(u) - z0) / (z0 * 0.012)); s += texture2D(tA, u).r * k; w += k; } gl_FragColor = vec4(vec3(s / w), 1.0); }`);
    this.mDown = S({ tA: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 1 } }, `varying vec2 vUv; uniform sampler2D tA; uniform vec2 uPx; uniform float uFirst; ${expand}
      vec3 g(vec2 o){ vec3 c = texture2D(tA, vUv + o * uPx).rgb; return uFirst > 0.5 ? min(ex(c), vec3(24.0)) : c; } void main(){ gl_FragColor = vec4((g(vec2(-1,-1)) + g(vec2(1,-1)) + g(vec2(-1,1)) + g(vec2(1,1))) * 0.25, 1.0); }`);
    this.mUp = S({ tA: { value: null }, tB: { value: null }, uPx: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D tA, tB; uniform vec2 uPx; void main(){ vec3 s = vec3(0.0); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture2D(tA, vUv + vec2(float(i), float(j)) * uPx).rgb * (i == 0 ? 2.0 : 1.0) * (j == 0 ? 2.0 : 1.0) / 16.0; gl_FragColor = vec4(mix(texture2D(tB, vUv).rgb, s, 0.6), 1.0); }`);
    this.mOut = S({ tC: { value: null }, tA: { value: null }, tB: { value: null }, uE: { value: 1 }, uG: { value: 0 }, uAo: { value: 1 }, uTint: { value: 0 }, uT: { value: 0 } }, `
      varying vec2 vUv; uniform sampler2D tC, tA, tB; uniform float uE, uG, uAo, uTint, uT; ${expand}
      vec3 film(vec3 x){ // ACES-style fit (Hill), softened so foliage and brick stay natural
        const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
        x = I * x; x = (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.4329510) + 0.238081); return clamp(O * x, 0.0, 1.0); }
      void main(){ vec3 c = ex(texture2D(tC, vUv).rgb); float a = mix(1.0, texture2D(tA, vUv).r, uAo); float l0 = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(a, 1.0, smoothstep(0.7, 2.5, l0) * 0.6);
        c = mix(c, texture2D(tB, vUv).rgb, uG); c *= uE; c = film(c); float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, 0.90);
        // Commercial view: cool, quiet landscape so the money stands out.
        c = mix(c, mix(vec3(l), c, 0.32) * vec3(0.80, 0.87, 0.96), uTint);
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.22; c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0; gl_FragColor = vec4(c, 1.0); }`);
    // Phones: every pass costs a millisecond or more whatever its size, so take the glow in one, not nine.
    this.one = mk({}); this.mGlow = S({ tA: { value: null } }, `varying vec2 vUv; uniform sampler2D tA; ${expand} void main(){ vec3 s = vec3(0.0); float w = 0.0; for (int i = 0; i < 24; i++) { float r = sqrt((float(i) + 0.5) / 24.0), a = float(i) * 2.399963, k = 1.0 - r * 0.8; s += min(ex(texture2D(tA, vUv + vec2(cos(a), sin(a) * 1.1) * r * 0.075).rgb), vec3(8.0)) * k; w += k; } gl_FragColor = vec4(s / w, 1.0); }`);
    this.scene2.add(this.quad); this.quad.frustumCulled = false;
  }
  /** Scene depth, for anything drawn over the finished picture. */
  get depth(): THREE.Texture { return this.rt.depthTexture!; }
  size(w: number, h: number) { if (this.rt.width === w && this.rt.height === h) return; this.rt.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.ao2.setSize(w >> 1, h >> 1); this.one.setSize(Math.max(2, w >> 4), Math.max(2, h >> 4)); if (this.hi) this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); }
  /** Runs `f` as if drawing into the picture, and starts on this class's own shaders. */
  warm(f: () => void) { const gl = this.gl; gl.setRenderTarget(this.rt); f(); for (const m of [this.mAo, this.mBlur, this.mDown, this.mUp, this.mGlow]) { this.quad.material = m; gl.compile(this.scene2, this.cam2); } gl.setRenderTarget(null); this.quad.material = this.mOut; gl.compile(this.scene2, this.cam2); }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.scene2, this.cam2); }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, t: number) {
    const gl = this.gl, u = (m: THREE.ShaderMaterial) => m.uniforms; const s = gl.getDrawingBufferSize(new THREE.Vector2()); this.size(s.x, s.y);
    gl.setRenderTarget(this.rt); gl.render(scene, cam); gl.shadowMap.needsUpdate = false;
    if (this.aoOn) { u(this.mAo).tD.value = this.rt.depthTexture; u(this.mAo).uR.value = 3 * this.reach; u(this.mAo).uP.value = cam.projectionMatrix; u(this.mAo).uI.value = cam.projectionMatrixInverse; u(this.mAo).uPx.value.set(1 / s.x, 1 / s.y); this.pass(this.mAo, this.ao); u(this.mBlur).tA.value = this.ao.texture; u(this.mBlur).tD.value = this.rt.depthTexture; u(this.mBlur).uPx.value.set(2 / s.x, 2 / s.y); u(this.mBlur).uN.value = cam.near; u(this.mBlur).uF.value = cam.far; this.pass(this.mBlur, this.ao2); }
    const tmp = this.up; if (!this.hi) { u(this.mGlow).tA.value = this.rt.texture; this.pass(this.mGlow, this.one); } else {
    let src: THREE.Texture = this.rt.texture, sw = s.x, sh = s.y; this.mips.forEach((m, i) => { u(this.mDown).tA.value = src; u(this.mDown).uPx.value.set(1 / sw, 1 / sh); u(this.mDown).uFirst.value = i ? 0 : 1; this.pass(this.mDown, m); src = m.texture; sw = m.width; sh = m.height; });
    // Collapse back up into the first glow level.
    const M = this.mips; for (let i = M.length - 2; i >= 0; i--) { const to = tmp[i] ??= new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); to.setSize(M[i].width, M[i].height); u(this.mUp).tA.value = i === M.length - 2 ? M[i + 1].texture : tmp[i + 1].texture; u(this.mUp).tB.value = M[i].texture; u(this.mUp).uPx.value.set(1 / M[i + 1].width, 1 / M[i + 1].height); this.pass(this.mUp, to); } }
    const o = u(this.mOut); o.tC.value = this.rt.texture; o.tA.value = this.ao2.texture; o.tB.value = this.hi ? tmp[0].texture : this.one.texture; o.uE.value = this.exposure; o.uG.value = this.glow; o.uAo.value = this.aoOn ? 1 : 0; o.uTint.value = this.focusTint; o.uT.value = t % 10; this.pass(this.mOut, null);
  }
  private up: THREE.WebGLRenderTarget[] = [];
  dispose() { [this.rt, this.one, this.ao, this.ao2, ...this.mips, ...this.up].forEach((r) => r.dispose()); }
}
