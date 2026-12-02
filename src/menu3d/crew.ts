// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Компания у костра: герой игрока и трое друзей. У каждого своё занятие (чай, кофе с маршмеллоу, жарит маршмеллоу,
// рассказывает истории), а «режиссёр разговора» решает, кто сейчас говорит: остальные смотрят на него, кивают,
// иногда все вместе смеются. Позы — поверх сидячей позы персонажа (Character.custom).
import * as THREE from 'three';
import { Character, type Look, type Pose } from '../render/character';
import type { SmokeFx } from '../render/smoke';
import { mugGeo, roastStick } from './props';

/** Персонажи стилизованы (крупные кисти) — предметы в руках крупнее настоящих. */
const MUG_S = 1.75;

type Role = 'tea' | 'coffee' | 'roast' | 'talk';
interface ArmP { x: number; y: number; z: number; el: number; wr: number; gr: number }

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ease = (t: number) => { t = clamp01(t); return t * t * (3 - 2 * t); };
const wrapPi = (a: number) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };
/** Колокол: 0 вне [a, d], 1 на [b, c], плавные склоны. */
const bell = (t: number, a: number, b: number, c: number, d: number) => (t < a || t > d ? 0 : t < b ? ease((t - a) / (b - a)) : t > c ? 1 - ease((t - c) / (d - c)) : 1);

// Позы руки в «левой» системе: y и z положительны — к телу. Для правой руки знаки y/z отражаются.
const KNEE: ArmP = { x: -0.5, y: 0.15, z: 0.2, el: -0.85, wr: 0.25, gr: 0.45 };
const ELBOW_ON_KNEE: ArmP = { x: -0.85, y: 0.3, z: 0.28, el: -1.75, wr: 0.15, gr: 0.5 };
const MUG_LAP: ArmP = { x: -0.6, y: 0.42, z: 0.32, el: -1.45, wr: 0.15, gr: 0.95 };
const MUG_SUPPORT: ArmP = { x: -0.62, y: 0.6, z: 0.4, el: -1.4, wr: 0.0, gr: 0.4 };
const SIP: ArmP = { x: -1.2, y: 0.45, z: 0.42, el: -2.1, wr: 0.3, gr: 0.95 };
const WARM: ArmP = { x: -1.2, y: 0.05, z: 0.2, el: -0.45, wr: -0.75, gr: 0.05 };
const ROAST: ArmP = { x: -0.95, y: 0.05, z: 0.12, el: -0.35, wr: 0.3, gr: 1 };
const STICK_UP: ArmP = { x: -0.55, y: 0.2, z: 0.15, el: -1.5, wr: 0.2, gr: 1 };
const GESTURE: ArmP = { x: -0.65, y: -0.1, z: 0.12, el: -1.35, wr: -0.35, gr: 0.15 };
const EAT: ArmP = { x: -1.25, y: 0.4, z: 0.42, el: -2.15, wr: 0.3, gr: 0.9 };
const REACH_BAG: ArmP = { x: -0.15, y: -0.2, z: -0.25, el: -0.3, wr: 0.2, gr: 0.6 };

function setArm(T: Pose, side: 'L' | 'R', p: ArmP, w = 1) {
  if (w <= 0) return;
  if (side === 'L') {
    T.shLX = mix(T.shLX, p.x, w); T.shLY = mix(T.shLY, p.y, w); T.shLZ = mix(T.shLZ, p.z, w);
    T.elL = mix(T.elL, p.el, w); T.wrL = mix(T.wrL, p.wr, w); T.grL = mix(T.grL, p.gr, w);
  } else {
    T.shRX = mix(T.shRX, p.x, w); T.shRY = mix(T.shRY, -p.y, w); T.shRZ = mix(T.shRZ, -p.z, w);
    T.elR = mix(T.elR, p.el, w); T.wrR = mix(T.wrR, p.wr, w); T.grR = mix(T.grR, p.gr, w);
  }
}
const lerpArm = (a: ArmP, b: ArmP, t: number): ArmP => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), z: mix(a.z, b.z, t), el: mix(a.el, b.el, t), wr: mix(a.wr, b.wr, t), gr: mix(a.gr, b.gr, t) });

