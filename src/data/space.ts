// © 2026 N1ks Studio. OVERCLOCK — исходный код открыт для просмотра, все права защищены. Лицензия: LICENSE.md
// Космическая программа (0.20): миссии Центра управления полётами. Только данные.
// ЦУП принимает груз миссии (конвейером или вручную), стартует со стартового стола рядом, ждёт полёт и выдаёт
// награду: предметы — в выход ЦУП, разовые бонусы — навсегда для мира (флаг sp_<id>), орбитальная станция — ток.
import type { Bonus } from './research';

export interface Mission {
  id: string; name: string; desc: string;
  /** исследование, без которого миссия закрыта */ req: string;
  payload: Record<string, number>;
  /** время полёта, с (после старта) */ flight: number;
  reward: Record<string, number>;
  /** разовая миссия: бонус навсегда (повторить нельзя) */ once?: Bonus;
  /** ток с орбиты, кВт (разовая миссия) */ beam?: number;
}

export const MISSIONS: Mission[] = [
  { id: 'comsat', name: 'Спутник связи', desc: 'Ретранслятор на геостационарной орбите: связь со всеми городами сразу.', req: 'launch', payload: { rocket: 1, satellite: 1, rocket_fuel: 10 }, flight: 45, reward: { orbital_data: 8 }, once: { priceMul: 0.03 } },
  { id: 'weather', name: 'Метеоспутник', desc: 'Облака сверху: ветер и солнце предсказуемы — станции работают ровнее.', req: 'eco_cl2', payload: { rocket: 1, satellite: 1, rocket_fuel: 8 }, flight: 45, reward: { orbital_data: 8 }, once: { genBoost: 0.03 } },
  { id: 'nav', name: 'Навигационная группировка', desc: 'Три спутника на средней орбите: точное место для каждой машины и курьера.', req: 'deep_nv2', payload: { rocket: 3, satellite: 3, rocket_fuel: 30 }, flight: 90, reward: { orbital_data: 20 }, once: { speed: 0.08 } },
  { id: 'telescope', name: 'Орбитальный телескоп', desc: 'Над атмосферой видно край Вселенной.', req: 'deep_oi3', payload: { rocket: 1, satellite: 1, telescope: 2, rocket_fuel: 12 }, flight: 60, reward: { orbital_data: 30 }, once: { labSpeed: 0.15 } },
  { id: 'flyby', name: 'Облёт Луны', desc: 'Зонд фотографирует обратную сторону и выбирает место посадки.', req: 'deep_mn0', payload: { rocket: 1, space_probe: 1, rocket_fuel: 14 }, flight: 90, reward: { orbital_data: 15, planet_samples: 2 } },
  { id: 'landing', name: 'Высадка на Луну', desc: 'Посадочный модуль и экипаж: первые образцы и место для базы.', req: 'deep_mn3', payload: { rocket: 2, orbital_module: 1, space_probe: 1, rocket_fuel: 30 }, flight: 150, reward: { lunar_regolith: 40, planet_samples: 8 }, once: { megaCut: 0.02 } },
  { id: 'lunar_base', name: 'Снабжение лунной базы', desc: 'Рейс с едой и модулем; обратно — реголит и гелий-3. Можно повторять.', req: 'deep_mn4', payload: { rocket: 1, orbital_module: 1, space_food: 10, rocket_fuel: 20 }, flight: 120, reward: { lunar_regolith: 60, he3: 6 } },
  { id: 'he3', name: 'Танкер гелия-3', desc: 'Комбайн базы просеял тонны реголита — забираем гелий-3 для синтеза. Можно повторять.', req: 'deep_mn7', payload: { rocket: 1, fuel_tank: 2, rocket_fuel: 25 }, flight: 120, reward: { he3: 24 } },
  { id: 'asteroid', name: 'Захват астероида', desc: 'Буксир уводит металлический астероид на лунную орбиту и режет его. Можно повторять.', req: 'deep_as1', payload: { rocket: 2, space_probe: 1, rocket_engine: 2, rocket_fuel: 40 }, flight: 180, reward: { asteroid_ore: 60, platinum: 10 } },
  { id: 'mars', name: 'Экспедиция на Марс', desc: 'Полгода пути, посадка, база: топливо из атмосферы и образцы.', req: 'deep_mr2', payload: { rocket: 3, orbital_module: 2, space_probe: 1, space_food: 30, rocket_fuel: 60 }, flight: 240, reward: { planet_samples: 30, orbital_data: 40 }, once: { megaCut: 0.03, labSpeed: 0.1 } },
  { id: 'jupiter', name: 'Зонд к Юпитеру', desc: 'Гравитационный манёвр у Венеры и Земли — и к газовому гиганту.', req: 'deep_op1', payload: { rocket: 1, space_probe: 2, rtg: 2, rocket_fuel: 20 }, flight: 200, reward: { orbital_data: 60, planet_samples: 10 }, once: { labSpeed: 0.1 } },
  { id: 'solar', name: 'Орбитальная солнечная станция', desc: 'Панели на орбите светят круглые сутки и шлют ток лучом на ректенну ЦУП: +800 кВт в его сеть.', req: 'grid_rn11', payload: { rocket: 4, solar_array: 12, satellite: 2, rocket_fuel: 40 }, flight: 120, reward: { orbital_data: 10 }, beam: 800 },
  { id: 'interstellar', name: 'Межзвёздный зонд', desc: 'Аппарат на солнечном парусе покидает Солнечную систему. Ваш завод известен всей Земле.', req: 'deep_op4', payload: { rocket: 2, space_probe: 3, rtg: 4, rocket_fuel: 60 }, flight: 300, reward: { orbital_data: 100 }, once: { machineSpeed: 0.05, priceMul: 0.05 } },
];
export const MISSION_BY_ID: Record<string, Mission> = Object.fromEntries(MISSIONS.map((m) => [m.id, m]));
/** Обратный отсчёт перед стартом, с. */
export const COUNTDOWN = 10;
/** Стартовый стол должен стоять не дальше, клеток. */
export const PAD_RANGE = 90;
