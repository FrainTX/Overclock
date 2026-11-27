// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Этап 5: транспорт. Личные машины (паромобиль, джип), поезда по рельсам, грузовики между автобазами,
// дроны между дронопортами, пневмопочта. Перевозчики — сущности (не постройки); сохраняются отдельно.
import * as THREE from 'three';
import { GeoBuilder } from '../render/geo';
import { carModel, carParts, trainModel, wheel, wheelPos, wheelR, DIRS } from '../data/buildings';
import { airshipModel, airshipProp } from '../data/ext/prod/airship';
import { isSuper, superBody, superParts, superWheel, superWheelPos, superWheelR } from '../data/ext/auto/cars';
import { WATER_LEVEL } from '../world/gen';
import type { ChunkManager } from '../world/chunks';
import { type Factory, type Bld, sum, STORE_CAP, isRail } from './factory';
import { ITEMS } from '../data/items';
import { audio } from '../audio/audio';

export interface VDef {
  name: string; speed: number; accel: number; turn: number; fuelItems: string[] | null; fuelPer: number; seat: [number, number, number]; kind: 'steamcar' | 'jeep' | 'truck' | 'airship' | 'sport' | 'hyper' | 'suv';
  /** летает (дирижабль, пакет «Производство») */ fly?: boolean;
  /** свой бак, л (пакет «Автозаправка»): топливо — жидкость из трубы через автозаправку, из инвентаря ничего не берётся; fuel — литры */ tank?: number;
  /** расход на полном ходу, л/с */ burn?: number;
  /** нитро (Shift): множитель скорости */ nitro?: number;
  /** на какой подъём заезжает (м за 1.6 м) и вброд на какую глубину (м) */ climb?: number; wade?: number;
}
export const VEHICLES: Record<string, VDef> = {
  steamcar: { name: 'Паромобиль', speed: 13, accel: 6, turn: 1.6, fuelItems: null, fuelPer: 1.5, seat: [0, 1.15, -0.55], kind: 'steamcar' },
  jeep: { name: 'Джип', speed: 22, accel: 10, turn: 1.9, fuelItems: ['fuel_can'], fuelPer: 3, seat: [-0.3, 1.0, -0.35], kind: 'jeep' },
  airship: { name: 'Дирижабль', speed: 18, accel: 4, turn: 0.9, fuelItems: ['fuel_can'], fuelPer: 6, seat: [0, 0.75, 0.45], kind: 'airship', fly: true },
  truck: { name: 'Грузовик', speed: 11, accel: 5, turn: 1.4, fuelItems: null, fuelPer: 0, seat: [0, 1.4, 1.3], kind: 'truck' },
  // пакет «Автозаправка» (0.21): машины с баком — заправляются на автозаправке, нитро на Shift
  car_suv: { name: 'Внедорожник «Титан»', speed: 34, accel: 13, turn: 1.9, fuelItems: null, fuelPer: 0, seat: [-0.42, 0.78, 0.05], kind: 'suv', tank: 140, burn: 0.22, nitro: 1.25, climb: 3.4, wade: 1.7 },
  car_sport: { name: 'Спорткар «Молния»', speed: 46, accel: 19, turn: 2.2, fuelItems: null, fuelPer: 0, seat: [-0.38, 0.16, -0.3], kind: 'sport', tank: 90, burn: 0.24, nitro: 1.3 },
  car_hyper: { name: 'Гиперкар «Оверклок GT»', speed: 62, accel: 26, turn: 2.4, fuelItems: null, fuelPer: 0, seat: [-0.38, 0.14, -0.32], kind: 'hyper', tank: 120, burn: 0.3, nitro: 1.4 },
};
/** Скорость заправки, л/с. */
export const PUMP_RATE = 24;
/** Сколько литров в баке у новой машины с завода — хватит доехать до заправки (~2–3 км). */
export const FACTORY_FILL = 25;

type CarKindAll = VDef['kind'];
export interface Car {
  id: number; type: string; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; speed: number; fuel: number;
  root: THREE.Group; wheels: THREE.Object3D[]; spin: number;
  /** дирижабль: вертикальная скорость; мультиплеер: до какого момента (performance.now) машиной правит другой игрок */
  vy?: number; remoteT?: number;
  /** машина с баком: когда последний раз заправлялась (performance.now) и сколько л/с шло; включено ли нитро */
  pumpT?: number; pumpRate?: number; boost?: boolean; pumpNote?: string;
  body: THREE.Group; steerP: THREE.Object3D[]; parts: Record<string, THREE.Object3D>;
  /** подвеска и рулёжка: наклоны кузова (пружины), угол колёс, прошлые скорость/курс, фаза двигателя */
  sp: number; spv: number; sr: number; srv: number; sy: number; syv: number; steer: number; steerIn: number | null; lastYaw: number; lastSpeed: number; ph: number; on: boolean;
  // грузовик
  cargo?: Record<string, number>; target?: number; status?: string; stopT?: number;
}
interface Train {
  id: number; cx: number; cz: number; path: [number, number][]; seg: number; u: number; trail: [number, number][];
  cargo: Record<string, number>; target: number; stopT: number; status: string; heading: number;
  meshes: THREE.Group[]; wheelT: number;
}
interface Drone { port: Bld; state: 'idle' | 'pick' | 'drop' | 'home'; x: number; y: number; z: number; from: Bld | null; to: Bld | null; item: string | null; n: number; mesh: THREE.Group; props: THREE.Object3D[] }
interface Capsule { to: Bld; id: string; n: number; t: number }

export const TRAIN_CAP = 800, TRUCK_CAP = 300, DRONE_CAP = 20;
const TRAIN_SPEED = 9, DRONE_SPEED = 16, PNEUMO_RANGE = 300, DRONE_RANGE = 150, TRUCK_RANGE = 500;

export class Transport {
  cars: Car[] = [];
  trains: Train[] = [];
  private drones: Drone[] = [];
  private capsules: Capsule[] = [];
  private nextId = 1;
  private sync = 0;
  driving: Car | null = null;
  private engine: ReturnType<typeof audio.loopCtl> | null = null;
  private trainSnd: ReturnType<typeof audio.loopCtl> | null = null;
  private pneumoRR = new Map<number, number>();

  constructor(private scene: THREE.Scene, private mat: THREE.Material, private chunks: ChunkManager, private factory: Factory, private hooks: { toast: (s: string, warn?: boolean) => void; smoke: (x: number, y: number, z: number) => void }) {}

