// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Общие кусочки шейдеров сцены меню: хэши, шум, fbm.
export const NOISE = /* glsl */`
float mh11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float mh21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float mh31(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
float mn2(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mh21(i), mh21(i + vec2(1, 0)), u.x), mix(mh21(i + vec2(0, 1)), mh21(i + vec2(1, 1)), u.x), u.y); }
float mn3(vec3 p) { vec3 i = floor(p), f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(mh31(i), mh31(i + vec3(1, 0, 0)), u.x), mix(mh31(i + vec3(0, 1, 0)), mh31(i + vec3(1, 1, 0)), u.x), u.y),
             mix(mix(mh31(i + vec3(0, 0, 1)), mh31(i + vec3(1, 0, 1)), u.x), mix(mh31(i + vec3(0, 1, 1)), mh31(i + vec3(1, 1, 1)), u.x), u.y), u.z); }
float mfbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * mn2(p); p = p * 2.03 + 17.1; a *= 0.5; } return v / 0.9375; }
`;

/** Детерминированный генератор (одинаковая сцена при каждом запуске). */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Шум значений на JS (рельеф снега). */
export function vnoise(x: number, z: number) {
  const h = (i: number, j: number) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j;
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
