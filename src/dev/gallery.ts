// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Только для разработки (не импортируется игрой): контактный лист моделей для визуальной проверки.
import * as THREE from 'three';
import { BUILDINGS, beltFrame } from '../data/buildings';
import { makeDetailTex } from '../render/textures';

export function gallery(ids: string[] | null, cell = 256, cols = 6, view: [number, number, number] = [1.55, 1.25, 1.9]): string {
  const defs = (ids ?? Object.keys(BUILDINGS)).map((id) => BUILDINGS[id]).filter(Boolean);
  const rows = Math.ceil(defs.length / cols);
  const cv = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  r.setSize(cell * cols, cell * rows, false); r.outputColorSpace = THREE.SRGBColorSpace; r.setScissorTest(true); r.autoClear = false;
  r.setClearColor(0x6f8f5a); r.setScissor(0, 0, cell * cols, cell * rows); r.clear();
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 1.3));
  const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 6, 4); scene.add(d);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200);
  let tex: THREE.Texture | null = null;
  try { tex = makeDetailTex(); } catch { /* без текстуры */ }
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: tex });
  defs.forEach((def, i) => {
    const parts: THREE.BufferGeometry[] = [def.kind === 'belt' ? beltFrame('S') : def.model()];
    if (def.spin) { const g = def.spin.geo(); g.translate(...def.spin.at); parts.push(g); }
    const grp = new THREE.Group();
    for (const g of parts) grp.add(new THREE.Mesh(g, mat));
    scene.add(grp);
    const box = new THREE.Box3().setFromObject(grp), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const rad = Math.max(size.x, size.y, size.z) * 0.95 + 0.2;
    cam.position.set(c.x + rad * view[0], c.y + rad * view[1], c.z + rad * view[2]); cam.lookAt(c);
    const x = (i % cols) * cell, y = (rows - 1 - Math.floor(i / cols)) * cell;
    r.setViewport(x, y, cell, cell); r.setScissor(x, y, cell, cell); r.clearDepth();
    r.render(scene, cam);
    scene.remove(grp);
  });
  const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height;
  const g2 = out.getContext('2d')!; g2.drawImage(cv, 0, 0);
  g2.font = '13px sans-serif'; g2.fillStyle = '#fff'; g2.strokeStyle = '#000'; g2.lineWidth = 3;
  defs.forEach((def, i) => { const x = (i % cols) * cell + 6, y = Math.floor(i / cols) * cell + 16; g2.strokeText(def.id, x, y); g2.fillText(def.id, x, y); });
  return out.toDataURL('image/png');
}