/** Слоги речи: рот открывается неровно, с паузами между фразами. */
function talkMouth(t: number, seed: number) {
  const phrase = 0.5 + 0.5 * Math.sin(t * 0.9 + seed * 3);
  const syl = Math.abs(Math.sin(t * 10.5 + seed) * Math.sin(t * 6.7 + seed * 2));
  return phrase > 0.22 ? 0.1 + syl * 0.55 : 0.05;
}

export interface Seat { pos: THREE.Vector3; role: Role; look: Look }

class Actor {
  readonly ch: Character;
  readonly yaw: number;
  t = Math.random() * 20;
  speak = 0; speakT = 0;
  laugh = 0; laughT = 0; laughDelay = 0;
  look = new THREE.Vector3(); lookW = 0.8;
  nodT = 0;
  // предмет в руке и точка хвата (маркер в кисти)
  item: THREE.Mesh | null = null; marsh: THREE.Mesh | null = null;
  grip = new THREE.Object3D();
  cycle = 0; cycleLen = 10; phase = 0;
  roast = 0; // степень прожарки 0..1
  steamAcc = 0;
  private hand: 'L' | 'R';
  constructor(readonly seat: Seat, mat: THREE.Material, readonly seed: number) {
    this.ch = new Character(mat, seat.look);
    this.ch.sit = true;
    const p = seat.pos;
    this.yaw = Math.atan2(-p.x, -p.z);
    this.ch.root.position.set(p.x, p.y - 0.47, p.z);
    this.ch.root.rotation.y = this.yaw;
    this.hand = seat.role === 'talk' ? 'L' : 'R';
    this.grip.position.set(0, -0.115, 0.095);
    this.ch.holdIn(this.hand, this.grip);
    this.ch.custom = (T, t, dt) => this.pose(T, t, dt);
    this.cycleLen = 9 + (seed % 5);
    this.cycle = (seed * 3.7) % this.cycleLen;
  }
  rebuild(look: Look) { this.ch.build(look); this.ch.holdIn(this.hand, this.grip); }

  /** Взгляд на точку мира: углы относительно корпуса. */
  private aim(target: THREE.Vector3, w: number) {
    const r = this.ch.root.position;
    const dx = target.x - r.x, dz = target.z - r.z, dy = target.y - (r.y + 1.62);
    this.ch.lookYaw = wrapPi(Math.atan2(dx, dz) - this.yaw);
    this.ch.lookPitch = Math.atan2(dy, Math.hypot(dx, dz));
    this.ch.lookW = w;
  }

