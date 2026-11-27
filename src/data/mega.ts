// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Финальный мегапроект: ускоритель «Оверклок». Пять стадий, каждая требует партию товаров.
export interface MegaStage { name: string; desc: string; need: Record<string, number>; /** ключевое исследование вкладки «Финал», без него стадия закрыта */ key: string }
export const MEGA_STAGES: MegaStage[] = [
  { name: 'Фундамент', desc: 'Бетонное основание и опорное кольцо ускорителя.', need: { stone_brick: 1500, steel_ingot: 400, frame: 120 }, key: 'f_s1' },
  { name: 'Каркас', desc: 'Стальной каркас башни и кольцевой тоннель.', need: { steel_ingot: 1200, frame: 300, mechanism: 150, iron_plate: 1000 }, key: 'f_s2' },
  { name: 'Энергосистема', desc: 'Магниты кольца, моторы насосов и накопители.', need: { coil: 600, motor: 250, battery_cell: 300, copper_wire: 1500 }, key: 'f_s3' },
  { name: 'Электроника', desc: 'Управляющие процессоры и роботы сборки.', need: { processor: 300, circuit: 800, robot_arm: 80, solar_cell: 200 }, key: 'f_s4' },
  { name: 'Ядро', desc: 'Сверхпроводящее ядро и запуск. После этого — победа!', need: { superconductor: 250, fuel_rod: 60, plasma_cell: 150 }, key: 'f_s5' },
];
/** Множитель объёмов по сложности. */
export const MEGA_MUL: Record<string, number> = { peaceful: 0.5, normal: 1, custom: 1, hard: 1.3, hardcore: 1.6 };
