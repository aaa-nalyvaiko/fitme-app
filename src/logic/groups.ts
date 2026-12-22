import type { Exercise } from '../model/types';

/** Крупные группы для списков: 18 мышц — слишком дробно для аккордеона */
const GROUPS: [string, string[]][] = [
  ['Ягодицы', ['Ягодицы: большая', 'Ягодицы: средняя']],
  ['Ноги', ['Бицепс бедра', 'Квадрицепс', 'Приводящие', 'Икры']],
  ['Спина', ['Широчайшие', 'Середина спины', 'Нижняя трапеция', 'Разгибатели спины']],
  ['Грудь', ['Грудь']],
  ['Плечи', ['Передняя дельта', 'Средняя дельта', 'Задняя дельта', 'Ротаторы']],
  ['Руки', ['Бицепс', 'Трицепс']],
  ['Пресс', ['Пресс']],
];
const OTHER = 'Другое';

/** Группа по основной мышце — первой в списке, чтобы упражнение не дублировалось */
export function groupOf(e: Exercise): string {
  const main = e.muscles[0];
  return GROUPS.find(([, ms]) => ms.includes(main))?.[0] ?? (e.zone === 'Пресс' ? 'Пресс' : OTHER);
}

/** Непустые группы в постоянном порядке, внутри — по алфавиту */
export function groupExercises(list: Exercise[]): { name: string; items: Exercise[] }[] {
  return [...GROUPS.map(([n]) => n), OTHER]
    .map((name) => ({
      name,
      items: list.filter((e) => groupOf(e) === name).sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    }))
    .filter((g) => g.items.length);
}

/** Сначала избранные, внутри каждой части порядок сохраняется */
export const favoritesFirst = <T extends { favorite?: boolean }>(list: T[]): T[] => [
  ...list.filter((x) => x.favorite),
  ...list.filter((x) => !x.favorite),
];