  private pose(T: Pose, t: number, dt: number) {
    const role = this.seat.role, H = this.hand, O = H === 'L' ? 'R' : 'L';
    this.cycle += dt; if (this.cycle > this.cycleLen) { this.cycle -= this.cycleLen; this.phase++; }
    const c = this.cycle;
    // посадка: колени чуть врозь, корпус немного вперёд, дыхание
    T.spreadL = -0.14; T.spreadR = 0.14; T.thL = -1.45; T.thR = -1.45; T.knL = 1.5; T.knR = 1.5;
    T.spX += 0.12; T.chX += 0.05 + Math.sin(t * 1.6 + this.seed) * 0.018; T.clL += Math.sin(t * 1.6 + this.seed) * 0.006; T.clR = T.clL;
    T.headX += 0.05;
    const free = this.speak > 0.3 ? 1 : 0; // говорящий жестикулирует свободной рукой
    const gest = (side: 'L' | 'R', k: number) => {
      const s = Math.sin(t * 2.3 + this.seed) * 0.5 + Math.sin(t * 3.7 + this.seed * 2) * 0.3;
      setArm(T, side, { ...GESTURE, x: GESTURE.x + s * 0.18, y: GESTURE.y + Math.sin(t * 1.7) * 0.2, el: GESTURE.el + Math.cos(t * 2.9 + this.seed) * 0.25, wr: GESTURE.wr + s * 0.3 }, k);
    };

    if (role === 'tea') {
      // кружка двумя руками у груди → глоток → снова греет руки; иногда дует на чай
      const sip = bell(c, 4.2, 5.4, 6.6, 7.6), blow = this.phase % 3 === 1 ? bell(c, 3.0, 3.3, 3.9, 4.2) : 0;
      setArm(T, H, lerpArm(MUG_LAP, SIP, sip));
      setArm(T, O, MUG_SUPPORT, (1 - sip) * (1 - this.speak));
      setArm(T, O, KNEE, sip * (1 - this.speak));
      if (free) gest(O, this.speak);
      T.headX += sip * -0.18 + blow * 0.12; T.mouth = Math.max(T.mouth, blow * 0.35); T.brow += blow * 0.4 + sip * 0.3;
      this.sipK = sip;
    } else if (role === 'coffee') {
      const sip = bell(c, 2.0, 3.1, 4.2, 5.2);
      setArm(T, H, lerpArm(MUG_LAP, SIP, sip));
      setArm(T, O, this.speak > 0.3 ? KNEE : ELBOW_ON_KNEE);
      if (free) gest(O, this.speak);
      T.headX += sip * -0.2; T.brow += sip * 0.4;
      this.sipK = sip;
    } else if (role === 'roast') {
      // палочка над огнём (кисть поворачивает) → убрать → подуть → съесть → взять новый
      this.cycleLen = 26;
      const ext = 1 - bell(c, 15, 16.2, 23.5, 24.8);
      const blow = bell(c, 16.2, 16.6, 17.8, 18.2), eat = bell(c, 18.4, 19.0, 20.4, 21.0), bag = bell(c, 21.2, 21.8, 22.6, 23.2);
      setArm(T, H, lerpArm(STICK_UP, ROAST, ext));
      if (ext > 0.5) { T.wrR += Math.sin(t * 1.1) * 0.12; }
      setArm(T, O, KNEE, 1);
      setArm(T, O, EAT, eat); setArm(T, O, REACH_BAG, bag);
      if (free && eat + bag < 0.1) gest(O, this.speak);
      T.mouth = Math.max(T.mouth, blow * 0.32, eat * (0.15 + (Math.sin(t * 15) * 0.5 + 0.5) * 0.4));
      T.headX += blow * 0.15 + eat * 0.12 - ext * 0.02; T.brow += blow * 0.5;
      T.spX += ext * 0.06;
      this.roast = c < 15 ? c / 15 : c < 21 ? 1 : 0;
      this.marshOn = c < 19.6 || c > 22.2;
    } else {
      // рассказчик: оживлённо жестикулирует, слушая — локти на коленях, потирает руки
      const rub = bell(c, 1.5, 2.0, 4.2, 4.7) * (1 - this.speak);
      setArm(T, 'L', ELBOW_ON_KNEE, 1 - this.speak); setArm(T, 'R', ELBOW_ON_KNEE, 1 - this.speak);
      setArm(T, 'L', { ...MUG_SUPPORT, el: -1.6 + Math.sin(t * 9) * 0.12 }, rub); setArm(T, 'R', { ...MUG_SUPPORT, el: -1.6 - Math.sin(t * 9) * 0.12 }, rub);
      if (this.speak > 0) { gest('L', this.speak); gest('R', this.speak * 0.8); T.spX += -0.06 * this.speak; }
    }
    // речь: рот, брови, покачивание головы
    if (this.speak > 0.01) {
      T.mouth = Math.max(T.mouth, talkMouth(t, this.seed) * this.speak);
      T.brow += Math.sin(t * 1.9 + this.seed) * 0.35 * this.speak;
      T.headZ += Math.sin(t * 1.3 + this.seed) * 0.06 * this.speak; T.headX += Math.sin(t * 2.4) * 0.04 * this.speak;
    }
    // кивок слушателя
    if (this.nodT > 0) { this.nodT -= dt; T.headX += Math.max(0, Math.sin((1 - this.nodT / 0.9) * Math.PI * 2)) * 0.12; }
    // смех: плечи трясутся, голова назад, рот открыт
    if (this.laugh > 0.01) {
      const k = this.laugh, sh = Math.abs(Math.sin(t * 14)) * k;
      T.chX += -0.12 * k; T.headX += -0.22 * k; T.clL += sh * 0.035; T.clR += sh * 0.035; T.y += sh * 0.012;
      T.mouth = Math.max(T.mouth, (0.55 + sh * 0.4) * k); T.brow += 0.6 * k;
      T.spX += sh * 0.05;
    }
  }
  sipK = 0;
  marshOn = true;
  stickDir = new THREE.Vector3(0, 1, 0);