  // ───────── модели ─────────
  private carMesh(type: string) {
    const kind = VEHICLES[type].kind as CarKindAll, root = new THREE.Group(), body = new THREE.Group();
    const mesh = (geo: THREE.BufferGeometry) => { const m = new THREE.Mesh(geo, this.mat); m.castShadow = true; return m; };
    if (kind === 'airship') {
      // дирижабль: оболочка с гондолой + винт на корме (крутится в placeCar)
      body.add(mesh(airshipModel(false))); root.add(body);
      const piv = new THREE.Group(), inner = new THREE.Group(); piv.position.set(0, 0.5, -1.64); inner.add(mesh(airshipProp())); piv.add(inner); body.add(piv);
      this.scene.add(root);
      return { root, wheels: [] as THREE.Object3D[], body, steerP: [] as THREE.Object3D[], parts: { prop: inner } as Record<string, THREE.Object3D> };
    }
    if (isSuper(kind)) {
      // машины с баком (пакет «Автозаправка»): свой кузов, руль и колёса
      body.add(mesh(superBody(kind, false, false))); root.add(body);
      const parts: Record<string, THREE.Object3D> = {};
      for (const p of superParts(kind)) {
        const g = new GeoBuilder(); p.draw(g, 0, 0, 0);
        const piv = new THREE.Group(), inner = new THREE.Group(); piv.position.set(...p.at); if (p.tilt) piv.rotation.x = p.tilt;
        inner.add(mesh(g.build())); piv.add(inner); body.add(piv); parts[p.id] = inner;
      }
      const wheels: THREE.Object3D[] = [], steerP: THREE.Object3D[] = [];
      for (const [x, z] of superWheelPos(kind)) {
        const g = new GeoBuilder(); superWheel(g, x >= 0 ? 1e-6 : -1e-6, 0, kind, 0);
        const st = new THREE.Group(), piv = new THREE.Group(); st.position.set(x, superWheelR(kind), z); piv.add(mesh(g.build())); st.add(piv); root.add(st);
        wheels.push(piv); if (z > 0) steerP.push(st);
      }
      this.scene.add(root);
      return { root, wheels, body, steerP, parts };
    }
    body.add(mesh(carModel(kind as 'jeep', false, false))); root.add(body);
    // подвижные части кузова: у каждой свой шарнир в точке крепления
    const parts: Record<string, THREE.Object3D> = {};
    for (const p of carParts(kind as 'jeep')) {
      const g = new GeoBuilder(); p.draw(g, 0, 0, 0);
      const piv = new THREE.Group(), inner = new THREE.Group(); piv.position.set(...p.at); if (p.tilt) piv.rotation.x = p.tilt;
      inner.add(mesh(g.build())); piv.add(inner); body.add(piv); parts[p.id] = inner;
    }
    // колёса: вращение — внутренний шарнир, поворот передних — внешний
    const wheels: THREE.Object3D[] = [], steerP: THREE.Object3D[] = [];
    for (const [x, z] of wheelPos(kind)) {
      const g = new GeoBuilder(); wheel(g, x >= 0 ? 1e-6 : -1e-6, 0, kind, 0);
      const st = new THREE.Group(), piv = new THREE.Group(); st.position.set(x, wheelR(kind), z); piv.add(mesh(g.build())); st.add(piv); root.add(st);
      wheels.push(piv); if (z > 0) steerP.push(st);
    }
    this.scene.add(root);
    return { root, wheels, body, steerP, parts };
  }
  /** Поставить машину/паровоз (из меню стройки). */
  spawn(kind: string, x: number, z: number, rot: number): boolean {
    if (kind === 'train') {
      const cx = Math.floor(x), cz = Math.floor(z);
      if (!isRail(this.factory.at(cx, cz, 0))) return false;
      this.addTrain({ cx, cz, cargo: {}, target: 0 });
      return true;
    }
    const yaw = rot * Math.PI / 2, V = VEHICLES[kind];
    this.addCar({ type: kind, x, z, yaw, fuel: V?.tank ? Math.min(V.tank, FACTORY_FILL) : 0 });   // с завода — немного топлива, чтобы доехать до заправки
    return true;
  }
  private addCar(d: { type: string; x: number; z: number; yaw: number; fuel: number; cargo?: Record<string, number>; target?: number }) {
    const m = this.carMesh(d.type);
    const c: Car = { id: this.nextId++, type: d.type, x: d.x, y: this.chunks.heightAt(d.x, d.z), z: d.z, yaw: d.yaw, pitch: 0, roll: 0, speed: 0, fuel: d.fuel, root: m.root, wheels: m.wheels, body: m.body, steerP: m.steerP, parts: m.parts, sp: 0, spv: 0, sr: 0, srv: 0, sy: 0, syv: 0, steer: 0, steerIn: null, lastYaw: d.yaw, lastSpeed: 0, ph: Math.random() * 6, on: false, spin: 0 };
    if (d.type === 'truck') { c.cargo = d.cargo ?? {}; c.target = d.target ?? 0; c.status = 'Ищет автобазы'; c.stopT = 0; }
    this.cars.push(c); this.placeCar(c, 0);
    return c;
  }
  private addTrain(d: { cx: number; cz: number; cargo: Record<string, number>; target: number }) {
    const meshes: THREE.Group[] = [];
    for (const k of ['loco', 'wagon', 'wagon'] as const) { const g = new THREE.Group(); const m = new THREE.Mesh(trainModel(k), this.mat); m.castShadow = true; g.add(m); this.scene.add(g); meshes.push(g); }
    const t: Train = { id: this.nextId++, cx: d.cx, cz: d.cz, path: [], seg: 0, u: 0, trail: [[d.cx, d.cz]], cargo: d.cargo, target: d.target, stopT: 0, status: 'Ищет станции', heading: 0, meshes, wheelT: 0 };
    this.trains.push(t);
  }
  /** Убрать ближайший транспорт (режим сноса). Возвращает тип. */
  removeNear(x: number, z: number): string | null {
    for (const c of this.cars) if (Math.hypot(c.x - x, c.z - z) < 2 && c !== this.driving) { this.drop(c.root); this.cars.splice(this.cars.indexOf(c), 1); return c.type; }
    for (const t of this.trains) { const [hx, hz] = this.trainHead(t); if (Math.hypot(hx - x, hz - z) < 2) { for (const m of t.meshes) this.drop(m); this.trains.splice(this.trains.indexOf(t), 1); return 'train'; } }
    return null;
  }

