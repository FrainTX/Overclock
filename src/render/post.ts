// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Постобработка «кино»: тональная компрессия (ACES), свечение ярких мест (огонь, неон, солнце), затенение
// в углах и стыках (GTAO, только «Ультра»), цветокоррекция с виньеткой, сглаживание SMAA.
// level: 0 — выкл (рендер напрямую), 1 — кино, 2 — кино + AO.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

/** Цветокоррекция: контраст, насыщенность, тёплые света / холодные тени, виньетка (после тональной компрессии, в sRGB). */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.06 }, uCon: { value: 1.06 }, uVig: { value: 0.32 }, uNight: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
uniform sampler2D tDiffuse; uniform float uSat; uniform float uCon; uniform float uVig; uniform float uNight;
varying vec2 vUv;
void main() {
  vec4 t = texture2D(tDiffuse, vUv);
  vec3 c = t.rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);                                        // насыщенность
  c = (c - 0.5) * uCon + 0.5;                                      // контраст
  c += mix(vec3(-0.012, 0.0, 0.025), vec3(0.03, 0.012, -0.02), smoothstep(0.2, 0.8, l)) * (1.0 - uNight * 0.6); // тени холоднее, света теплее
  c = mix(c, c * vec3(0.85, 0.92, 1.12), uNight * 0.35);           // ночь синее
  vec2 d = vUv - 0.5;
  c *= 1.0 - uVig * smoothstep(0.35, 0.85, length(d * vec2(1.25, 1.0)));
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), t.a);
}`,
};

export class Post {
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  private ao: GTAOPass | null = null;
  private grade: ShaderPass | null = null;
  private smaa: SMAAPass | null = null;
  level = 0;
  private w = 1; private h = 1;
  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {}

  setLevel(level: number, msaa: boolean) {
    if (level === this.level && (this.composer || level === 0)) return;
    this.dispose();
    this.level = level;
    const r = this.renderer;
    if (level <= 0) { r.toneMapping = THREE.NoToneMapping; r.toneMappingExposure = 1; return; }
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.18;
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: msaa ? 4 : 0 });
    const c = new EffectComposer(r, rt);
    c.addPass(new RenderPass(this.scene, this.camera));
    if (level >= 2) {
      this.ao = new GTAOPass(this.scene, this.camera, size.x, size.y);
      this.ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 12 });
      this.ao.blendIntensity = 0.85;
      c.addPass(this.ao);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.32, 0.55, 0.92);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());                       // ACES + sRGB
    this.grade = new ShaderPass(GradeShader); c.addPass(this.grade);
    if (!msaa) { this.smaa = new SMAAPass(); c.addPass(this.smaa); }
    this.composer = c;
    this.setSize(this.w, this.h);
  }
  setSize(w: number, h: number) {
    this.w = w; this.h = h;
    if (!this.composer) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
  }
  /** Ночь 0..1: свечение сильнее (фонари, печи), картинка синее. */
  setNight(n: number) {
    if (this.grade) this.grade.uniforms.uNight.value = n;
    if (this.bloom) { this.bloom.strength = 0.3 + n * 0.55; this.bloom.threshold = 0.92 - n * 0.3; }
    if (this.renderer.toneMapping !== THREE.NoToneMapping) this.renderer.toneMappingExposure = 1.18 + n * 0.25;
  }
  render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    if (!this.composer) return;
    for (const p of this.composer.passes) (p as { dispose?: () => void }).dispose?.();
    this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose();
    this.composer = null; this.bloom = null; this.ao = null; this.grade = null; this.smaa = null;
    this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.toneMappingExposure = 1;
  }
}