import { Character, DEFAULT_LOOK, type Look } from '../render/character';
type Sim = { n: string; look?: Partial<Look>; tool?: string; steps: [dur: number, speed: number, air: boolean, swim: boolean, vy: number, ev?: 'hit' | 'eat' | 'act' | 'hurt'][]; yaw?: number };
/** Контактный лист персонажа: позы анимаций и варианты внешности. arg: 'poses' | 'looks'. */
export function charSheet(_ids: string[] | null, cell = 256, cols = 6, arg: string = 'poses'): string {
  const W = (speed: number, d: number): Sim['steps'][0] => [d, speed, false, false, 0];
  const poses: Sim[] = [
    { n: 'idle', steps: [W(0, 1.2)] }, { n: 'idle side', steps: [W(0, 2.9)], yaw: 1.2 },
    { n: 'walk a', steps: [W(5, 0.50)], yaw: 1.3 }, { n: 'walk b', steps: [W(5, 0.62)], yaw: 1.3 }, { n: 'walk c', steps: [W(5, 0.74)], yaw: 1.3 }, { n: 'walk front', steps: [W(5, 0.62)], yaw: 0.3 },
    { n: 'run a', steps: [W(8.2, 0.50)], yaw: 1.3 }, { n: 'run b', steps: [W(8.2, 0.58)], yaw: 1.3 }, { n: 'run c', steps: [W(8.2, 0.66)], yaw: 1.3 }, { n: 'run d', steps: [W(8.2, 0.74)], yaw: 1.3 }, { n: 'run front', steps: [W(8.2, 0.6)], yaw: 0.4 }, { n: 'run back', steps: [W(8.2, 0.6)], yaw: 2.6 },
    { n: 'jump up', steps: [W(5, 0.4), [0.18, 5, true, false, 6]], yaw: 1.1 }, { n: 'fall', steps: [W(5, 0.4), [0.5, 5, true, false, -8]], yaw: 1.1 },
    { n: 'land', steps: [W(0, 0.3), [0.4, 0, true, false, -10], [0.09, 0, false, false, 0]], yaw: 1.1 }, { n: 'swim', steps: [[0.9, 2.5, false, true, 0]], yaw: 1.2 }, { n: 'swim idle', steps: [[0.9, 0, false, true, 0]], yaw: 0.6 },
    { n: 'axe windup', tool: 'axe', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'hit'], W(0, 0.09)], yaw: 1.0 }, { n: 'axe hit', tool: 'axe', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'hit'], W(0, 0.19)], yaw: 1.0 }, { n: 'axe hit side', tool: 'axe', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'hit'], W(0, 0.19)], yaw: 1.57 },
    { n: 'pick windup', tool: 'pick', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'hit'], W(0, 0.09)], yaw: 1.2 }, { n: 'pick hit', tool: 'pick', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'hit'], W(0, 0.19)], yaw: 1.2 },
    { n: 'wrench', tool: 'wrench', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'hit'], W(0, 0.17)], yaw: 0.9 }, { n: 'hand hit', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'hit'], W(0, 0.18)], yaw: 0.9 },
    { n: 'hurt', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'hurt'], W(0, 0.12)], yaw: 0.7 }, { n: 'gun aim', tool: 'gun', steps: [W(0, 0.8)], yaw: 0.9 },
    { n: 'eat', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'eat'], W(0, 0.4)], yaw: 0.5 }, { n: 'act', steps: [W(0, 0.3), [0.001, 0, false, false, 0, 'act'], W(0, 0.16)], yaw: 0.9 },
    { n: 'back', steps: [W(0, 1)], yaw: 2.7 }, { n: 'tool idle', tool: 'pick', steps: [W(0, 1)], yaw: 0.7 }, { n: 'face', steps: [W(0, 1.4)], yaw: 0.25 },
  ];
  const L = (n: string, look: Partial<Look>, yaw = 0.55): Sim => ({ n, look, steps: [W(0, 0.6)], yaw });
  const looks: Sim[] = [
    L('default', {}), L('default back', {}, 2.6),
    L('tophat+monocle+beard', { hat: 'tophat', face: 'monocle', beard: 'beard', back: 'cape', scarf: true }), L('cape back', { hat: 'tophat', back: 'cape' }, 2.5),
    L('bowler+glasses+mustache', { hat: 'bowler', face: 'glasses', beard: 'mustache', back: 'toolroll', watch: true, toolbelt: false }),
    L('cap+goatee+tank', { hat: 'cap', face: 'none', beard: 'goatee', back: 'tank', pads: true }), L('tank back', { hat: 'cap', back: 'tank', pads: true }, 2.6),
    L('aviator+goggles+jetpack', { hat: 'aviator', face: 'goggles', back: 'jetpack', scarf: true, bandolier: true }), L('jetpack back', { hat: 'aviator', back: 'jetpack', scarf: true }, 2.5),
    L('welder+apron', { hat: 'welder', face: 'none', back: 'none', apron: true, pads: true }),
    L('bandana+eyepatch+sideburns', { hat: 'bandana', face: 'eyepatch', beard: 'sideburns', back: 'none', bandolier: true }),
    L('strawhat+ponytail', { hat: 'strawhat', face: 'none', hairStyle: 'ponytail', back: 'toolroll', suit: 0x6a8a4a }), L('ponytail back', { hat: 'none', face: 'none', hairStyle: 'ponytail', back: 'none' }, 2.4),
    L('long hair', { hat: 'none', face: 'glasses', hairStyle: 'long', back: 'none', hair: 0xb84a2a }), L('bun', { hat: 'none', face: 'none', hairStyle: 'bun', back: 'backpack', hair: 0xd9b26a }, 1.4),
    L('mohawk+respirator', { hat: 'none', face: 'respirator', hairStyle: 'mohawk', back: 'tank', hair: 0xb84a2a, pads: true }), L('bald+beard', { hat: 'none', face: 'monocle', hairStyle: 'bald', beard: 'beard', back: 'none' }),
    L('old flags', { hat: undefined, face: undefined, back: undefined, helmet: true, goggles: false, backpack: true }),
  ];
  const outfits: Sim[] = [
    L('work', { outfit: 'work' }), L('coat', { outfit: 'coat', hat: 'tophat', face: 'monocle', back: 'none' }), L('coat back', { outfit: 'coat', hat: 'tophat', back: 'none' }, 2.6),
    L('labcoat', { outfit: 'labcoat', hat: 'none', face: 'glasses', back: 'none' }), L('hazmat', { outfit: 'hazmat', hat: 'none', face: 'respirator', back: 'tank' }), L('exo', { outfit: 'exo', hat: 'helmet', face: 'goggles', back: 'jetpack' }),
  ];
  const sims = arg === 'looks' ? looks : arg === 'outfits' ? outfits : poses;
  const rows = Math.ceil(sims.length / cols);
  const cv = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  r.setSize(cell * cols, cell * rows, false); r.outputColorSpace = THREE.SRGBColorSpace; r.setScissorTest(true); r.autoClear = false;
  r.setClearColor(0x6f8f5a); r.setScissor(0, 0, cell * cols, cell * rows); r.clear();
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x665544, 1.3));
  const d = new THREE.DirectionalLight(0xffffff, 2.2); d.position.set(3, 6, 4); scene.add(d);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x5a7a4a })); scene.add(ground);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 200); cam.position.set(0, 1.5, 5.6); cam.lookAt(0, 1.0, 0);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: makeDetailTex() });
  sims.forEach((sim, i) => {
    const ch = new Character(mat, { ...DEFAULT_LOOK, ...(sim.look ?? {}) } as Look);
    ch.setTool(sim.tool ?? null);
    for (const [dur, sp, air, swim, vy, ev] of sim.steps) {
      if (ev) ch[ev]();
      for (let t = 0; t < dur; t += 1 / 120) ch.update(1 / 120, sp, air, swim, vy);
    }
    ch.root.rotation.y = sim.yaw ?? 0.5;
    scene.add(ch.root);
    const x = (i % cols) * cell, y = (rows - 1 - Math.floor(i / cols)) * cell;
    r.setViewport(x, y, cell, cell); r.setScissor(x, y, cell, cell); r.clearDepth();
    r.render(scene, cam);
    scene.remove(ch.root); ch.dispose();
  });
  const out = document.createElement('canvas'); out.width = cv.width; out.height = cv.height;
  const g2 = out.getContext('2d')!; g2.drawImage(cv, 0, 0);
  g2.font = '13px sans-serif'; g2.fillStyle = '#fff'; g2.strokeStyle = '#000'; g2.lineWidth = 3;
  sims.forEach((sim, i) => { const x = (i % cols) * cell + 6, y = Math.floor(i / cols) * cell + 16; g2.strokeText(sim.n, x, y); g2.fillText(sim.n, x, y); });
  return out.toDataURL('image/png');
}
