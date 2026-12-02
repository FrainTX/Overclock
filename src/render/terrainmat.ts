// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Шейдер земли поверх атласа тайлов: скальные обрывы с пластами породы на крутых склонах (в любом мире —
// склон берётся из нормали), снежные шапки на вершинах, крупные пятна цвета против «плитки», влажность у воды
// и рельеф камня (bump) на высокой детализации. Сохранения и высоты не меняются — только вид.
import type * as THREE from 'three';

export const TERRAIN_U = {
  /** Высота снеговой линии, м. */
  uSnow: { value: 54 },
  /** Мокро после дождя 0..1 (общий с постройками). */
  uWet: { value: 0 },
  /** Снежный покров 0..1 (настройка «Время суток и погода»): снег ложится пятнами, потом сплошь. */
  uCover: { value: 0 },
};

const VERT_PARS = /* glsl */`
attribute vec4 gw0;
attribute vec4 gw1;
attribute vec4 oreC;
varying vec4 vOre;
varying vec3 vWPos;
varying vec3 vWN;
varying vec4 vG0;
varying vec4 vG1;
`;
const VERT_MAIN = /* glsl */`
vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWN = normalize(mat3(modelMatrix) * objectNormal);
vG0 = gw0; vG1 = gw1; vOre = oreC;
`;
const FRAG_PARS = /* glsl */`
varying vec3 vWPos;
varying vec3 vWN;
varying vec4 vG0;
varying vec4 vG1;
varying vec4 vOre;
uniform float uSnow;
uniform float uWet;
uniform float uCover;
float tH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float tN(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(tH(i), tH(i + vec2(1, 0)), u.x), mix(tH(i + vec2(0, 1)), tH(i + vec2(1, 1)), u.x), u.y); }
float tF(vec2 p) { float v = tN(p) * 0.5; p = p * 2.03 + 1.7; v += tN(p) * 0.25; p = p * 2.01 + 3.1; v += tN(p) * 0.125; return v / 0.875; }
vec3 tPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection) {
  vec3 vSigmaX = normalize(dFdx(surf_pos.xyz)), vSigmaY = normalize(dFdy(surf_pos.xyz)), vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX);
  float fDet = dot(vSigmaX, R1) * faceDirection;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
  return normalize(abs(fDet) * surf_norm - vGrad);
}
/** Ячеистый шум: x — расстояние до ближайшей точки, y — до второй (края камешков/трещин), z — id ячейки. */
vec3 tVor(vec2 p) {
  vec2 i = floor(p), f = fract(p); float d1 = 8.0, d2 = 8.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y)), o = vec2(tH(i + g), tH(i + g + 17.3));
    float d = length(g + o - f);
    if (d < d1) { d2 = d1; d1 = d; id = tH(i + g + 3.1); } else if (d < d2) d2 = d;
  }
  return vec3(d1, d2, id);
}
/** Реалистичная земля по материалу (линейный цвет) и её «высота» для рельефа. */
vec3 tGround(vec2 p, out float bh) {
  float w0 = vG0.x, w1 = vG0.y, w2 = vG0.z, w3 = vG0.w, w4 = vG1.x, w5 = vG1.y, w6 = vG1.z, w7 = vG1.w;
  // неровные границы: шум сдвигает веса
  float jn = tN(p * 0.9) - 0.5;
  w0 *= 1.0 + jn; w1 *= 1.0 - jn; w3 *= 1.0 + jn * 1.4; w5 *= 1.0 - jn;
  float sum = w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + 1e-4;
  float big = tF(p * 0.22), mid = tN(p * 2.7), fine = tN(p * 11.0), px = tH(floor(p * 36.0));
  vec3 c = vec3(0.0); bh = 0.0;
  if (w0 + w1 + w2 > 0.001) {
    // трава: пучки, проплешины, сухие пятна; в лесу — темнее, с опавшей листвой
    vec3 g = mix(vec3(0.060, 0.120, 0.026), vec3(0.120, 0.190, 0.040), big);
    g *= 0.72 + 0.42 * mid * (0.7 + 0.3 * fine) + 0.12 * px;
    g = mix(g, vec3(0.16, 0.15, 0.06), smoothstep(0.6, 0.9, tF(p * 0.06 + 7.0)) * 0.55);
    float soil = smoothstep(0.8, 0.98, mid * 0.6 + fine * 0.5);
    g = mix(g, vec3(0.085, 0.060, 0.035), soil * 0.28);
    vec3 f = mix(vec3(0.030, 0.065, 0.018), vec3(0.06, 0.10, 0.03), big) * (0.75 + 0.4 * mid);
    f = mix(f, vec3(0.11, 0.06, 0.025) * (0.7 + 0.6 * fine), smoothstep(0.5, 0.75, tN(p * 1.6 + 4.0)) * 0.7); // листва, хвоя
    vec3 d = mix(vec3(0.26, 0.21, 0.08), vec3(0.17, 0.16, 0.06), mid) * (0.8 + 0.3 * fine);
    c += g * w0 + f * w1 + d * w2;
    bh += (w0 + w1 + w2) * (fine * 0.012 + mid * 0.01 - soil * 0.01);
  }
  if (w3 + w4 > 0.001) {
    // песок: зерно, мелкая рябь; пустыня — барханная рябь крупнее и теплее
    float rip = sin(dot(p, vec2(0.8, 0.6)) * 9.0 + tN(p * 0.7) * 6.0) * 0.5 + 0.5;
    vec3 sa = vec3(0.56, 0.46, 0.27) * (0.86 + 0.16 * big + 0.1 * px);
    vec3 de = mix(vec3(0.62, 0.40, 0.18), vec3(0.70, 0.50, 0.26), big) * (0.88 + 0.12 * rip + 0.06 * px);
    c += sa * w3 + de * w4;
    bh += w3 * px * 0.004 + w4 * rip * 0.02;
  }
  if (w5 > 0.001) {
    // почва: комья, камешки
    vec3 v = tVor(p * 5.0);
    vec3 so = mix(vec3(0.13, 0.08, 0.045), vec3(0.20, 0.13, 0.07), big) * (0.8 + 0.3 * mid);
    float peb = smoothstep(0.22, 0.12, v.x) * step(0.7, v.z);
    so = mix(so, vec3(0.24, 0.22, 0.2) * (0.8 + 0.4 * v.z), peb);
    c += so * w5; bh += w5 * (peb * 0.02 + mid * 0.01);
  }
  if (w6 > 0.001) {
    // галька и щебень: камни и мелкая галька на каменистой почве
    vec3 v1 = tVor(p * 1.6), v2 = tVor(p * 5.5 + 3.0);
    float lod = clamp(1.6 - length(fwidth(p)) * 2.2, 0.0, 1.0);            // вдали галька сливается в общий тон
    float p1 = smoothstep(0.5, 0.34, v1.x) * step(0.3, v1.z) * lod * 0.8, p2 = smoothstep(0.44, 0.3, v2.x) * clamp(1.6 - length(fwidth(p)) * 6.0, 0.0, 1.0);
    vec3 grd = mix(vec3(0.11, 0.10, 0.09), vec3(0.17, 0.16, 0.14), big) * (0.85 + 0.25 * fine);
    vec3 st = mix(grd, mix(vec3(0.17, 0.165, 0.16), vec3(0.32, 0.31, 0.29), v2.z) * (1.2 - v2.x * 1.5), p2);
    st = mix(st, mix(vec3(0.2, 0.19, 0.18), vec3(0.36, 0.35, 0.33), v1.z) * (0.85 + 0.25 * mid) * (1.25 - v1.x * 1.3), p1);
    c += st * w6; bh += w6 * (p1 * 0.05 + p2 * 0.02);
  }
  if (w7 > 0.001) {
    // солончак: белая корка с многоугольными трещинами
    vec3 v = tVor(p * 0.9);
    float crack = smoothstep(0.06, 0.0, v.y - v.x);
    vec3 sl = vec3(0.78, 0.76, 0.72) * (0.92 + 0.08 * fine) * (1.0 - crack * 0.4);
    c += sl * w7; bh += w7 * -crack * 0.02;
  }
  bh /= sum;
  return c / sum;
}
`;
const FRAG_COLOR = /* glsl */`
float tBump = 0.0; vec3 tGlow = vec3(0.0);
#if TQ > 0
{
  vec3 n = normalize(vWN);
  float slope = 1.0 - n.y;                                   // 0 — ровно, 1 — отвес
  vec2 xz = vWPos.xz;
  // реалистичная земля вместо пиксельной плитки (руды — из атласа, их должно быть видно)
  float gsum = dot(vG0, vec4(1.0)) + dot(vG1, vec4(1.0));
  if (gsum > 0.01) {
    float gb;
    vec3 gc = tGround(xz, gb);
  #ifdef USE_COLOR
    gc *= vColor.rgb;
  #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, gc, clamp(gsum, 0.0, 1.0));
    tBump += gb * clamp(gsum, 0.0, 1.0);
  }
  // залежи руды: тёмный щебень, среди него самородки цвета руды; нефть — блестящая чёрная лужа; уран светится
  float oreW = clamp(1.0 - gsum, 0.0, 1.0);
  if (oreW > 0.01 && vOre.a + dot(vOre.rgb, vec3(1.0)) > 0.0) {
    vec3 oc = pow(max(vOre.rgb, vec3(0.0)), vec3(2.2));
    vec3 v1 = tVor(xz * 1.9), v2 = tVor(xz * 6.5 + 7.0);
    vec3 soil = mix(vec3(0.045, 0.04, 0.035), vec3(0.095, 0.085, 0.075), tN(xz * 1.7)) * (0.8 + 0.4 * tN(xz * 9.0));
    float olod = clamp(1.6 - length(fwidth(xz)) * 2.2, 0.0, 1.0), olod2 = clamp(1.6 - length(fwidth(xz)) * 6.0, 0.0, 1.0);
    float p1 = smoothstep(0.5, 0.36, v1.x) * step(0.35, v1.z) * olod;         // крупные камни (не везде)
    float p2 = smoothstep(0.44, 0.3, v2.x) * olod2;                             // мелкая галька
    soil = mix(soil, mix(soil, pow(max(vOre.rgb, vec3(0.0)), vec3(2.2)) * 0.6, 0.35), 1.0 - olod2); // вдали залежь — цветом руды
    float r1 = step(0.8, v1.z), r2 = step(0.62, v2.z);                          // какие из них — руда
    vec3 stone = mix(vec3(0.11, 0.105, 0.1), vec3(0.21, 0.2, 0.19), v1.z) * (0.75 + 0.35 * tN(xz * 14.0));
    vec3 peb = oc * (0.65 + 0.6 * tN(xz * 25.0));
    if (vOre.a > 0.15 && vOre.a < 0.35) peb = mix(peb, vec3(0.06, 0.26, 0.18), step(0.85, tH(floor(xz * 6.5 + 7.0))));  // медь: малахит
    float d1 = 1.25 - v1.x * 1.3, d2 = 1.2 - v2.x * 1.5;                       // объём: центр камня светлее, край в тени
    vec3 og = mix(soil, mix(stone, peb, r1) * d1, p1);
    og = mix(og, mix(vec3(0.12, 0.11, 0.1) * (0.8 + 0.3 * v2.z), peb, r2) * d2, p2 * (1.0 - p1));
    float isOre = max(p1 * r1, p2 * r2 * (1.0 - p1));
    float edge = p1 + p2 * 0.6;
    if (vOre.a > 0.4 && vOre.a < 0.6) {                                                                // нефть
      float pud = smoothstep(0.35, 0.6, tF(xz * 0.5));
      og = mix(og * 0.5, vec3(0.008, 0.007, 0.01) + vec3(0.05, 0.04, 0.07) * pow(tN(xz * 6.0 + uSnow * 0.0), 3.0), pud);
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, og, oreW);
    tBump += oreW * (p1 * 0.05 + p2 * 0.025);
    tGlow = vOre.a > 0.9 ? oc * isOre * oreW * (0.35 + 0.25 * tN(xz * 3.0 + vec2(vWPos.y))) : vec3(0.0);
  }
  float macro = tF(xz * 0.018);
  // крупные пятна: оттенок и яркость гуляют на десятках метров — плитка не читается
  diffuseColor.rgb *= 0.86 + 0.24 * macro;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 1.0, 0.9), smoothstep(0.5, 0.8, tF(xz * 0.007 + 9.0)) * 0.9);
  diffuseColor.rgb *= 0.9 + 0.12 * tN(xz * 0.25);                // мелкая пятнистость (кочки, проплешины)
  // скала: на крутизне. Пласты породы — слои своего тона с тёмными швами; внутри слоя — вертикальные трещины и зерно
  float along = dot(xz, normalize(vec2(-n.z, n.x) + 1e-4));
  vec2 rp = vec2(along, vWPos.y);
  float strata = vWPos.y * 0.24 + tN(rp * vec2(0.012, 0.03)) * 1.1;
  float li = floor(strata), lf = fract(strata);
  float tone = 0.8 + 0.28 * tH(vec2(li, 7.0));
  float seam = smoothstep(0.0, 0.05, lf) * smoothstep(1.0, 0.95, lf);
  float joint = smoothstep(0.045, 0.0, abs(tN(vec2(along * 0.55, li * 1.7)) - 0.5));
  float grain = tF(rp * vec2(2.4, 4.4));
  vec3 base = mix(vec3(0.36, 0.33, 0.30), vec3(0.29, 0.30, 0.31), tN(xz * 0.03 + li * 0.1));
  vec3 rock = mix(base, diffuseColor.rgb * 0.85, 0.22);        // в пустыне скала теплее, в лесу — зеленоватее
  rock *= tone * (0.78 + 0.34 * grain) * (0.75 + 0.25 * seam) * (1.0 - joint * 0.35);
  float rockK = smoothstep(0.3, 0.48, slope + (grain - 0.5) * 0.2) * step(0.6, vWPos.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, rock, rockK);
  tBump += rockK * (seam * 0.06 + grain * 0.035 - joint * 0.05);
  // снежные шапки: выше снеговой линии и где снег держится (не на отвесе)
  float sline = uSnow + (tF(xz * 0.04) - 0.5) * 10.0;
  float snow = smoothstep(sline - 2.0, sline + 2.0, vWPos.y) * smoothstep(0.62, 0.34, slope);
  if (uCover > 0.001) {
    float patchN = tF(xz * 0.35) * 0.7 + tN(xz * 2.3) * 0.3;
    float cov = smoothstep(1.0 - uCover * 1.35, 1.12 - uCover * 1.35, patchN) * smoothstep(0.7, 0.4, slope) * smoothstep(0.05, 0.6, vWPos.y);
    snow = max(snow, cov);
  }
  vec3 snowC = vec3(0.74, 0.77, 0.82) * (0.92 + 0.1 * tN(xz * 2.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, snowC, snow);
  tBump += snow * tN(xz * 1.5) * 0.03;
  // берег темнее (мокрый песок/земля); после дождя — всё темнее
  float shore = 1.0 - smoothstep(0.05, 0.9, vWPos.y);
  diffuseColor.rgb *= 1.0 - shore * 0.25 * (1.0 - snow);
  diffuseColor.rgb *= 1.0 - uWet * 0.18 * (1.0 - snow);
}
#endif
`;
const FRAG_NORMAL = /* glsl */`
#if TQ > 1
  normal = tPerturb(-vViewPosition, normal, vec2(dFdx(tBump), dFdy(tBump)), faceDirection);
#endif
`;

