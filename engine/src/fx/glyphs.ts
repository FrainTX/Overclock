// N1ks Engine · символьный рендерер (WebGL2). Сцена рисуется обычным Canvas2D в маленький холст «по клетке на
// пиксель» (source), а шейдер превращает каждую клетку в символ: яркость → «плотность чернил» символа, цвет → цвет
// символа. Набор — сотни знаков (латиница, кириллица, греческий, математика, операторы, скобки, псевдографика),
// отсортированных по реальной заполненности; соседние по плотности знаки чередуются и иногда «перебираются» — картинка
// живёт, но силуэт читается. Плюс мягкое свечение (размытый source) и лёгкая хроматика по краям.

const SETS = [
  " .`'·,:;-_~\"^", "ı¡!|/\\()[]{}<>+=*≈≠≤≥÷×±∓∘∙√∫∂∑∏∆∇∞∝∈∉∩∪⊂⊃⊕⊗⊥∥∠°′″",
  "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789",
  "абвгдеёжзийклмнопрстуфхцчшщъыьэюяАБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ",
  "αβγδεζηθικλμνξοπρστυφχψωΓΔΘΛΞΠΣΦΨΩ", "#$%&@§¶©®™€£¥₽¤", "□▫◇○◎◐◑◒◓",
  "─│┌┐└┘├┤┬┴┼═║╔╗╚╝╠╣╦╩╬", "⟨⟩⟦⟧⌈⌉⌊⌋⊢⊣⊤⊨⋀⋁⋂⋃λΛ→←↑↓↔⇒⇐⇔↦", "∀∃∄∅∖∗∴∵∷∼≅≡≪≫⊆⊇⊊⊋",
];
export const GLYPH_CHARS = [...new Set(SETS.join(''))];

const VS = `#version 300 es
in vec2 p; out vec2 uv; void main() { uv = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform sampler2D uSrc, uAtlas, uOrder;
uniform vec2 uGrid, uAtlasGrid; uniform float uN, uTime, uGlow, uFlicker;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec4 src(vec2 c) { return texture(uSrc, (c + 0.5) / uGrid); }
void main() {
  vec2 g = vec2(uv.x, 1.0 - uv.y) * uGrid;
  vec2 cell = floor(g), f = fract(g);
  vec4 s = src(cell);
  float lum = max(max(s.r, s.g), s.b);
  // перебор символов: у каждой клетки свой темп; уровень uFlicker — доля «живых» клеток
  float r = h(cell);
  float slot = floor(uTime * (0.6 + r * 5.0)) * step(1.0 - uFlicker, h(cell + 7.7));
  float r2 = h(cell + slot * 13.17);
  float d = clamp(lum, 0.0, 1.0);
  float idx = clamp(floor(d * (uN - 1.0) + (r2 - 0.5) * uN * 0.08), 1.0, uN - 1.0);
  vec4 ap = texelFetch(uOrder, ivec2(int(idx), 0), 0) * 255.0;
  float ink = texture(uAtlas, (ap.xy + vec2(f.x, f.y)) / uAtlasGrid).r;
  ink *= step(0.025, d);
  vec3 col = s.rgb / max(lum, 1e-3);
  vec3 c = col * ink * (0.25 + 1.05 * d);
  // свечение: размытая картинка под символами
  // плавный ореол по пикселям (не по клеткам — без квадратов)
  vec2 suv = vec2(uv.x, 1.0 - uv.y);
  vec3 glow = vec3(0.0); float wsum = 0.0;
  for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) { float w = exp(-float(i * i + j * j) / 5.0); glow += texture(uSrc, suv + vec2(i, j) * 1.4 / uGrid).rgb * w; wsum += w; }
  c += glow / wsum * uGlow;
  o = vec4(c, 1.0);
}`;

export interface GlyphOptions { cell?: number; font?: string }

export class GlyphRenderer {
  readonly src = document.createElement('canvas');
  readonly ctx: CanvasRenderingContext2D;
  cols = 0; rows = 0; cell: number;
  glow = 0.35; flicker = 0.35;
  private gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private tSrc: WebGLTexture; private tAtlas: WebGLTexture; private tOrder: WebGLTexture;
  private n = 0; private agx = 0; private agy = 0;
  private u: Record<string, WebGLUniformLocation | null> = {};

