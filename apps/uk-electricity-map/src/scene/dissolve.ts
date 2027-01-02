/**
 * Fades the last picture into the next one. Used where flying would mean going
 * through a wall: into an office, out of it, or from one room to another.
 */
import * as THREE from 'three';

export class Dissolve {
  private tex?: THREE.FramebufferTexture; private a = 0; private cam = new THREE.Camera(); private scene = new THREE.Scene();
  private m = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, a: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 u; void main(){ gl_FragColor = vec4(texture2D(t, u).rgb, a); }' });
  constructor(private gl: THREE.WebGLRenderer) { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); q.frustumCulled = false; this.scene.add(q); }
  /** Keep what is on the canvas now. Call it straight after drawing. */
  take() { const s = this.gl.getDrawingBufferSize(new THREE.Vector2()); if (!this.tex || this.tex.image.width !== s.x || this.tex.image.height !== s.y) { this.tex?.dispose(); this.tex = new THREE.FramebufferTexture(s.x, s.y); } this.gl.setRenderTarget(null); this.gl.copyFramebufferToTexture(this.tex); this.m.uniforms.t.value = this.tex; this.a = 1; }
  draw(dt: number) { if (this.a <= 0) return; this.a = Math.max(0, this.a - dt / 0.7); this.m.uniforms.a.value = this.a * this.a * (3 - 2 * this.a); const ac = this.gl.autoClear; this.gl.autoClear = false; this.gl.setRenderTarget(null); this.gl.render(this.scene, this.cam); this.gl.autoClear = ac; }
}