/** Подключить шейдер к материалу земли. detail() — текущая детализация 0..2. */
export function terrainShader(m: THREE.MeshLambertMaterial, detail: () => number) {
  m.onBeforeCompile = (sh) => {
    sh.defines = { ...(sh.defines ?? {}), TQ: detail() };
    sh.uniforms.uSnow = TERRAIN_U.uSnow; sh.uniforms.uWet = TERRAIN_U.uWet; sh.uniforms.uCover = TERRAIN_U.uCover;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOR)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_NORMAL)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += tGlow;');
  };
  m.customProgramCacheKey = () => 'oc-terrain-' + detail();
}

/** Ветер для деревьев, кустов и травы: крона и верх стебля качаются (сильнее в грозу). */
export const WIND_U = { uTime: { value: 0 }, uWind: { value: 0.4 }, uCover: TERRAIN_U.uCover };
export function windShader(m: THREE.MeshLambertMaterial, wind = true) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = WIND_U.uTime; sh.uniforms.uWind = WIND_U.uWind; sh.uniforms.uCover = WIND_U.uCover;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uWind; varying vec3 vNp; varying float vUpY;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vNp = transformed;
{ vec3 n0 = objectNormal;
#ifdef USE_INSTANCING
  n0 = mat3(instanceMatrix) * n0;
#endif
  vUpY = normalize(mat3(modelMatrix) * n0).y; }
