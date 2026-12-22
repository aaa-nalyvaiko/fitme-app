import { describe, expect, it } from 'vitest';
import { MUSCLES, SEED_EXERCISES } from '../data/exercises';
import type { Exercise } from '../model/types';
import { favoritesFirst, groupExercises, groupOf } from './groups';

const ex = (name: string, muscles: string[], zone: Exercise['zone'] = 'Верх') => ({ ...SEED_EXERCISES[0], id: name, name, muscles, zone });

describe('группы упражнений', () => {
  it('у каждой мышцы из справочника есть группа', () => {
    expect(MUSCLES.filter((m) => groupOf(ex('x', [m])) === 'Другое')).toEqual([]);
  });
  it('группа — по первой мышце, без мышц — «Пресс» по зоне или «Другое»', () => {
    expect(groupOf(ex('Румынская тяга', ['Бицепс бедра', 'Ягодицы: большая'], 'Низ'))).toBe('Ноги');
    expect(groupOf(ex('Гиперэкстензия', ['Разгибатели спины', 'Ягодицы: большая'], 'Низ'))).toBe('Спина');
    expect(groupOf(ex('Планка', [], 'Пресс'))).toBe('Пресс');
    expect(groupOf(ex('Новое', []))).toBe('Другое');
  });
  it('ни одно упражнение не теряется и не дублируется', () => {
    const ids = groupExercises(SEED_EXERCISES).flatMap((g) => g.items.map((e) => e.id));
    expect(ids).toHaveLength(SEED_EXERCISES.length);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('избранные сверху, порядок внутри не меняется', () => {
    const l = [{ id: 1 }, { id: 2, favorite: true }, { id: 3, favorite: false }, { id: 4, favorite: true }];
    expect(favoritesFirst(l).map((x) => x.id)).toEqual([2, 4, 1, 3]);
  });
});
