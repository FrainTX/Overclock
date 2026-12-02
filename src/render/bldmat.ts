// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Материал построек: PBR (металл/шероховатость) + процедурные фактуры по классу грани (render/matclass.ts):
// кирпичная и каменная кладка, бетон с опалубкой, доски с волокнами, шлифованная сталь, латунь с патиной,
// крашеные панели с потёртыми рёбрами. Рельеф (швы, фаски) — bump по производным, без текстур.
// Пер-инстансное состояние iState: 1 — машина работает (вибрация, свечение огня/неона).
import * as THREE from 'three';
import { markShared } from '@n1ks/engine';

/** Общие юниформы всех материалов построек. */
export const BLD_U = {
  uTime: { value: 0 },
  /** Мокрые поверхности (дождь): 0..1. */
  uWet: { value: 0 },
  /** Снежный покров на крышах и верхних гранях 0..1. */
  uCover: { value: 0 },
};

const VERT_PARS = /* glsl */`
attribute vec4 surf;
attribute float mtl;
attribute float iState;
varying vec4 vSurf;
varying float vMtl;
varying float vState;
varying vec3 vLoc;
varying float vUpY;
uniform float uTime;
`;
const VERT_MAIN = /* glsl */`
vSurf = surf; vMtl = mtl; vState = iState; vLoc = position;
{ vec3 n0 = objectNormal;
#ifdef USE_INSTANCING
  n0 = mat3(instanceMatrix) * n0;
#endif
  vUpY = normalize(mat3(modelMatrix) * n0).y; }
#ifdef USE_INSTANCING
  // работающая машина мелко дрожит (камень/кирпич/бетон — нет); фаза — от положения постройки
  if (iState > 0.5 && mtl != 4.0 && mtl != 5.0 && mtl != 6.0) {
    float ph = dot(instanceMatrix[3].xz, vec2(1.7, 2.3));
    float k = smoothstep(0.25, 1.6, position.y) * 0.0045;
    transformed.x += sin(uTime * 41.0 + ph) * k;
    transformed.z += cos(uTime * 37.0 + ph * 1.3) * k;
  }
#endif
`;

const FRAG_PARS = /* glsl */`
varying vec4 vSurf;
varying float vMtl;
varying float vState;
varying vec3 vLoc;
varying float vUpY;
uniform float uTime;
uniform float uWet;
uniform float uCover;
float ocH21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ocN(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(ocH21(i), ocH21(i + vec2(1, 0)), u.x), mix(ocH21(i + vec2(0, 1)), ocH21(i + vec2(1, 1)), u.x), u.y);
}
float ocF(vec2 p) {
  float v = ocN(p) * 0.5; p *= 2.03; v += ocN(p) * 0.25;
#if OC_Q > 1
  p *= 2.01; v += ocN(p) * 0.125;
#endif
  return v / (OC_Q > 1 ? 0.875 : 0.75);
}
/** Кладка: (u,v) → [шов 0..1 (1 — середина кирпича), id кирпича]. */
vec2 ocBond(vec2 p, vec2 sz, float mortar) {
  float row = floor(p.y / sz.y);
  float x = p.x / sz.x + mod(row, 2.0) * 0.5;
  vec2 f = vec2(fract(x) * sz.x, fract(p.y / sz.y) * sz.y);
  float m = min(min(f.x, sz.x - f.x), min(f.y, sz.y - f.y));
  return vec2(smoothstep(mortar * 0.4, mortar, m), ocH21(vec2(floor(x), row)));
}
vec3 ocPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz)), vSigmaY = normalize(dFdy(surf_pos.xyz)), vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
`;

