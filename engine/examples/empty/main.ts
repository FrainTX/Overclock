// Пустая игра на N1ks Engine: мир с вращающимися кубами, тиками симуляции и событиями.
// «Перезапустить мир» освобождает старый мир через Scope и уборку сцены — память видеокарты не растёт.
import * as THREE from 'three';
import { Loop, Scope, Emitter, sweepScene, gpuMemory, ENGINE_VERSION } from '@n1ks/engine';

const canvas = document.getElementById('c') as HTMLCanvasElement;
const info = document.getElementById('info')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setClearColor(0x07080a);

let world: { life: Scope; restarts: number } | null = null;
let restarts = 0;

function startWorld() {
  const life = new Scope('мир');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
  camera.position.set(0, 3, 7); camera.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xbfd8ff, 0x201810, 1.2));
  const sun = new THREE.DirectionalLight(0xffe2b0, 2); sun.position.set(3, 5, 2); scene.add(sun);

  // события мира
  const ev = new Emitter<{ spawned: number }>();
  let count = 0;
  life.add(ev.on('spawned', (n) => { count = n; }));

  // объекты: каждый кадр вращаются, раз в тик — «симуляция»
  const cubes: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.08 + i * 0.02, 0.8, 0.55) }));
    const a = (i / 24) * Math.PI * 2; m.position.set(Math.cos(a) * 3, 0, Math.sin(a) * 3);
    scene.add(m); cubes.push(m); ev.emit('spawned', cubes.length);
  }

  const resize = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  life.listen(window, 'resize', resize); resize();

  let simT = 0;
  const loop = life.add(new Loop({ step: 1 / 20 }));
  loop.onTick((step) => { simT += step; });
  loop.onFrame((dt) => {
    cubes.forEach((c, i) => { c.rotation.x += dt * (0.6 + i * 0.03); c.rotation.y += dt; c.position.y = Math.sin(simT * 2 + i * 0.5) * 0.4; });
    renderer.render(scene, camera);
  });
  loop.onFps((fps) => {
    const mem = gpuMemory(renderer);
    info.textContent = `\nдвижок ${ENGINE_VERSION} · FPS ${fps.toFixed(0)}\nтиков ${loop.ticks} · объектов ${count}\nресурсов в Scope ${life.total}\nвидеокарта: геометрий ${mem.geometries}, текстур ${mem.textures}\nперезапусков ${restarts}`;
  });
  loop.start();
  // при выходе: Scope останавливает цикл и снимает подписки, уборка освобождает всё в сцене
  life.defer(() => sweepScene(scene), 'уборка сцены');
  return { life, restarts };
}

world = startWorld();
document.getElementById('restart')!.addEventListener('click', () => {
  world?.life.dispose();
  restarts++;
  world = startWorld();
});
