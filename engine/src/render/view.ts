// N1ks Engine · отрисовщик и окно: создание WebGLRenderer с настройками студии, размер под окно,
// разрешение рендера в процентах, прогрев шейдеров.
import * as THREE from 'three';

export interface RendererOptions {
  /** MSAA задаётся при создании контекста — смена только после перезапуска. */
  antialias?: boolean;
  clearColor?: number;
}

/** WebGLRenderer с цветом sRGB, тенями PCF и упором на производительность. */
export function createRenderer(canvas: HTMLCanvasElement, o: RendererOptions = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: !!o.antialias, powerPreference: 'high-performance' });
  r.shadowMap.type = THREE.PCFShadowMap;
  r.outputColorSpace = THREE.SRGBColorSpace;
  if (o.clearColor !== undefined) r.setClearColor(o.clearColor);
  return r;
}

/** Плотность пикселей для «разрешения рендера» в процентах (40..200) с учётом экрана, в пределах 0.25..3. */
export function pixelRatioFor(resPercent: number, dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1) {
  return Math.max(0.25, Math.min(3, dpr * resPercent / 100));
}

/** Подогнать отрисовщик, камеру и постобработку под размер окна. */
export function fitView(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, w: number, h: number, post?: { setSize(w: number, h: number): void } | null) {
  renderer.setSize(w, h, false);
  const cv = renderer.domElement;
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  camera.aspect = w / Math.max(1, h);
  camera.updateProjectionMatrix();
  post?.setSize(w, h);
}

/**
 * Прогрев шейдеров: three собирает программу при первой отрисовке объекта, и скрытые до поры объекты
 * (эффекты, призраки стройки, пулы) собирались посреди игры — кадр замирал на 0.3–1 с.
 * Здесь всё скрытое на миг делается видимым и компилируется заранее. Возвращает, сколько было скрыто.
 */
export function warmup(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const hidden: THREE.Object3D[] = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  try { renderer.compile(scene, camera); } catch (e) { console.warn('[engine] прогрев шейдеров', e); }
  for (const o of hidden) o.visible = false;
  return hidden.length;
}
