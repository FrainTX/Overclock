# N1ks Engine

Движок N1ks Studio, на котором работает OVERCLOCK. Пишется поверх [three.js](https://threejs.org):
отрисовку берём проверенную, а всё остальное — цикл, время жизни ресурсов, мир, звук, сеть, сохранения,
интерфейс — делаем своим и общим для игр студии.

> Статус: **0.6 — символьная графика (GlyphRenderer), именованные шины звука, вода, модели из Blender, ядро, системы, профайлер, отрисовка, мир, ввод, звук, сохранения, сеть, интерфейс**. Движок разрабатывается внутри OVERCLOCK; когда он будет готов, со временем
> выйдет на GitHub отдельным проектом.

## Подключение

В игре движок подключается как пакет `@n1ks/engine` (псевдоним в `vite.config.ts` и `tsconfig.json`):

```ts
import { Loop, Scope, Emitter, sweepScene } from '@n1ks/engine';
```

## Ядро

### `Loop` — игровой цикл

Один `requestAnimationFrame` на мир, фиксированный шаг симуляции, ограничение FPS, защита от «скачка»
после сворачивания окна, счётчик FPS.

```ts
const loop = new Loop({
  step: 1 / 20,                    // шаг симуляции, с
  fpsCap: () => settings.fpsCap,   // 0 — без ограничения
  simulate: () => !paused,         // тики идут, только пока не пауза; кадры рисуются всегда
});
loop.onTick((step) => world.tick(step));             // 20 раз в секунду
loop.onFrame((dt, now) => render(dt, loop.alpha));   // каждый кадр, после тиков
loop.onFps((fps) => hud.setFps(fps));                // раз в полсекунды
loop.start();
```

- `alpha` — доля следующего тика (0..1), чтобы движение между тиками было плавным.
- `maxDt` (0.1 с) — самый длинный кадр; `maxTicks` (8) — сколько тиков можно догнать за кадр.
- Планировщик и часы подменяются (`raf`, `caf`, `now`) — так цикл проверяется в тестах без браузера.

### `Scope` — время жизни

Всё, что создано внутри мира, регистрируется в его `Scope` и освобождается одним вызовом `dispose()` —
в обратном порядке, вложенные области первыми. Забытая подписка или таймер больше не переживает выход из мира.

```ts
const life = new Scope('мир');
life.listen(window, 'resize', onResize);       // снимется сама
life.timeout(() => warmShaders(), 1200);        // отменится сама
life.add(loop);                                 // любой объект с dispose()
life.add(() => hud.remove(), 'hud');            // или функция освобождения
const ui = life.child('интерфейс');             // вложенная область
const report = life.dispose();                  // { released, errors, ms }
```

Если ресурс регистрируется в уже освобождённой области (поздняя асинхронная загрузка), он освобождается сразу.
Ошибка одного ресурса не прерывает освобождение остальных — она попадает в отчёт.

### `Systems` — игра как набор систем

```ts
const systems = new Systems({ prof, simulating: () => !paused });
systems.add({ name: 'игрок', frame: (dt) => player.update(dt) });          // 'sim' — стоит на паузе
systems.add({ name: 'чанки', when: 'always', frame: () => chunks.update() }); // каждый кадр
systems.add({ name: 'рынок', tick: (step) => market.tick(step), dispose: () => market.free() });
loop.onFrame((dt, now) => systems.frame(dt, now));
loop.onTick((step) => systems.tick(step));
```

Порядок регистрации — порядок выполнения; каждая система сама попадает в профайлер; `dispose()` — в обратном порядке.

### `Profiler` — кадр по частям

```ts
const prof = new Profiler(); prof.enabled = debug;   // выключенный ничего не стоит
prof.measure('отрисовка', () => post.render());
prof.text();   // «отрисовка 2.7 мс (пик 5.2)» — среднее и пик за ~3 с
```

В OVERCLOCK — по F3 в отладочной панели.

### `Schedule` и сглаживание

```ts
const s = new Schedule();
s.every(0.1, () => sendPose());                       // 10 раз в секунду
s.every(1, () => sendSnapshot(), { on: () => isHost }); // пока условие ложно — ждёт
s.update(dt);                                          // остаток переносится, после паузы — без «пачки»
x = damp(x, target, 8, dt);                            // плавно к цели, одинаково при 30 и 144 FPS
yaw = dampAngle(yaw, targetYaw, 8, dt);                // по короткой дуге
```

### `Emitter` — события

```ts
const ev = new Emitter<{ built: { id: string }; sold: number }>();
life.add(ev.on('built', (b) => toast(b.id)));   // отписка — в Scope
ev.emit('built', { id: 'furnace' });
```

## Отрисовка

### Отрисовщик и окно

```ts
const renderer = createRenderer(canvas, { antialias: true, clearColor: 0x0b0908 }); // sRGB, тени PCF
renderer.setPixelRatio(pixelRatioFor(85));        // «разрешение рендера» 85% с учётом экрана, 0.25..3
fitView(renderer, camera, innerWidth, innerHeight, post); // размер, пропорции камеры, постобработка
warmup(renderer, scene, camera);                  // заранее собрать шейдеры скрытых объектов — без фризов
```

### `AutoQuality` — автоподбор графики

Игра задаёт лестницу уровней, движок по FPS решает, шагнуть ли вниз или вверх. После понижения повышать
нельзя 40 с (без «качелей»), вверх — только с запасом, выше `maxAuto` — только вручную.

```ts
const auto = new AutoQuality({ levels: 4, maxAuto: 2 });
const to = auto.step(dt, level, loop.fps, 50, !loading); // новый уровень или -1
```

### `GeoBuilder` — low-poly модели кодом

Коробки (с наклоном, скосом, фаской), конусы, цилиндры, трубы, «камни», корпуса по профилю. Каждая вершина
несёт цвет, UV с постоянной плотностью пикселей, координаты на грани (для фасок и швов) и класс материала.

```ts
setMaterialClassifier((hex) => myPalette(hex)); // палитра игры: цвет грани → класс материала шейдера
const geo = new GeoBuilder().box(0, 0, 0, 2, 1, 2, 0x7d858f).cyl(0, 1, 0, 0.3, 2, 0xc97b45).build();
```

### `InstancePool` — тысячи одинаковых объектов одним вызовом

```ts
const pool = new InstancePool(scene, geo, material);
const h = pool.add(matrix);   // растёт сам
pool.setState(h, 1);          // число-состояние экземпляра (атрибут iState) — шейдер оживляет объект
pool.remove(h);               // на место удалённого переезжает последний
```

### `PostFX` — постобработка «кино»

Уровень 1: ACES, свечение ярких мест, цветокоррекция с виньеткой, SMAA. Уровень 2: ещё затенение в углах (GTAO).
`setNight(0..1)` — ночью свечение сильнее, картинка синее.

### Вода — `makeWaterMaterial`

Стандартный материал three (свет, тени, туман, отражение неба) со своим шейдером: 6 направленных волн с острыми
гребнями и рябь, Френель (у горизонта — зеркало), глубина во впадинах и бирюза на гребнях, пена на вершинах.
Плоскость может быть одним квадом — волны целиком в шейдере.

```ts
const water = makeWaterMaterial({ deep: 0x0b3a5a, shallow: 0x2b9aa8, foam: 0.55, scale: 14 });
water.uniforms.uTime.value = t;   // каждый кадр
```

### Модели из Blender — `loadModel`

Blender → Файл → Экспорт → glTF 2.0 (.glb), «Применить модификаторы», +Y вверх. Материалы Principled BSDF
(цвет, металл, шероховатость, нормали, свечение) и анимации переносятся как есть.

```ts
const { root, animations } = await loadModel('models/crane.glb', { scale: 1 }); // кэш, тени, общие ресурсы
scene.add(root);
```

### Освобождение ресурсов видеокарты

- `disposeDeep(obj)` — убрать объект и освободить его геометрии, материалы и текстуры (каждую — один раз).
- `sweepScene(scene)` — «уборка» при выходе из мира: всё, что осталось в сцене, освобождается.
- `markShared(res)` — общий ресурс (материал, текстура, геометрия), который переживает смену мира: уборка его
  не трогает и при следующем входе он не загружается в видеокарту заново.
- `gpuMemory(renderer)` — сколько геометрий, текстур и программ держит видеокарта.

## Мир

### `ChunkStreamer` — подгрузка по чанкам

Игра говорит, **как** построить и освободить чанк, движок решает, **когда**: очередь от ближних к дальним
по кругу радиуса, бюджет времени на кадр (следующий чанк начинается, только если по скользящему среднему
успеет уложиться), выгрузка ушедших за радиус + запас.

```ts
const stream = new ChunkStreamer<Chunk>(32, { build: (cx, cz) => makeChunk(cx, cz), dispose: (c) => c.free() }, { radius: 8 });
stream.update(player.x, player.z, 5);  // каждый кадр, не больше 5 мс
stream.buildAround(x, z, 2);           // старт мира — сразу вокруг игрока
stream.rebuild(cx, cz);                // правка рельефа — пересобрать чанк на месте
```

## Ввод

```ts
const input = new Input(life, { accept: () => !paused, bindings: () => settings.keys });
input.down('KeyW'); input.action('jump'); input.axis('left', 'right'); // −1 / 0 / 1
input.lockPointer(canvas);   // «сырая» мышь без ускорения ОС, если браузер умеет
const pad = readGamepad();   // { lx, ly, rx, ry, lt, rt, buttons } с мёртвой зоной, или null
```

Зажатое сбрасывается само, когда окно теряет фокус или вкладка скрывается, — клавиши не «залипают».

## Звук

`SoundEngine` — AudioContext (запускается жестом игрока), шины громкости, банк сэмплов по манифесту, звук в мире
с затуханием и панорамой, зацикленные звуки. Игра наследует его и добавляет свой синтез и музыку.

```ts
class Sound extends SoundEngine { constructor() { super({ base: '/sfx/', samples: { click: ['click.ogg'] } }); } }
sound.unlock();                               // в обработчике клика
sound.setListener(cam.x, cam.z, yaw);
sound.play('chop', 0.8, { x: 10, z: 4 });     // тише и в нужную сторону; дальше 40 м — не играет
const engine = sound.loopCtl('engine'); engine.set(0.5, 1.3); engine.stop();
```

**Шины** (0.6): кроме «эффектов» можно завести сколько угодно именованных шин — у каждой своя громкость, все идут
в общую. Последний аргумент `play` / `loop` / `loopCtl` — шина.

```ts
sound.play('ui_click', 0.5, undefined, 1, 'ui');   // в шину «интерфейс»
sound.setBus('ui', settings.volUi);                // громкость шины (плавно, без щелчков)
const out = sound.bus('ambience');                 // GainNode — подключить свой синтез (ветер, костёр)
```

## Сохранения

`Store` — записи с `id` в IndexedDB и **резервные копии**: при записи предыдущая версия откладывается
(не чаще раза в `backupEveryMin` минут, хранятся последние `backups`), запись можно откатить к копии.
Старые базы без копий дополняются без потери данных.

```ts
const worlds = new Store<World>('overclock', 'worlds', { backups: 5, backupEveryMin: 10 });
await worlds.put(world);
const copies = await worlds.backups(world.id);   // новые первыми: { key, t, v }
await worlds.restore(world.id, copies[1].key);    // текущее тоже уходит в копии — можно передумать
downloadJSON('world.json', world);                // выгрузить в файл
```

## Сеть

```ts
const api = createApi({ base: 'https://example.com/api', headers: () => ({ authorization: 'Bearer ' + token }) });
const me = await api<Account>('/login', 'POST', { name, pass });   // ошибка сервера → Error с его текстом
const { s, hello } = await JsonSocket.open<Hello>(wsUrl);          // ждёт { t: 'hello' }, таймаут 15 с
s.listen((m) => handle(m));          // сообщения, пришедшие раньше, — по порядку
s.send({ t: 'pos', p });
s.onClose = (why) => toast(why);     // причина от сервера ({ t: 'kick', why }) или «связь потеряна»
```

## Эффекты

### `GlyphRenderer` — картинка из символов

Сцена рисуется на обычном Canvas2D (один пиксель — одна ячейка), а WebGL2 превращает яркость каждой ячейки в
символ (латиница, кириллица, греческий, математика, рамки — по «плотности чернил»), с мерцанием и мягким свечением.
На нём сделано интро OVERCLOCK 0.23 (глаз, планета Guloxy, древо репозиториев).

```ts
const g = new GlyphRenderer(canvas, { cell: 12 });
g.resize(innerWidth, innerHeight);
g.ctx.fillStyle = '#fff'; g.ctx.fillRect(0, 0, g.cols, g.rows / 2);   // рисуем в ячейках
g.glow = 0.35; g.flicker = 0.35;
g.render(t);
g.dispose();
```

## Интерфейс

- `el(tag, cls, html)` — построитель элементов.
- `cipherEl(text)` — текст-«шифр», каждую секунду перешифровывается (так подписаны версии OVERCLOCK).
- `installNativeGuards()` — никаких браузерных плашек поверх игры: свои подсказки вместо `title`, свои окна вместо
  `alert/confirm`, свой выпадающий список вместо `<select>`, выключены контекстное меню, перетаскивание картинок,
  автозаполнение и горячие клавиши браузера.
- `uiAlert`, `uiConfirm`, `uiChoose` — окна сообщения, подтверждения и выбора из списка (промисы).
- Выпадающий список (0.6) всплывает поверх всего (не обрезается прокручиваемой панелью), у нижнего края
  раскрывается вверх и учитывает CSS `zoom` предков.

## Пример

`engine/examples/empty/` — «пустая игра» на движке: цикл, Scope, события, перезапуск мира без утечек.
Открыть: `npm run dev` → <http://127.0.0.1:5173/engine/examples/empty/>.

## Тесты

`node tools/engine-test.mjs` — 51 проверка без браузера: цикл на подменённых часах, Scope, события, уборка,
автоподбор качества, пул экземпляров, GeoBuilder и палитра, прогрев шейдеров, подгрузка чанков, геймпад,
расписание и сглаживание, системы и профайлер.

В браузере, на самой игре: `tools/scn-input.mjs` (клавиши, фокус, пауза, геймпад), `tools/scn-audio.mjs`
(звук в мире, шины), `tools/scn-saves.mjs` (копии, откат, миграция старой базы), `tools/scn-switch.mjs`
(смена мира без утечек), `tools/mp-test.mjs` (мультиплеер).

## План

1. **Ядро** — цикл, время жизни, события, уборка видеокарты. ✓ 0.1
2. **Отрисовка** — отрисовщик, окно, автоподбор графики, прогрев шейдеров, пулы экземпляров, `GeoBuilder`, постобработка, общие ресурсы. ✓ 0.2
3. **Мир** — подгрузка чанков с бюджетом кадра. ✓ 0.3
4. **Ввод, звук, сохранения, сеть, интерфейс** — геймпад, резервные копии миров. ✓ 0.3
5. **Системы игры** — `game.ts` распадается на системы, подключаемые к движку (начато в 0.4: кадр игры — 12 систем); OVERCLOCK — «контент поверх движка».
6. **Инструменты** — профайлер кадра ✓ 0.4; тест-сценарии, сборка для ПК и сайта.

© 2026 N1ks Studio.