// фактура: меняет diffuseColor и задаёт ocRough/ocMetal/ocEmis/ocH
const FRAG_COLOR = /* glsl */`
float ocRough = 0.6, ocMetal = 0.0, ocH = 0.0; vec3 ocEmis = vec3(0.0);
{
  vec2 p = vSurf.xy, sz = vSurf.zw;
  float e = min(min(p.x, sz.x - p.x), min(p.y, sz.y - p.y));   // до ближайшего ребра грани, м
  float bev = 1.0 - smoothstep(0.0, 0.035, e);                  // фаска
  int m = int(vMtl + 0.5);
  vec3 c = diffuseColor.rgb;
  float n1 = ocF(p * 3.1 + vec2(vMtl * 7.0));
  if (m == 4 || m == 6) {                // камень / кирпич: кладка
    vec2 b = m == 6 ? ocBond(p, vec2(0.25, 0.085), 0.014) : ocBond(p, vec2(0.52, 0.26), 0.02);
    c *= mix(0.62, 0.86 + 0.28 * b.y, b.x) * (0.9 + 0.2 * n1);
    ocRough = 0.92; ocH = (b.x - 1.0) * 0.012 + n1 * 0.004;
  } else if (m == 5) {                   // бетон: опалубка и поры
    vec2 b = ocBond(p, vec2(1.2, 0.6), 0.008);
    float pore = step(0.93, ocH21(floor(p * 90.0)));
    c *= (0.86 + 0.22 * n1) * mix(0.9, 1.0, b.x) * (1.0 - pore * 0.25);
    ocRough = 0.95; ocH = (b.x - 1.0) * 0.004 - pore * 0.003;
  } else if (m == 7) {                   // дерево: доски вдоль длинной стороны, волокна
    vec2 q = sz.x >= sz.y || sz.x > 400.0 ? p : p.yx;
    float plank = floor(q.y / 0.18), seam = smoothstep(0.004, 0.012, min(fract(q.y / 0.18), 1.0 - fract(q.y / 0.18)) * 0.18);
    float grain = sin(q.x * 9.0 + ocN(vec2(q.x * 1.5, q.y * 22.0 + plank * 9.0)) * 7.0 + plank * 3.0);
    c *= (0.82 + 0.22 * ocH21(vec2(plank, 3.0))) * (0.9 + 0.1 * grain) * mix(0.7, 1.0, seam);
    ocRough = 0.78; ocH = (seam - 1.0) * 0.006 + grain * 0.0015;
  } else if (m == 1 || m == 9) {         // сталь / тёмный металл: шлифовка, пятна
    float brush = ocN(vec2(p.x * 1.5, p.y * 70.0));
    float dirt = smoothstep(0.55, 0.85, ocF(p * 1.3 + 4.0));
    c *= (0.9 + 0.14 * brush) * (1.0 - dirt * 0.25);
    ocRough = m == 9 ? 0.72 : 0.42 + brush * 0.12 + dirt * 0.3; ocMetal = m == 9 ? 0.3 : 0.62;
    ocH = brush * 0.0012;
  } else if (m == 2 || m == 3) {         // латунь / медь: блеск и патина
    float tarn = smoothstep(0.5, 0.82, ocF(p * 2.2 + 11.0));
    vec3 pat = m == 3 ? vec3(0.32, 0.55, 0.45) : c * 0.55;
    c = mix(c * (0.95 + 0.1 * n1), pat, tarn * (m == 3 ? 0.55 : 0.6));
    ocRough = 0.24 + tarn * 0.45; ocMetal = 1.0 - tarn * 0.6;
  } else if (m == 8) {                   // стекло: гладкое, отражает небо
    c *= 0.7 + 0.15 * n1; ocRough = 0.06; ocMetal = 0.25;
  } else if (m == 10) {                  // огонь/неон: светится у работающей машины
    float fl = 0.72 + 0.28 * ocN(vec2(uTime * 7.0, vLoc.y * 3.0 + vLoc.x));
    ocEmis = c * (vState > 0.5 ? 1.7 * fl : 0.12);
    ocRough = 0.5;
  } else if (m == 11) {                  // ткань, эмаль, изоляция
    c *= 0.92 + 0.1 * ocN(p * 60.0); ocRough = 0.85;
  } else if (m == 12) {                  // кожа: поры, лёгкая подкожная теплота
    c *= 0.95 + 0.07 * ocN(p * 45.0) + 0.04 * n1; ocRough = 0.52; ocEmis = c * vec3(0.05, 0.018, 0.01);
  } else if (m == 13) {                  // выделанная кожа: зерно, заломы, потёртости светлее
    float gr = ocN(p * 70.0), cr = smoothstep(0.035, 0.0, abs(ocN(p * vec2(4.0, 14.0)) - 0.5));
    c *= (0.86 + 0.2 * gr) * (1.0 - cr * 0.25); c = mix(c, c * 1.35, smoothstep(0.0, 0.03, 0.03 - e) * 0.5);
    ocRough = 0.48 + gr * 0.15; ocH = gr * 0.003 - cr * 0.004;
  } else if (m == 14) {                  // волосы: пряди вдоль роста, блик
    float st = ocN(vec2(p.x * 95.0, p.y * 3.5)) * 0.6 + ocN(vec2(p.x * 37.0 + 3.0, p.y * 1.7)) * 0.4;
    c *= 0.7 + 0.55 * st; ocRough = 0.38 + 0.2 * (1.0 - st); ocH = st * 0.004;
  } else if (m == 15) {                  // ткань: саржевое переплетение (вдали сливается), ворс, швы на рёбрах
    float lod = clamp(1.5 - length(fwidth(p)) * 220.0, 0.0, 1.0);
    float tw = sin((p.x + p.y) * 520.0) * 0.5 + 0.5;
    c *= (0.9 + 0.12 * tw * lod) * (0.93 + 0.1 * n1) * (1.0 - smoothstep(0.012, 0.0, e) * 0.25);
    ocRough = 0.9; ocH = tw * lod * 0.0015 - smoothstep(0.012, 0.0, e) * 0.003;
  } else {                               // краска: шагрень, потёртые рёбра
    float chip = smoothstep(0.6, 0.75, ocF(p * 6.0 + 2.0)) * smoothstep(0.08, 0.0, e);
    c = mix(c * (0.95 + 0.08 * n1), vec3(0.42, 0.43, 0.45), chip);
    ocRough = mix(0.5, 0.4, chip); ocMetal = mix(0.12, 0.85, chip);
  }
  // фаска ловит свет; низ грязнее (копоть, пыль от земли), подтёки
  c *= 1.0 + bev * 0.16;
  if (m < 12) {                          // копоть и подтёки — у построек, не у персонажа
    float low = 1.0 - smoothstep(0.0, 0.55, vLoc.y);
    float streak = ocN(vec2(p.x * 9.0, p.y * 0.7)) * (1.0 - smoothstep(0.0, 1.8, vLoc.y));
    c *= 1.0 - low * 0.28 - streak * 0.12;
  }
  ocH -= bev * (m < 12 ? 0.02 : 0.006);
  // мокро после дождя: темнее и глаже
  c *= 1.0 - uWet * 0.22; ocRough = mix(ocRough, ocRough * 0.35, uWet);
#ifndef OC_NOCOVER
  if (uCover > 0.001 && m != 12 && m != 14 && m != 10) {
    float cov = uCover * smoothstep(0.6, 0.9, vUpY + (ocN(vLoc.xz * 7.0) - 0.5) * 0.25);
    c = mix(c, vec3(0.88, 0.91, 0.96), cov); ocRough = mix(ocRough, 0.82, cov); ocMetal = mix(ocMetal, 0.0, cov); ocEmis *= 1.0 - cov;
  }
#endif
  diffuseColor.rgb = c;
}
`;