  update(dt: number, look: THREE.Vector3 | null) {
    this.t += dt;
    if (this.laughDelay > 0) { this.laughDelay -= dt; if (this.laughDelay <= 0) this.laughT = 1.4 + Math.random() * 1.2; }
    this.laughT -= dt;
    this.laugh += ((this.laughT > 0 ? 1 : 0) - this.laugh) * Math.min(1, dt * 6);
    this.speakT -= dt;
    this.speak += ((this.speakT > 0 ? 1 : 0) - this.speak) * Math.min(1, dt * 4);
    if (look) { this.look.lerp(look, Math.min(1, dt * 3)); this.aim(this.look, this.lookW * (1 - this.sipK * 0.8)); }
    this.ch.update(dt, 0, false, false);
  }
}

/** Компания: персонажи, предметы в руках, пар над кружками, режиссёр разговора. */
export class Crew {
  readonly group = new THREE.Group();
  readonly actors: Actor[] = [];
  private items = new THREE.Group();
  private disposables: { dispose(): void }[] = [];
  private turnT = 2; private speaker = -1;
  private marshMat = new THREE.MeshStandardMaterial({ color: 0xf2efe6, roughness: 0.7 });
  private fire = new THREE.Vector3(0, 0.55, 0);
  private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private v2 = new THREE.Vector3();
  constructor(seats: Seat[], mat: THREE.Material, itemMat: THREE.Material, private smoke: SmokeFx) {
    seats.forEach((s, i) => { const a = new Actor(s, mat, i * 7 + 3); this.actors.push(a); this.group.add(a.ch.root); });
    this.group.add(this.items);
    const mugs = { tea: mugGeo(0xe8e2d4, 0x6a3a12), coffee: mugGeo(0xb23a28, 0x3a2216, true), talk: null, roast: null } as const;
    const st = roastStick();
    this.disposables.push(st.stick, st.marsh, this.marshMat);
    for (const a of this.actors) {
      const role = a.seat.role;
      if (role === 'tea' || role === 'coffee') {
        const g = mugs[role];
        a.item = new THREE.Mesh(g, itemMat); a.item.castShadow = true; a.item.scale.setScalar(MUG_S);
        this.items.add(a.item); this.disposables.push(g);
      } else if (role === 'roast') {
        a.item = new THREE.Mesh(st.stick, itemMat); a.item.castShadow = true;
        a.marsh = new THREE.Mesh(st.marsh, this.marshMat); a.marsh.scale.setScalar(1.7);
        this.items.add(a.item, a.marsh);
      }
    }
  }
  setLook(i: number, look: Look) { this.actors[i]?.rebuild(look); }

