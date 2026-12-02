// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Интро OVERCLOCK 0.23 — одна временная шкала (с):
//   0.0  «Сделано на N1ks Engine» (знак движка)                         — 5.4
//   5.4  N1ks Studio (неоновый знак)                                    — 10.8
//  10.8  глаз из символов кода → погружение в зрачок                    — 24.8
//  24.8  планета Guloxy, орбита, спутник, «При поддержке команды Guloxy» — 35.8
//  35.8  древо репозиториев → OVERCLOCK → снег, поздравление с 2027     — 56.8
//  56.8  плавный переход в главное меню (вспышки нет: изображение растворяется, под ним уже меню)
// Музыка: «Icy Realm» (cynicmusic, CC0) — мягко, тише остального; на переходе передаёт тему меню.
// Пропуск — клик, Esc, пробел или Enter: всё гаснет за 1.6 с, меню и загрузка не нарушаются.
import { GlyphRenderer } from '@n1ks/engine';
import './intro.css';
import { audio } from '../../audio/audio';
import { engineMark, studioMark } from './logos';
import { EyeScene, EYE_LEN } from './eye';
import { GuloxyScene, GULOXY_LEN } from './guloxy';
import { TreeScene, TREE_LEN } from './tree';

const T_STUDIO = 5.4, T_EYE = 10.8, T_GUL = T_EYE + EYE_LEN, T_TREE = T_GUL + GULOXY_LEN, T_END = T_TREE + TREE_LEN;

export async function playIntro(parent: HTMLElement, onReveal: () => void): Promise<void> {
  const root = document.createElement('div'); root.className = 'ix';
  root.innerHTML = `<canvas class="ix-glyphs"></canvas><div class="ix-skip"><kbd>Esc</kbd> · пропустить</div>`;
  parent.append(root);
  const cv = root.querySelector('canvas') as HTMLCanvasElement;
  let glyph: GlyphRenderer | null = null;
  try { glyph = new GlyphRenderer(cv, { cell: innerWidth > 2200 ? 11 : 9 }); glyph.resize(innerWidth, innerHeight); } catch (e) { console.warn('[интро] символьные сцены недоступны', e); }
  const fit = () => glyph?.resize(innerWidth, innerHeight);
  addEventListener('resize', fit);

  let skip = false;
  const doSkip = () => { skip = true; };
  const key = (e: KeyboardEvent) => { if (['Escape', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); doSkip(); } };
  root.addEventListener('click', doSkip); addEventListener('keydown', key, true);

  const stage = (html: string, cls: string) => { const d = document.createElement('div'); d.className = 'ix-stage'; d.innerHTML = `<div class="${cls}">${html}</div>`; root.append(d); return d; };
  const cap = (k: string, t: string, cls = '') => { const d = document.createElement('div'); d.className = 'ix-cap ' + cls; d.innerHTML = `<div class="k">${k}</div><div class="t">${t}</div>`; root.append(d); return d; };

  const scenes = { eye: new EyeScene(), gul: new GuloxyScene(), tree: new TreeScene() };
  const done = new Set<string>();
  const once = (id: string, f: () => void) => { if (!done.has(id)) { done.add(id); f(); } };
  let engEl: HTMLElement | null = null, stEl: HTMLElement | null = null, gulCap: HTMLElement | null = null, nyCap: HTMLElement | null = null;

  audio.track('intro_icy_realm.ogg', true, 2.5, 0.55, false);
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      if (skip || t >= T_END + 1.8) { resolve(); return; }
      requestAnimationFrame(frame);
      // ── знаки ──
      once('eng', () => { engEl = stage(`<div class="ixe">${engineMark()}<div class="ixe-word"><div class="ixe-name"><b>N1KS</b><span>ENGINE</span></div><div class="ixe-rule"></div><div class="ixe-made">сделано на собственном движке</div></div></div>`, ''); audio.play('i_criser', 0.18); });
      if (t > 1.35) once('eng-lock', () => { audio.play('ui_toggle', 0.22); setTimeout(() => audio.play('ui_toggle', 0.18), 100); setTimeout(() => audio.play('ui_confirm', 0.2), 250); });
      if (t > 4.4) once('eng-out', () => engEl?.querySelector('.ixe')?.classList.add('leave'));
      if (t > T_STUDIO) once('st', () => { engEl?.remove(); stEl = stage(`<div class="ixs">${studioMark()}<div class="ixs-word"><div class="ixs-name">N1KS</div><div class="ixs-sub">studio</div></div></div>`, ''); audio.play('i_spark', 0.12); });
      if (t > T_STUDIO + 2.4) once('st-bloom', () => audio.play('i_cbright', 0.22));
      if (t > T_STUDIO + 4.3) once('st-out', () => stEl?.querySelector('.ixs')?.classList.add('leave'));
      // ── символьные сцены ──
      if (t > T_EYE - 0.2) once('glyph-on', () => { stEl?.remove(); cv.classList.add('on'); });
      if (glyph && t >= T_EYE) {
        const g = glyph;
        if (t < T_GUL) { const lt = t - T_EYE; scenes.eye.draw(g.ctx, g.cols, g.rows, lt); g.flicker = 0.3; if (lt > 10.3) once('dive', () => audio.play('whoosh', 0.22)); }
        else if (t < T_TREE) {
          const lt = t - T_GUL; scenes.gul.draw(g.ctx, g.cols, g.rows, lt); g.flicker = 0.25;
          if (lt > 6.3) once('gul-cap', () => { gulCap = cap('N1ks Studio · 2026', 'При поддержке команды <b>Guloxy</b>'); requestAnimationFrame(() => gulCap!.classList.add('in')); audio.play('i_cbright', 0.15); });
          if (lt > 9.6) once('gul-cap-out', () => gulCap?.classList.add('gone'));
        } else {
          const lt = t - T_TREE; scenes.tree.draw(g.ctx, g.cols, g.rows, Math.min(lt, TREE_LEN)); g.flicker = lt > 11 ? 0.12 : 0.35;
          if (lt > 0.1) once('gul-cap-rm', () => gulCap?.remove());
          if (lt > 8.3) once('morph', () => audio.play('i_criser', 0.16));
          if (lt > 11.2) once('word', () => audio.play('i_cimpact', 0.16));
          if (lt > 14.4) once('ny', () => { nyCap = cap('С наступающим', 'Мы поздравляем всех с наступающим <em>Новым 2027 годом!</em>', 'ny'); requestAnimationFrame(() => nyCap!.classList.add('in')); });
        }
        g.render(t);
      }
      if (t > T_END) once('reveal', () => { onReveal(); audio.track('intro_icy_realm.ogg', false, 3); root.classList.add('out'); });
    };
    requestAnimationFrame(frame);
  });
  // пропуск или конец: меню под интро, интро растворяется
  if (!done.has('reveal')) { onReveal(); audio.track('intro_icy_realm.ogg', false, 1.6); root.classList.add('out'); }
  removeEventListener('keydown', key, true); removeEventListener('resize', fit);
  await new Promise((r) => setTimeout(r, 1700));
  glyph?.dispose(); root.remove();
}