const FRAG_NORMAL = /* glsl */`
#if OC_Q > 1
  normal = ocPerturb(-vViewPosition, normal, vec2(dFdx(ocH), dFdy(ocH)), faceDirection);
#endif
`;

const SHARED: Partial<Record<1 | 2, THREE.MeshStandardMaterial>> = {};
let CHAR: THREE.MeshStandardMaterial | null = null;
/** Материал персонажей: как у построек, но без снежного покрова (снег не лежит на людях). */
export const sharedCharMat = () => (CHAR ??= markShared(makeBuildingMaterial(2, true)));
/** Общий материал построек (заводы, города, руины, транспорт): одна программа шейдера и одна карта отражений на всех. */
export const sharedBldMat = (q: 1 | 2) => (SHARED[q] ??= markShared(makeBuildingMaterial(q))); // N1ks Engine: переживает смену мира

/** Материал построек. q: 1 — фактуры без рельефа (средняя графика), 2 — фактуры + рельеф + доп. октава шума. */
export function makeBuildingMaterial(q: 1 | 2, noCover = false): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, metalness: 0 });
  m.defines = noCover ? { OC_Q: q, OC_NOCOVER: 1 } : { OC_Q: q };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = BLD_U.uTime; sh.uniforms.uWet = BLD_U.uWet; sh.uniforms.uCover = BLD_U.uCover;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ocRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = ocMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_NORMAL)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += ocEmis;');
  };
  m.customProgramCacheKey = () => 'oc-bld-' + q + (noCover ? '-nc' : '');
  return m;
}

/**
 * Карта окружения для отражений металла и стекла: небо сверху, светлый горизонт, земля снизу.
 * Яркость подстраивается под время суток через envMapIntensity.
 */
export function makeEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 32, 16), col: number[] = [], pos = geo.getAttribute('position');
  const top = new THREE.Color(0x9aa6b4), hor = new THREE.Color(0xcfd0cc), gnd = new THREE.Color(0x4a4238), t = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 10;
    if (y >= 0) t.copy(hor).lerp(top, Math.pow(y, 0.6)); else t.copy(hor).lerp(gnd, Math.min(1, -y * 3));
    col.push(t.r, t.g, t.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  scene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  // солнце — яркое пятно, чтобы на металле был блик
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.9, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.6, 5) }));
  sun.position.set(5, 7, 3); scene.add(sun);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(scene, 0.02).texture;
  pm.dispose(); geo.dispose();
  return tex;
}
