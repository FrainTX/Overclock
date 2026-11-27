// @mod {"id":"windmill","name":"Мельница","version":"1.0","author":"N1ks Studio","description":"Пример JS-мода: деревянная мельница-генератор с крутящимися крыльями и событие раз в игровой день."}
// JS-мод — это ES-модуль с одной функцией по умолчанию. Игра вызывает её до сборки таблиц и передаёт api.
// Модель строится из коробок и цилиндров: g.box(x, y, z, ширина, высота, глубина, цвет, опции), y — низ детали.
export default function (api) {
  const WOOD = 0x8a5c36, DARK = 0x6b4426, SAIL = 0xe2d6b8, STONE = 0x8d8a86;
  api.addBuilding({
    id: 'wm_windmill', name: 'Деревянная мельница', cat: 'power', kind: 'wind', size: [2, 2], height: 6.2, price: 450, kw: 6, hp: 300,
    desc: 'Крылья крутит ветер: до 6 кВт, больше в ветреную погоду. Ставится вплотную к машинам или к столбу.',
    craft: [['plank', 20], ['wood', 10], ['iron_rod', 2]],
    model: (g) => {
      g.box(0, 0, 0, 1.96, 0.3, 1.96, STONE);                               // каменный цоколь
      g.box(0, 0.3, 0, 1.5, 3.4, 1.5, WOOD, { taper: 0.72 });                // башня-«шатёр»
      for (let i = 0; i < 5; i++) g.box(0, 0.5 + i * 0.7, 0.76 - i * 0.05, 1.42 - i * 0.1, 0.05, 0.04, DARK); // обшивка
      g.box(0, 0.3, 0.76, 0.5, 1.0, 0.04, DARK);                              // дверь
      g.box(0, 3.7, 0, 1.3, 0.9, 1.3, DARK);                                  // поворотная голова
      g.box(0, 4.6, 0, 1.45, 0.12, 1.45, WOOD);                               // крыша
      g.cyl(0, 4.15, 0.75, 0.08, 0.35, 0x3a3c42, 8, 'z');                     // ось крыльев
    },
    // крылья: отдельная деталь, которая вращается вокруг оси z
    spin: {
      geo: api.model((g) => {
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          g.box(Math.sin(a) * 1.25, -0.06 + Math.cos(a) * 1.25 - 0.06, 0, 0.12, 0.12, 0.06, DARK, { cy: true });
          g.box(Math.sin(a) * 1.3, Math.cos(a) * 1.3, 0, i % 2 ? 2.4 : 0.42, i % 2 ? 0.42 : 2.4, 0.04, SAIL, { cy: true });
        }
        g.cyl(0, 0, 0, 0.16, 0.2, DARK, 10, 'z');
      }),
      at: [0, 4.15, 0.95], axis: 'z', speed: 1.6,
    },
  });
  api.addResearch({ id: 'wm_research', name: 'Ветряные мельницы', desc: 'Дешёвый ток из ветра для первых машин.', money: 400, sci: { basic: 8 }, req: [], buildings: ['wm_windmill'] });
  api.addWiki({ id: 'wm_wiki', title: 'Мельница (мод)', lead: 'Пример JS-мода.', icon: ['bld', 'wm_windmill'], text: '<p>Деревянная мельница даёт до 6 кВт. Это пример мода с моделью, вращающейся деталью и событием onTick.</p>' });

  // событие: раз в игровой день — сообщение игроку
  let lastDay = -1;
  api.onTick((ctx) => {
    if (ctx.day === lastDay) return;
    if (lastDay >= 0) ctx.toast(`Мод «Мельница»: наступил день ${ctx.day}. Мельниц на заводе: ${ctx.buildings().filter((b) => b.id === 'wm_windmill').length}`);
    lastDay = ctx.day;
  });
  api.log('загружен');
}
