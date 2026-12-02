// N1ks Engine · вода. Стандартный материал three (свет, тени, туман, отражение неба через envMap) + свой шейдер:
// 6 направленных волн (как у Гerstner — гребни острые, впадины пологие) и мелкая рябь, точные нормали из
// производных; Френель — у горизонта вода зеркальная, под ногами прозрачнее; глубокий синий во впадинах,
// бирюза на гребнях; пена на вершинах волн; гладкая вода блестит, пена матовая. Плоскость может быть одним
// квадом — волны только в шейдере, вершины не нужны.
import * as THREE from 'three';

export interface WaterOptions {
  /** Цвет глубины и цвет гребней/мелководья. */
  deep?: number; shallow?: number;
  /** Сила пены 0..1 и высота волн (масштаб нормалей). */
  foam?: number; choppy?: number;
  /** Длина самых крупных волн, м. */
  scale?: number;
}

export interface WaterUniforms { uTime: { value: number }; uDeep: { value: THREE.Color }; uShallow: { value: THREE.Color }; uFoam: { value: number }; uChop: { value: number }; uScale: { value: number } }

/** Материал воды. Время — uniforms.uTime.value (секунды). */
export function makeWaterMaterial(o: WaterOptions = {}): THREE.MeshStandardMaterial & { uniforms: WaterUniforms } {
  const U: WaterUniforms = {
    uTime: { value: 0 }, uDeep: { value: new THREE.Color(o.deep ?? 0x0b3a5a) }, uShallow: { value: new THREE.Color(o.shallow ?? 0x2b9aa8) },
    uFoam: { value: o.foam ?? 0.6 }, uChop: { value: o.choppy ?? 1 }, uScale: { value: o.scale ?? 14 },
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.9 }) as THREE.MeshStandardMaterial & { uniforms: WaterUniforms };
  m.uniforms = U;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP; uniform float uTime, uFoam, uChop, uScale; uniform vec3 uDeep, uShallow;
float wHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1, 0)), u.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), u.x), u.y); }
// одна волна: высота и наклон; острые гребни — синус в степени (1 + sin) / 2
void wWave(vec2 p, vec2 d, float len, float amp, float spd, inout float h, inout vec2 g) {
  float k = 6.2831 / len, f = dot(d, p) * k + uTime * spd * sqrt(9.8 * k);
  float s = 0.5 + 0.5 * sin(f), c = cos(f);
  h += amp * s * s; g += d * (amp * s * c * k);
}
float wField(vec2 p, out vec2 g) {
  float h = 0.0; g = vec2(0.0); float L = uScale;
  wWave(p, normalize(vec2(1.0, 0.35)), L, 0.32, 0.9, h, g);
  wWave(p, normalize(vec2(-0.6, 1.0)), L * 0.61, 0.2, 1.0, h, g);
  wWave(p, normalize(vec2(0.8, -0.7)), L * 0.37, 0.13, 1.05, h, g);
  wWave(p, normalize(vec2(-1.0, -0.2)), L * 0.23, 0.08, 1.1, h, g);
  wWave(p, normalize(vec2(0.2, 1.0)), L * 0.13, 0.05, 1.2, h, g);
  wWave(p, normalize(vec2(1.0, 0.9)), L * 0.07, 0.03, 1.3, h, g);
  // рябь от ветра
  vec2 q = p * 1.7 + vec2(uTime * 0.6, uTime * 0.25);
  float r = wNoise(q) * 0.5 + wNoise(q * 2.3 - uTime * 0.4) * 0.3;
  g += (vec2(wNoise(q + vec2(0.05, 0.0)), wNoise(q + vec2(0.0, 0.05))) - wNoise(q)) * 1.2;
  return h + r * 0.06;
}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  vec2 wg; float wh = wField(vWP.xz, wg);
  // вдали детали сглаживаются (без мерцания), вблизи — полные
  float wFar = clamp(length(vViewPosition) / 220.0, 0.0, 1.0);
  wg *= uChop * (1.0 - wFar * 0.75);
  vec3 wN = normalize(vec3(-wg.x, 1.0, -wg.y));
  normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);
  float wFres = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);`)
      .replace('#include <lights_physical_fragment>', `
  {
    // цвет: глубина во впадинах, бирюза на гребнях; пена на вершинах (до расчёта материала — в освещение)
    float crest = smoothstep(0.25, 0.7, wh);
    vec3 col = mix(uDeep, uShallow, crest * 0.75 + 0.08);
    float foam = smoothstep(0.66, 0.9, wh + (wNoise(vWP.xz * 3.1 + uTime * 0.3) - 0.5) * 0.25) * uFoam * (1.0 - wFar);
    col = mix(col, vec3(0.93, 0.97, 1.0), foam);
    diffuseColor.rgb = col;
    diffuseColor.a = mix(0.8, 0.97, max(wFres, foam));
    roughnessFactor = mix(0.04, 0.5, foam);
  }
#include <lights_physical_fragment>`);
  };
  m.customProgramCacheKey = () => 'n1ks-water-2';
  return m;
}