  // ───────── личные машины ─────────
  nearestCar(x: number, z: number, r = 3): Car | null {
    let best: Car | null = null, bd = r;
    for (const c of this.cars) { if (c.type === 'truck') continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; best = c; } }
    return best;
  }
  enter(c: Car) {
    this.driving = c; c.on = true;
    audio.play('car_door', 0.5);
    if (c.type === 'steamcar') audio.play('i_steam', 0.35); else audio.play('car_start', 0.55);
    this.engine = audio.loopCtl(c.type === 'steamcar' ? 'eng_steam' : c.type === 'truck' ? 'eng_truck' : 'eng_jeep');
    c.syv -= 0.5;                                                         // кузов проседает под водителем
  }
  /** Гудок машины, в которой сидит игрок. */
  horn() { const c = this.driving; if (!c) return; if (c.type === 'steamcar') audio.play('i_whistle', 0.5); else audio.play(c.type === 'truck' ? 'horn_truck' : 'horn_jeep', 0.6, undefined, c.type === 'jeep' ? 0.8 : 1); }
  exit(): [number, number] | null {
    const c = this.driving; if (!c) return null;
    this.driving = null; c.speed = 0; c.on = false; c.steerIn = null; this.engine?.stop(); this.engine = null; audio.play('car_door', 0.45); c.syv += 0.4;
    return [c.x + Math.cos(c.yaw) * 1.6, c.z - Math.sin(c.yaw) * 1.6];
  }
  /** Ход машины под управлением игрока. fuelTake — взять единицу топлива из инвентаря (вернёт секунды хода). */
  drive(dt: number, throttle: number, steer: number, fuelTake: (items: string[] | null) => number, lift = 0, nitro = false): void {
    const c = this.driving!; const V = VEHICLES[c.type];
    if (V.fly) { this.fly(c, dt, throttle, steer, lift, fuelTake); return; }
    if (!V.tank && c.fuel <= 0 && throttle !== 0) { const s = fuelTake(V.fuelItems); if (s > 0) c.fuel += s * V.fuelPer; }
    const can = c.fuel > 0;
    c.boost = !!V.nitro && nitro && can && throttle > 0;
    const vmax = V.speed * (c.boost ? V.nitro! : 1), acc = V.accel * (c.boost ? 1.7 : 1);
    const target = can ? throttle * (throttle > 0 ? vmax : V.speed * 0.4) : 0;
    c.speed += Math.sign(target - c.speed) * Math.min(Math.abs(target - c.speed), (throttle === 0 || Math.sign(throttle) !== Math.sign(c.speed) ? acc * 1.6 : acc) * dt);
    if (V.tank) { if (Math.abs(c.speed) > 0.3 || c.boost) c.fuel = Math.max(0, c.fuel - dt * V.burn! * (0.25 + Math.abs(c.speed) / V.speed) * (c.boost ? 2.5 : 1)); }
    else if (Math.abs(c.speed) > 0.3) c.fuel = Math.max(0, c.fuel - dt * (0.3 + Math.abs(c.speed) / V.speed));
    // на большой скорости руль острее не становится: радиус разворота растёт (иначе гиперкар крутится волчком)
    const grip = V.tank ? 1 - 0.45 * Math.min(1, Math.abs(c.speed) / V.speed) : 1;
    c.yaw += -steer * V.turn * grip * dt * Math.max(-1, Math.min(1, c.speed / 5));
    c.steerIn = steer;
    this.moveCar(c, dt);
    const load = Math.abs(c.speed) / V.speed, push = throttle !== 0 && can ? 1 : 0;
    this.engine?.set((c.type === 'steamcar' ? 0.18 : 0.14) + load * 0.22 + push * 0.08, (c.type === 'steamcar' ? 0.7 : 0.8) + load * (c.type === 'steamcar' ? 0.9 : 1.3) + push * 0.12);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    if (c.type === 'steamcar') { if (Math.random() < dt * (2 + load * 9 + push * 4)) this.hooks.smoke(c.x + fx * 1.12, c.y + 2.35, c.z + fz * 1.12); }
    else if (V.tank) { if (Math.random() < dt * (c.boost ? 14 : 0.3 + push * 1.5)) { const bz = V.kind === 'suv' ? -2.3 : V.kind === 'hyper' ? -2.42 : -2.18; this.hooks.smoke(c.x + fx * bz, c.y + 0.35, c.z + fz * bz); } }
    else if (Math.random() < dt * (0.6 + push * 5)) { const ex = c.type === 'truck' ? [0.78, 2.7, 0.72] : [-0.5, 0.4, -1.65]; this.hooks.smoke(c.x + fx * ex[2] + fz * ex[0], c.y + ex[1], c.z + fz * ex[2] - fx * ex[0]); }
  }
  /** Пол под дирижаблем: земля, вода, перекрытия, крыши построек. */
  private skyFloor(x: number, z: number) {
    const b = this.factory.at(x, z, 0);
    return Math.max(this.chunks.heightAt(x, z), WATER_LEVEL - 0.2, this.factory.floorAt(x, z, 999), b && b.def.kind !== 'belt' && b.def.kind !== 'rail' ? b.y + b.def.height : -1e9) + 0.15;
  }
  /** Дирижабль (пакет «Производство»): газ/руль как у машины + подъём/спуск (lift: +1 Пробел, −1 Shift).
   *  Не ниже земли/воды/крыш и не выше 60 м над ними; на месте висит без расхода, без топлива медленно снижается. */
  private fly(c: Car, dt: number, throttle: number, steer: number, lift: number, fuelTake: (items: string[] | null) => number) {
    const V = VEHICLES[c.type];
    if (c.fuel <= 0 && (throttle !== 0 || lift > 0)) { const s = fuelTake(V.fuelItems); if (s > 0) c.fuel += s * V.fuelPer; }
    const can = c.fuel > 0;
    const target = can ? throttle * (throttle > 0 ? V.speed : V.speed * 0.4) : 0;
    c.speed += Math.sign(target - c.speed) * Math.min(Math.abs(target - c.speed), V.accel * dt);
    if (Math.abs(c.speed) > 0.3 || lift > 0) c.fuel = Math.max(0, c.fuel - dt * (0.4 + Math.abs(c.speed) / V.speed));
    c.yaw += -steer * V.turn * dt;
    c.steerIn = steer;
    this.flyMove(c, dt, can ? lift * 5 : -1.2);
    const load = Math.abs(c.speed) / V.speed;
    this.engine?.set(0.1 + load * 0.18 + Math.abs(lift) * 0.06, 0.55 + load * 0.7);
  }
  /** Шаг полёта: вертикаль к vyT, горизонталь со скоростью c.speed; упёрся в склон/постройку — отскок. */
  private flyMove(c: Car, dt: number, vyT: number) {
    c.vy = (c.vy ?? 0) + (vyT - (c.vy ?? 0)) * Math.min(1, dt * 2);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const nx = c.x + fx * c.speed * dt, nz = c.z + fz * c.speed * dt;
    const ny = c.y + c.vy * dt;
    if (this.skyFloor(nx, nz) > ny + 0.4) { if (Math.abs(c.speed) > 3) audio.play('hit', 0.4, c); c.speed *= -0.3; }
    else { c.x = nx; c.z = nz; }
    const lo = this.skyFloor(c.x, c.z);
    c.y = Math.max(lo, Math.min(lo + 60, ny));
    if (c.y <= lo + 0.01 && c.vy < 0) c.vy = 0;
    this.placeCar(c, dt);
  }
  /** Высота дирижабля над землёй/водой/крышей (выйти можно только у земли). */
  altitude(c: Car) { return c.y - this.skyFloor(c.x, c.z); }
  private moveCar(c: Car, dt: number) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    const nx = c.x + fx * c.speed * dt, nz = c.z + fz * c.speed * dt;
    const ahead = Math.sign(c.speed) * 1.6;
    const px = nx + fx * ahead, pz = nz + fz * ahead;
    const hAhead = this.chunks.heightAt(px, pz);
    const b = this.factory.at(px, pz, 0), V = VEHICLES[c.type];
    const driveIn = !!b?.def.driveIn && this.factory.walkable(b, Math.floor(px), Math.floor(pz));   // автозаправка: полосы под навесом проезжие
    const blocked = (b && !driveIn && b.def.kind !== 'rail' && b.def.kind !== 'belt' && b.def.kind !== 'level' && b.def.kind !== 'pipe' && b.def.kind !== 'fpipe' && b.def.height > 0.4) || (c.type !== 'truck' && hAhead < WATER_LEVEL - (V?.wade ?? 0.6)) || hAhead - c.y > (V?.climb ?? 2.2);
    let hitTree = false;
    if (!blocked && c.type !== 'truck') this.chunks.forNear(px, pz, (ch) => { for (const n of ch.solid) if (Math.hypot(n.x - px, n.z - pz) < 0.8) hitTree = true; });
    if (blocked || hitTree) { if (Math.abs(c.speed) > 4) audio.play('hit', 0.5, c); c.speed *= -0.2; }
    else { c.x = nx; c.z = nz; }
    this.placeCar(c, dt);
  }
  placeCar(c: Car, dt: number) {
    if (VEHICLES[c.type]?.fly) {
      // дирижабль висит в воздухе: лёгкое покачивание, крен в повороте, тангаж при подъёме, винт
      const lo = this.skyFloor(c.x, c.z);
      if (dt === 0 && c.y < lo) c.y = lo;
      c.ph += dt * (c.on ? 6 + Math.abs(c.speed) : 0.3);
      const air = c.y - lo > 0.5 ? 1 : 0;
      const yr = dt > 0 ? (c.yaw - c.lastYaw) / dt : 0; c.lastYaw = c.yaw;
      const k = Math.min(1, dt * 3);
      c.roll += (-yr * 0.25 * air - c.roll) * k;
      c.pitch += (-(c.vy ?? 0) * 0.03 * air - c.pitch) * k;
      c.root.position.set(c.x, c.y + Math.sin(performance.now() / 900 + c.id) * 0.12 * air, c.z);
      c.root.rotation.set(c.pitch, c.yaw, c.roll, 'YXZ');
      if (c.parts.prop) c.parts.prop.rotation.z = c.ph * 3;
      return;
    }
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
    const h = (x: number, z: number) => { const p = this.factory.at(x, z, 0); return Math.max(this.chunks.heightAt(x, z), WATER_LEVEL - 0.35, this.factory.floorAt(x, z, c.y + 0.6), p?.def.driveIn ? p.y + 0.14 : -1e9); };
    const hf = h(c.x + fx * 1.1, c.z + fz * 1.1), hb = h(c.x - fx * 1.1, c.z - fz * 1.1), hl = h(c.x - rx * 0.7, c.z - rz * 0.7), hr = h(c.x + rx * 0.7, c.z + rz * 0.7);
    const ty = (hf + hb + hl + hr) / 4;
    c.y += (ty - c.y) * Math.min(1, dt * 12 + (dt === 0 ? 1 : 0));
    c.pitch += (Math.atan2(hb - hf, 2.2) - c.pitch) * Math.min(1, dt * 8 + (dt === 0 ? 1 : 0));
    c.roll += (Math.atan2(hr - hl, 1.4) - c.roll) * Math.min(1, dt * 8 + (dt === 0 ? 1 : 0));
    c.root.position.set(c.x, c.y, c.z);
    c.root.rotation.set(c.pitch, c.yaw, c.roll, 'YXZ');
    c.spin += c.speed * dt / (isSuper(VEHICLES[c.type].kind) ? superWheelR(VEHICLES[c.type].kind as 'sport') : wheelR(c.type));
    for (const w of c.wheels) w.rotation.x = c.spin;
    if (dt <= 0) return;
    // рулёжка: у машины игрока — от клавиш, у остальных — по скорости поворота
    const yr = (c.yaw - c.lastYaw) / dt; c.lastYaw = c.yaw;
    const acc = (c.speed - c.lastSpeed) / dt; c.lastSpeed = c.speed;
    const stT = c.steerIn !== null ? c.steerIn : Math.max(-1, Math.min(1, -yr * 0.9));
    c.steer += (stT - c.steer) * Math.min(1, dt * 7);
    for (const s of c.steerP) s.rotation.y = -c.steer * 0.5;
    // подвеска: клевок при торможении, приседание при разгоне, крен в повороте, тряска на ходу
    const V = VEHICLES[c.type], k = c.type === 'truck' ? 0.6 : 1, hs = Math.min(dt, 0.033), sp = Math.abs(c.speed);
    const tp = Math.max(-0.09, Math.min(0.09, -acc * 0.006 * k)), tr = Math.max(-0.1, Math.min(0.1, yr * c.speed * 0.006 * k));
    c.spv += (130 * (tp - c.sp) - 11 * c.spv) * hs; c.sp += c.spv * hs;
    c.srv += (130 * (tr - c.sr) - 11 * c.srv) * hs; c.sr += c.srv * hs;
    if (sp > 1 && Math.random() < hs * sp * 0.9) c.syv += (Math.random() - 0.5) * 0.9 * k;      // кочки
    c.syv += (-190 * c.sy - 13 * c.syv) * hs; c.sy = Math.max(-0.09, Math.min(0.07, c.sy + c.syv * hs));
    c.ph += dt * (c.on ? 9 + sp * (c.type === 'steamcar' ? 2.2 : 3) : sp * 2);
    const idle = c.on ? Math.sin(c.ph * (c.type === 'steamcar' ? 1 : 3.1)) * (c.type === 'steamcar' ? 0.006 : 0.004) : 0;
    c.body.position.set(idle * 0.6, c.sy + idle, 0); c.body.rotation.set(c.sp, 0, c.sr + idle * 0.8);
    const P = c.parts;
    if (P.steer) P.steer.rotation.y = c.steer * 1.9;
    if (P.fly) P.fly.rotation.x = c.ph;
    if (P.rod) P.rod.position.z = Math.sin(c.ph) * 0.12;
    if (P.ant) { P.ant.rotation.x = -c.sp * 5 + Math.sin(c.ph * 0.7) * 0.02 * Math.min(1, sp / 6); P.ant.rotation.z = -c.sr * 5; }
    if (P.cap) P.cap.rotation.x = c.on ? -(0.25 + (sp / V.speed) * 0.7) * (0.75 + 0.25 * Math.sin(c.ph * 2.3)) : 0;
  }

  // ───────── грузовики ─────────
  private depotsNear(x: number, z: number) { return this.factory.list.filter((b) => b.def.kind === 'depot' && Math.hypot(b.cx - x, b.cz - z) < TRUCK_RANGE).sort((a, b) => a.uid - b.uid); }
  private tickTruck(c: Car, dt: number) {
    const ds = this.depotsNear(c.x, c.z);
    if (ds.length < 2) { c.status = 'Нужны хотя бы 2 автобазы в радиусе 500 м'; c.speed = 0; this.placeCar(c, dt); return; }
    const idx = (c.target ?? 0) % ds.length, d = ds[idx];
    if ((c.stopT ?? 0) > 0) { c.stopT! -= dt; c.speed = 0; this.placeCar(c, dt); if (c.stopT! <= 0) c.target = (idx + 1) % ds.length; return; }
    const tx = d.cx + Math.sin(d.rot * Math.PI / 2) * 2, tz = d.cz + Math.cos(d.rot * Math.PI / 2) * 2;
    const dx = tx - c.x, dz = tz - c.z, dist = Math.hypot(dx, dz);
    if (dist < 1.5) {
      const n = this.transfer(d, c.cargo!, TRUCK_CAP);
      c.status = `${d.cfg.mode === 'load' ? 'Погрузка' : 'Разгрузка'} на базе · ${n} шт.`; c.stopT = 3; c.speed = 0; return;
    }
    const want = Math.atan2(dx, dz);
    let dy = want - c.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
    c.yaw += Math.sign(dy) * Math.min(Math.abs(dy), 1.4 * dt);
    const V = VEHICLES.truck;
    const tgt = Math.abs(dy) > 1 ? 3 : Math.min(V.speed, dist * 1.2 + 2);
    c.speed += Math.sign(tgt - c.speed) * Math.min(Math.abs(tgt - c.speed), V.accel * dt);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    c.x += fx * c.speed * dt; c.z += fz * c.speed * dt;
    this.placeCar(c, dt);
    c.status = `Едет к базе ${idx + 1}/${ds.length} · груз ${sum(c.cargo!)}/${TRUCK_CAP}`;
  }

  /** Погрузка/разгрузка между складом и транспортом. Возвращает число перемещённых предметов. */
  private transfer(st: Bld, cargo: Record<string, number>, cap: number): number {
    let moved = 0;
    const scap = STORE_CAP[st.def.kind] ?? 800;
    if (st.cfg.mode === 'load') {
      for (const id of Object.keys(st.inBuf)) {
        if (st.cfg.item && id !== st.cfg.item) continue;
        const n = Math.min(st.inBuf[id], cap - sum(cargo));
        if (n <= 0) break;
        st.inBuf[id] -= n; if (st.inBuf[id] <= 0) delete st.inBuf[id];
        cargo[id] = (cargo[id] ?? 0) + n; moved += n;
      }
    } else {
      for (const id of Object.keys(cargo)) {
        if (st.cfg.item && id !== st.cfg.item) continue;
        const n = Math.min(cargo[id], scap - sum(st.inBuf));
        if (n <= 0) break;
        cargo[id] -= n; if (cargo[id] <= 0) delete cargo[id];
        st.inBuf[id] = (st.inBuf[id] ?? 0) + n; moved += n;
      }
    }
    return moved;
  }

  // ───────── поезда ─────────
  private railBfs(sx: number, sz: number, goal: (x: number, z: number) => boolean, limit = 6000): [number, number][] | null {
    const key = (x: number, z: number) => x + ',' + z, prev = new Map<string, string | null>(), q: [number, number][] = [[sx, sz]];
    prev.set(key(sx, sz), null);
    for (let qi = 0; qi < q.length && qi < limit; qi++) {
      const [x, z] = q[qi];
      if (qi > 0 && goal(x, z)) {
        const path: [number, number][] = []; let k: string | null = key(x, z);
        while (k) { const [a, b] = k.split(',').map(Number); path.unshift([a, b]); k = prev.get(k)!; }
        return path;
      }
      for (const [dx, dz] of DIRS) { const nx = x + dx, nz = z + dz, k2 = key(nx, nz); if (!prev.has(k2) && isRail(this.factory.at(nx, nz, 0))) { prev.set(k2, key(x, z)); q.push([nx, nz]); } }
    }
    return null;
  }
  private stationsOf(t: Train): Bld[] {
    // все станции, достижимые по рельсам из текущей клетки
    const out: Bld[] = [], seen = new Set<string>(), q: [number, number][] = [[t.cx, t.cz]];
    seen.add(t.cx + ',' + t.cz);
    for (let qi = 0; qi < q.length && qi < 8000; qi++) {
      const [x, z] = q[qi], b = this.factory.at(x, z, 0);
      if (b?.def.kind === 'station') out.push(b);
      for (const [dx, dz] of DIRS) { const nx = x + dx, nz = z + dz, k = nx + ',' + nz; if (!seen.has(k) && isRail(this.factory.at(nx, nz, 0))) { seen.add(k); q.push([nx, nz]); } }
    }
    return out.sort((a, b) => a.uid - b.uid);
  }
  private trainHead(t: Train): [number, number] {
    if (t.path.length > 1 && t.seg < t.path.length - 1) { const a = t.path[t.seg], b = t.path[t.seg + 1]; return [a[0] + 0.5 + (b[0] - a[0]) * t.u, a[1] + 0.5 + (b[1] - a[1]) * t.u]; }
    return [t.cx + 0.5, t.cz + 0.5];
  }
  private tickTrain(t: Train, dt: number) {
    if (!isRail(this.factory.at(t.cx, t.cz, 0))) { t.status = 'Нет рельсов под паровозом'; return; }
    if (t.stopT > 0) { t.stopT -= dt; return; }
    if (t.seg >= t.path.length - 1) {
      const sts = this.stationsOf(t);
      if (sts.length < 2) { t.status = 'Нужны хотя бы 2 станции на путях'; t.path = []; return; }
      const here = this.factory.at(t.cx, t.cz, 0);
      if (here?.def.kind === 'station' && t.path.length) {
        const n = this.transfer(here, t.cargo, TRAIN_CAP);
        t.status = `${here.cfg.mode === 'load' ? 'Погрузка' : 'Разгрузка'} · ${n} шт. · груз ${sum(t.cargo)}/${TRAIN_CAP}`;
        t.stopT = 4; t.path = [];
        if (this.near(t.cx, t.cz)) audio.play('i_whistle', 0.35, { x: t.cx, z: t.cz }, 1.2);
        return;
      }
      const tgt = sts[t.target % sts.length];
      t.target = (t.target + 1) % sts.length;
      const p = this.railBfs(t.cx, t.cz, (x, z) => x === tgt.x && z === tgt.z);
      if (!p) { t.status = 'Нет пути к станции'; t.stopT = 2; return; }
      t.path = p; t.seg = 0; t.u = 0;
      t.status = `Едет к станции ${sts.indexOf(tgt) + 1}/${sts.length} · груз ${sum(t.cargo)}/${TRAIN_CAP}`;
    }
    // разгон в начале пути и торможение в конце
    const left = t.path.length - 1 - t.seg - t.u;
    const v = Math.min(TRAIN_SPEED, 2 + left * 2.2, 2 + (t.seg + t.u) * 3);
    t.u += v * dt;
    while (t.u >= 1 && t.seg < t.path.length - 1) {
      t.u -= 1; t.seg++;
      [t.cx, t.cz] = t.path[t.seg];
      t.trail.push([t.cx, t.cz]); if (t.trail.length > 12) t.trail.shift();
    }
    if (t.seg >= t.path.length - 1) t.u = 0;
  }
  /** Точка на расстоянии d позади головы (по пройденному пути). */
  private behind(t: Train, d: number): [number, number] {
    const [hx, hz] = this.trainHead(t);
    const pts: [number, number][] = [[hx, hz]];
    for (let i = t.trail.length - 1; i >= 0; i--) pts.push([t.trail[i][0] + 0.5, t.trail[i][1] + 0.5]);
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az);
      if (L < 1e-6) continue;
      if (acc + L >= d) { const k = (d - acc) / L; return [ax + (bx - ax) * k, az + (bz - az) * k]; }
      acc += L;
    }
    const last = pts[pts.length - 1], prev = pts[Math.max(0, pts.length - 2)];
    const L = Math.hypot(last[0] - prev[0], last[1] - prev[1]) || 1, ex = d - acc;
    return [last[0] + ((last[0] - prev[0]) / L) * ex, last[1] + ((last[1] - prev[1]) / L) * ex];
  }
  private placeTrain(t: Train) {
    const offs = [0.2, 2.6, 4.8];
    t.meshes.forEach((m, i) => {
      const [ax, az] = this.behind(t, offs[i] - 1.0), [bx, bz] = this.behind(t, offs[i] + 1.0);
      const x = (ax + bx) / 2, z = (az + bz) / 2;
      const y = Math.max(this.factory.at(x, z, 0)?.y ?? -1e9, this.chunks.heightAt(x, z)) + 0.12;
      const yaw = Math.atan2(ax - bx, az - bz);
      m.position.set(x, y, z);
      m.rotation.y = Math.abs(ax - bx) + Math.abs(az - bz) > 1e-4 ? yaw : m.rotation.y;
    });
  }

  // ───────── дроны ─────────
  private droneMesh(): { mesh: THREE.Group; props: THREE.Object3D[] } {
    const g = new GeoBuilder();
    g.box(0, 0, 0, 0.5, 0.18, 0.5, 0x2e3a4a); g.box(0, 0.18, 0, 0.3, 0.08, 0.3, 0xd8b030);
    for (const a of [0.785, 2.356]) g.box(0, 0.06, 0, 1.3, 0.05, 0.08, 0x555b63, { rotY: a });
    g.box(0, -0.18, 0, 0.36, 0.16, 0.36, 0x8a6a42);
    const mesh = new THREE.Group(); const m = new THREE.Mesh(g.build(), this.mat); m.castShadow = true; mesh.add(m);
    const props: THREE.Object3D[] = [];
    for (const [x, z] of [[-0.46, -0.46], [0.46, -0.46], [-0.46, 0.46], [0.46, 0.46]]) {
      const pg = new GeoBuilder(); pg.box(0, 0, 0, 0.5, 0.02, 0.07, 0xe8e2d4);
      const p = new THREE.Mesh(pg.build(), this.mat); p.position.set(x, 0.12, z); mesh.add(p); props.push(p);
    }
    this.scene.add(mesh);
    return { mesh, props };
  }
  private syncDrones() {
    const ports = this.factory.list.filter((b) => b.def.kind === 'droneport');
    this.drones = this.drones.filter((d) => { if (ports.includes(d.port)) return true; this.drop(d.mesh); return false; });
    for (const p of ports) {
      const have = this.drones.filter((d) => d.port === p).length;
      for (let i = have; i < 2; i++) { const m = this.droneMesh(); this.drones.push({ port: p, state: 'idle', x: p.cx, y: p.y + 0.7, z: p.cz, from: null, to: null, item: null, n: 0, mesh: m.mesh, props: m.props }); }
    }
  }
  private tickDrone(d: Drone, dt: number) {
    const p = d.port, sat = (p.esat ?? p.enet?.sat ?? 0);
    const fly = (b: Bld): boolean => {
      const dx = b.cx - d.x, dz = b.cz - d.z, dist = Math.hypot(dx, dz);
      const cruise = Math.max(this.chunks.heightAt(d.x, d.z), b.y) + 9;
      const tgtY = dist < 3 ? b.y + 0.8 : cruise;
      d.y += Math.sign(tgtY - d.y) * Math.min(Math.abs(tgtY - d.y), 6 * dt);
      if (dist < 0.25 && Math.abs(d.y - (b.y + 0.8)) < 0.3) return true;
      if (dist > 0.01 && (d.y > cruise - 2 || dist < 3)) { const sp = Math.min(dist, DRONE_SPEED * dt * Math.max(0.3, sat)); d.x += (dx / dist) * sp; d.z += (dz / dist) * sp; d.mesh.rotation.y = Math.atan2(dx, dz); }
      return false;
    };
    if (sat <= 0.05) { p.status = 'Нет тока — дроны на земле'; p.working = false; d.mesh.position.set(d.x, d.y, d.z); return; }
    switch (d.state) {
      case 'idle': {
        d.x = p.cx; d.z = p.cz; d.y = p.y + 0.7;
        if (p.cfg.mode !== 'request' || !p.cfg.item) { p.status = p.cfg.mode === 'request' ? 'Выберите, что заказывать' : `Поставщик · на складе ${sum(p.inBuf)}`; break; }
        if (sum(p.inBuf) >= STORE_CAP.droneport - DRONE_CAP) { p.status = 'Заказ выполнен — склад полон'; break; }
        const busy = new Set(this.drones.filter((o) => o.from).map((o) => o.from!.uid + ':' + o.item));
        const prov = this.factory.list.filter((b) => b.def.kind === 'droneport' && b !== p && b.cfg.mode !== 'request' && (b.inBuf[p.cfg.item] ?? 0) > 0 && Math.hypot(b.cx - p.cx, b.cz - p.cz) < DRONE_RANGE && !busy.has(b.uid + ':' + p.cfg.item))
          .sort((a, b) => Math.hypot(a.cx - p.cx, a.cz - p.cz) - Math.hypot(b.cx - p.cx, b.cz - p.cz))[0];
        if (!prov) { p.status = `Ждёт: ${ITEMS[p.cfg.item].name.toLowerCase()} — нет у поставщиков рядом`; break; }
        d.from = prov; d.to = p; d.item = p.cfg.item; d.state = 'pick';
        break;
      }
      case 'pick':
        if (!d.from || !this.factory.list.includes(d.from)) { d.state = 'home'; break; }
        if (fly(d.from)) { const have = d.from.inBuf[d.item!] ?? 0, n = Math.min(have, DRONE_CAP); d.from.inBuf[d.item!] = have - n; if (d.from.inBuf[d.item!] <= 0) delete d.from.inBuf[d.item!]; d.n = n; d.state = n > 0 ? 'drop' : 'home'; }
        p.status = 'Дроны в полёте'; p.working = true;
        break;
      case 'drop':
        if (!d.to || !this.factory.list.includes(d.to)) { d.state = 'home'; break; }
        if (fly(d.to)) { d.to.inBuf[d.item!] = (d.to.inBuf[d.item!] ?? 0) + d.n; d.n = 0; d.from = null; d.state = 'home'; }
        break;
      case 'home':
        if (fly(p)) { d.state = 'idle'; d.from = null; d.item = null; }
        break;
    }
    for (const pr of d.props) pr.rotation.y += dt * 40;
    d.mesh.position.set(d.x, d.y, d.z);
  }

  // ───────── пневмопочта ─────────
  private tickPneumo(dt: number) {
    for (const b of this.factory.list) {
      if (b.def.kind !== 'pneumo') continue;
      const sat = (b.esat ?? b.enet?.sat ?? 0), ch = b.cfg.ch ?? 1;
      if (b.cfg.mode === 'recv') { b.status = `Приёмник · канал ${ch}${sum(b.outBuf) ? ` · ожидают выдачи ${sum(b.outBuf)}` : ''}`; b.working = sum(b.outBuf) > 0; continue; }
      if (sat <= 0.05) { b.status = 'Нет тока'; b.working = false; continue; }
      if (!sum(b.inBuf)) { b.status = `Отправитель · канал ${ch} · ждёт предметов`; b.working = false; continue; }
      b.tT = (b.tT ?? 0) - dt * sat;
      if (b.tT > 0) continue;
      b.tT = 0.25;
      const rec = this.factory.list.filter((o) => o.def.kind === 'pneumo' && o.cfg.mode === 'recv' && (o.cfg.ch ?? 1) === ch && Math.hypot(o.cx - b.cx, o.cz - b.cz) < PNEUMO_RANGE && sum(o.outBuf) < STORE_CAP.pneumo);
      if (!rec.length) { b.status = `Нет приёмников канала ${ch} в радиусе 300 м`; b.working = false; continue; }
      const k = (this.pneumoRR.get(b.uid) ?? 0) % rec.length; this.pneumoRR.set(b.uid, k + 1);
      const to = rec[k], id = Object.keys(b.inBuf)[0];
      b.inBuf[id]--; if (b.inBuf[id] <= 0) delete b.inBuf[id];
      this.capsules.push({ to, id, n: 1, t: 0.4 + Math.hypot(to.cx - b.cx, to.cz - b.cz) / 60 });
      b.working = true; b.status = `Отправляет · канал ${ch} → ${rec.length} приёмн.`;
      if (this.near(b.cx, b.cz) && Math.random() < 0.3) audio.play('pneumo', 0.25, { x: b.cx, z: b.cz }, 1.4);
    }
    for (let i = this.capsules.length - 1; i >= 0; i--) {
      const c = this.capsules[i]; c.t -= dt;
      if (c.t > 0) continue;
      if (this.factory.list.includes(c.to)) c.to.outBuf[c.id] = (c.to.outBuf[c.id] ?? 0) + c.n;
      this.capsules.splice(i, 1);
    }
  }

  private px = 0; private pz = 0;
  private near(x: number, z: number) { return Math.hypot(x - this.px, z - this.pz) < 45; }

  update(dt: number, px: number, pz: number) {
    this.px = px; this.pz = pz;
    this.sync -= dt; if (this.sync <= 0) { this.sync = 1; this.syncDrones(); }
    const now = performance.now();
    for (const c of this.cars) this.refuel(c, dt, now);
    for (const c of this.cars) {
      if (c === this.driving || (c.remoteT ?? 0) > now) continue;   // своей машиной или машиной другого игрока не двигаем
      if (c.remoteT) { c.remoteT = undefined; c.on = false; c.speed = 0; }   // другой игрок вышел
      if (VEHICLES[c.type]?.fly) { if (c.y > this.skyFloor(c.x, c.z) + 0.01 || Math.abs(c.speed) > 0.05) { c.speed *= Math.exp(-dt * 1.5); this.flyMove(c, dt, -1.2); } continue; }   // без пилота дирижабль медленно опускается
      if (c.type === 'truck') this.tickTruck(c, dt);
      else if (Math.abs(c.speed) > 0.05) { c.speed *= Math.exp(-dt * 2); this.moveCar(c, dt); }
    }
    let loud = 0;
    for (const t of this.trains) {
      this.tickTrain(t, dt);
      this.placeTrain(t);
      const [hx, hz] = this.trainHead(t);
      const moving = t.stopT <= 0 && t.path.length > 1 && t.seg < t.path.length - 1;
      if (moving) {
        const d = Math.hypot(hx - px, hz - pz); loud = Math.max(loud, Math.max(0, 1 - d / 40));
        if (Math.random() < dt * 5) this.hooks.smoke(t.meshes[0].position.x + Math.sin(t.meshes[0].rotation.y) * 0.75, t.meshes[0].position.y + 2.1, t.meshes[0].position.z + Math.cos(t.meshes[0].rotation.y) * 0.75);
      }
    }
    if (loud > 0.02 && !this.trainSnd) this.trainSnd = audio.loopCtl('rolling');
    if (this.trainSnd) { this.trainSnd.set(loud * 0.6, 0.8 + loud * 0.4); if (loud <= 0.01) { this.trainSnd.stop(); this.trainSnd = null; } }
    for (const d of this.drones) this.tickDrone(d, dt);
    this.tickPneumo(dt);
  }

  /** Автозаправка: машина с баком стоит на её площадке — топливо из трубопроводной сети станции течёт в бак. */
  private refuel(c: Car, dt: number, now: number) {
    const V = VEHICLES[c.type]; if (!V?.tank) return;
    const b = this.factory.at(c.x, c.z, 0);
    if (!b?.def.fuelStation) { c.pumpRate = 0; return; }
    if (c.fuel >= V.tank - 0.01) { c.pumpRate = 0; c.pumpNote = 'бак полный'; c.pumpT = now; return; }
    if (Math.abs(c.speed) > 1.5) { c.pumpRate = 0; c.pumpNote = 'остановитесь у колонки'; c.pumpT = now; return; }
    const n = b.fnet, want = Math.min(PUMP_RATE * dt, V.tank - c.fuel);
    const got = n && n.fluid === 'fuel' ? this.factory.pull(n, 'fuel', want) : 0;
    c.pumpT = now; c.pumpRate = dt > 0 ? got / dt : 0;
    c.pumpNote = got > 0 ? '' : !n || n.amt <= 0.01 ? 'в цистернах станции пусто — подведите трубу с топливом' : n.fluid !== 'fuel' ? `в трубе не топливо (${n.fluid}) — нужен дизель с НПЗ` : 'нет топлива';
    if (got > 0) { c.fuel += got; if (c.fuel >= V.tank - 0.01 && c === this.driving) { c.fuel = V.tank; audio.play('coin', 0.4); this.hooks.toast('Бак полный — можно ехать'); } }
  }
  /** Подпись для наведения курсора. */
  hoverInfo(o: THREE.Vector3, dir: THREE.Vector3): { name: string; note: string; car?: Car } | null {
    const v = new THREE.Vector3();
    const test = (x: number, y: number, z: number, r: number) => { v.set(x - o.x, y - o.y, z - o.z); const t = v.dot(dir); return t > 0 && t < 80 && v.lengthSq() - t * t < r * r; };
    for (const c of this.cars) if (test(c.x, c.y + 1, c.z, 1.6)) return c.type === 'truck' ? { name: 'Грузовик', note: c.status ?? '' } : { name: VEHICLES[c.type].name, note: c === this.driving ? '' : VEHICLES[c.type].tank ? `F — сесть · бак ${Math.floor(c.fuel)}/${VEHICLES[c.type].tank} л` : `F — сесть · топливо ${Math.ceil(c.fuel)} с`, car: c };
    for (const t of this.trains) { const m = t.meshes[0].position; if (test(m.x, m.y + 1, m.z, 1.5)) return { name: 'Паровоз', note: t.status }; }
    return null;
  }

  save() {
    return {
      cars: this.cars.map((c) => ({ type: c.type, x: +c.x.toFixed(2), z: +c.z.toFixed(2), yaw: +c.yaw.toFixed(3), fuel: Math.round(c.fuel), cargo: c.cargo, target: c.target })),
      trains: this.trains.map((t) => ({ cx: t.cx, cz: t.cz, cargo: t.cargo, target: t.target })),
      capsules: this.capsules.map((c) => ({ x: c.to.x, z: c.to.z, id: c.id, n: c.n })),
    };
  }
  load(d?: ReturnType<Transport['save']>) {
    if (!d) return;
    for (const c of d.cars ?? []) if (VEHICLES[c.type]) this.addCar(c);
    for (const t of d.trains ?? []) this.addTrain(t);
    for (const c of d.capsules ?? []) { const to = this.factory.at(c.x, c.z, 0); if (to) to.outBuf[c.id] = (to.outBuf[c.id] ?? 0) + c.n; }
  }
  /** Содержание перевозчиков в минуту. */
  upkeep() { return this.trains.length * 3 + this.cars.filter((c) => c.type === 'truck').length * 2; }
  /** Убрать весь транспорт (мультиплеер: перед загрузкой состава от хоста). */
  reset() {
    for (const c of this.cars) this.drop(c.root);
    for (const t of this.trains) for (const m of t.meshes) this.drop(m);
    for (const d of this.drones) this.drop(d.mesh);
    this.cars = []; this.trains = []; this.drones = []; this.capsules = [];
  }
  dispose() {
    this.engine?.stop(); this.trainSnd?.stop();
    for (const c of this.cars) this.drop(c.root);
    for (const t of this.trains) for (const m of t.meshes) this.drop(m);
    for (const d of this.drones) this.drop(d.mesh);
  }
  /** Убрать модель со сцены и освободить её геометрию (модели машин не общие — строятся на каждую). */
  private drop(o: THREE.Object3D) { this.scene.remove(o); o.traverse((x) => { if ((x as THREE.Mesh).isMesh) (x as THREE.Mesh).geometry.dispose(); }); }
}