  constructor(readonly canvas: HTMLCanvasElement, o: GlyphOptions = {}) {
    this.cell = o.cell ?? 9;
    this.ctx = this.src.getContext('2d', { willReadFrequently: false })!;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) throw new Error('WebGL2 недоступен');
    this.gl = gl;
    const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? 'shader'); return x; };
    this.prog = gl.createProgram()!;
    gl.attachShader(this.prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(this.prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(this.prog);
    gl.useProgram(this.prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const k of ['uSrc', 'uAtlas', 'uOrder', 'uGrid', 'uAtlasGrid', 'uN', 'uTime', 'uGlow', 'uFlicker']) this.u[k] = gl.getUniformLocation(this.prog, k);
    const tex = () => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    this.tSrc = tex(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.tAtlas = tex(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.tOrder = tex(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.buildAtlas(o.font ?? '"JetBrains Mono", "DejaVu Sans Mono", "Noto Sans Mono", monospace');
  }

  /** Атлас: каждый символ в своей клетке; порядок — по заполненности (плотности чернил). */
  private buildAtlas(font: string) {
    const CW = 24, CH = 32, chars = GLYPH_CHARS, cols = 32, rows = Math.ceil(chars.length / cols);
    const a = document.createElement('canvas'); a.width = cols * CW; a.height = rows * CH;
    const c = a.getContext('2d', { willReadFrequently: true })!;
    c.fillStyle = '#000'; c.fillRect(0, 0, a.width, a.height);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `500 ${CH * 0.72}px ${font}`;
    chars.forEach((ch, i) => c.fillText(ch, (i % cols + 0.5) * CW, (Math.floor(i / cols) + 0.54) * CH));
    const px = c.getImageData(0, 0, a.width, a.height).data;
    const dens = chars.map((_, i) => {
      const x0 = (i % cols) * CW, y0 = Math.floor(i / cols) * CH; let s = 0;
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) s += px[((y0 + y) * a.width + x0 + x) * 4];
      return { i, d: s / (CW * CH * 255) };
    }).filter((x) => x.d > 0 || chars[x.i] === ' ').sort((p, q) => p.d - q.d);
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.tAtlas);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a);
    const order = new Uint8Array(dens.length * 4);
    dens.forEach((x, k) => { order[k * 4] = x.i % cols; order[k * 4 + 1] = Math.floor(x.i / cols); });
    gl.bindTexture(gl.TEXTURE_2D, this.tOrder);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, dens.length, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, order);
    this.n = dens.length; this.agx = cols; this.agy = rows;
  }

  /** Подогнать под размер экрана: клетка cell css-пикселей. */
  resize(w: number, h: number, dpr = Math.min(2, devicePixelRatio || 1)) {
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.cols = Math.max(40, Math.round(w / this.cell)); this.rows = Math.max(24, Math.round(h / (this.cell * 1.32)));
    this.src.width = this.cols; this.src.height = this.rows;
  }

  /** Отрисовать: source (уже нарисованный кадр сцены) → символы на экране. */
  render(t: number) {
    const gl = this.gl, u = this.u;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tSrc);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.src);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tAtlas);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tOrder);
    gl.uniform1i(u.uSrc, 0); gl.uniform1i(u.uAtlas, 1); gl.uniform1i(u.uOrder, 2);
    gl.uniform2f(u.uGrid, this.cols, this.rows); gl.uniform2f(u.uAtlasGrid, this.agx, this.agy);
    gl.uniform1f(u.uN, this.n); gl.uniform1f(u.uTime, t); gl.uniform1f(u.uGlow, this.glow); gl.uniform1f(u.uFlicker, this.flicker);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  dispose() {
    const gl = this.gl;
    gl.deleteTexture(this.tSrc); gl.deleteTexture(this.tAtlas); gl.deleteTexture(this.tOrder); gl.deleteProgram(this.prog);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