  update(dt: number, t: number) {
    // ── режиссёр разговора ──
    this.turnT -= dt;
    if (this.turnT <= 0) {
      const prev = this.speaker;
      if (prev >= 0 && Math.random() < 0.3) {
        // шутка удалась: все смеются, с небольшим разбросом
        for (const a of this.actors) a.laughDelay = 0.1 + Math.random() * 0.5;
        this.speaker = -1; this.turnT = 3 + Math.random() * 1.5;
      } else {
        const w = [0.8, 1, 0.6, 1.6];
        let pick = prev, guard = 0;
        while (pick === prev && guard++ < 10) { let s = Math.random() * w.reduce((a, b) => a + b, 0); pick = 0; while (s > w[pick]) { s -= w[pick]; pick++; } pick = Math.min(pick, this.actors.length - 1); }
        this.speaker = pick;
        const dur = 3 + Math.random() * 4;
        this.actors[pick].speakT = dur; this.turnT = dur + 0.4 + Math.random() * 1.2;
        for (const a of this.actors) if (a !== this.actors[pick] && Math.random() < 0.5) a.nodT = 0.9 + Math.random() * 0.4;
      }
    }
    const sp = this.speaker >= 0 ? this.actors[this.speaker] : null;
    for (const a of this.actors) {
      let target: THREE.Vector3;
      if (a === sp) {
        // говорящий обводит взглядом слушателей
        const k = Math.floor((t + a.seed) / 2.2) % this.actors.length;
        const o = this.actors[k === this.actors.indexOf(a) ? (k + 1) % this.actors.length : k];
        target = this.v.copy(o.ch.root.position).setY(1.15);
      } else if (sp && (a.seed + Math.floor(t / 4)) % 4 !== 0) target = this.v.copy(sp.ch.root.position).setY(1.15);
      else if (a.seat.role === 'roast') target = this.v.copy(this.fire).setY(0.7);
      else target = this.v.copy(this.fire);
      a.update(dt, target.clone());
    }
    this.group.updateMatrixWorld(true);
    // ── предметы в руках: держим точку хвата, ориентацию задаём в мире ──
    for (const a of this.actors) {
      if (!a.item) continue;
      const g = a.grip.getWorldPosition(this.v);
      if (a.seat.role === 'roast') {
        // палочка: от кисти к краю пламени (вытянута) или вверх (убрана)
        const aim = this.v2.set(a.ch.root.position.x, 0, a.ch.root.position.z).normalize().multiplyScalar(0.22).setY(0.78);
        const dir = aim.sub(g).normalize();
        const up = new THREE.Vector3(Math.sin(a.yaw) * 0.25, 1, Math.cos(a.yaw) * 0.25).normalize();
        const ext = a.cycle < 15 || a.cycle > 24.8 ? 1 : 0;
        const d = ext ? dir : up.lerp(dir, 0.15).normalize();
        this.smoothDir(a, d, dt);
        a.item.position.copy(g);
        const tip = this.v2.copy(a.stickDir).multiplyScalar(0.95).add(g);
        a.marsh!.position.copy(tip); a.marsh!.quaternion.copy(a.item.quaternion);
        a.marsh!.visible = a.marshOn;
        const rk = a.roast;
        this.marshMat.color.setRGB(mix(0.95, 0.62, rk * rk), mix(0.93, 0.4, rk), mix(0.88, 0.16, rk));
        this.marshMat.emissive.setRGB(rk > 0.4 ? 0.35 * (rk - 0.4) : 0, rk > 0.4 ? 0.08 * (rk - 0.4) : 0, 0);
      } else {
        // кружка: стоит ровно, при глотке наклоняется к лицу
        const tilt = -a.sipK * 0.9;
        this.q.setFromEuler(new THREE.Euler(tilt, a.yaw + (a.seat.role === 'tea' ? 1.9 : -1.4), 0, 'YXZ'));
        a.item.quaternion.copy(this.q);
        a.item.position.copy(g).sub(this.v2.set(0, 0.045 * MUG_S, 0).applyQuaternion(this.q));
        // пар над кружкой
        a.steamAcc += dt * 2.2;
        if (a.steamAcc > 1 && a.sipK < 0.3) { a.steamAcc = 0; const top = this.v2.set(0, 0.11 * MUG_S, 0).applyQuaternion(this.q).add(a.item.position); this.smoke.puff('steam', top.x, top.y, top.z, 0.22); }
      }
    }
  }
  private smoothDir(a: Actor, d: THREE.Vector3, k: number) {
    a.stickDir.lerp(d, Math.min(1, k * 8)).normalize();
    this.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.stickDir);
    a.item!.quaternion.copy(this.q);
  }
  dispose() { for (const a of this.actors) a.ch.dispose(); for (const d of this.disposables) d.dispose(); }
}