#ifdef USE_INSTANCING
vNp += instanceMatrix[3].xyz * 1.7;
${wind ? `{
  vec3 wp = instanceMatrix[3].xyz;
  float y = max(0.0, transformed.y), k = y * 0.03 + y * y * 0.005;  // низ ствола не двигается
  float ph = wp.x * 0.21 + wp.z * 0.17;
  float sw = sin(uTime * 1.3 + ph) * 0.7 + sin(uTime * 3.1 + ph * 2.3) * 0.3;
  transformed.x += sw * k * uWind * 3.0;
  transformed.z += cos(uTime * 1.1 + ph * 1.4) * k * uWind * 1.6;
  transformed += normal * sin(uTime * 4.0 + dot(transformed, vec3(3.1, 2.3, 4.7)) + ph) * 0.02 * uWind * step(1.5, y); // листва шевелится
}` : ''}
#endif`);
    // листва — пятнами (просветы, тени листьев), камень — зерно и тёмные трещины
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vNp; varying float vUpY; uniform float uCover;
float nh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(nh(i), nh(i + vec3(1, 0, 0)), f.x), mix(nh(i + vec3(0, 1, 0)), nh(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(nh(i + vec3(0, 0, 1)), nh(i + vec3(1, 0, 1)), f.x), mix(nh(i + vec3(0, 1, 1)), nh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${wind
    ? 'diffuseColor.rgb *= 0.72 + 0.42 * nn(vNp * 3.2) * (0.7 + 0.3 * nn(vNp * 9.0)) + 0.08 * smoothstep(0.6, 0.9, vNp.y * 0.0 + nn(vNp * 1.3));'
    : '{ float gr = nn(vNp * 6.0) * 0.6 + nn(vNp * 17.0) * 0.4; float cr = smoothstep(0.04, 0.0, abs(nn(vNp * 2.2) - 0.5)); diffuseColor.rgb *= (0.8 + 0.32 * gr) * (1.0 - cr * 0.45); }'}
if (uCover > 0.001) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.9, 0.96), uCover * smoothstep(${wind ? '0.3, 0.75' : '0.45, 0.85'}, vUpY + (nn(vNp * 4.0) - 0.5) * 0.3));`);
  };
  m.customProgramCacheKey = () => 'oc-nature-' + (wind ? 'leaf' : 'rock');
}
