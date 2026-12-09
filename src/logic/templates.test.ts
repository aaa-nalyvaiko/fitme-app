import { describe, expect, it } from 'vitest';
import { differsFrom, exerciseIdsOf, moveId, templateAdherence, toggleId } from './templates';
import type { Workout } from '../model/types';

const w = (ids: string[], extra: Partial<Workout> = {}): Workout => ({
  id: Math.random().toString(36), date: '2026-12-01', title: 'Верх', note: '', startedAt: '',
  entries: ids.map((x, i) => ({ id: `${x}${i}`, exerciseId: x, note: '', sets: [] })),
  ...extra,
});

describe('templates', () => {
  it('состав без повторов в порядке тренировки', () => {
    expect(exerciseIdsOf(w(['A', 'B', 'A']))).toEqual(['A', 'B']);
  });

  it('изменение порядка или состава считается отличием', () => {
    expect(differsFrom(w(['A', 'B']), { exerciseIds: ['A', 'B'] })).toBe(false);
    expect(differsFrom(w(['B', 'A']), { exerciseIds: ['A', 'B'] })).toBe(true);
    expect(differsFrom(w(['A']), { exerciseIds: ['A', 'B'] })).toBe(true);
  });

  it('метрика учитывает только завершённые тренировки по шаблону', () => {
    const ref = { id: 't', name: 'Верх А', exerciseIds: ['A', 'B'] };
    const list = [
      w(['A', 'B'], { finishedAt: 'x', template: ref }),
      w(['A', 'C'], { finishedAt: 'x', template: ref }),
      w(['A', 'B'], { template: ref, status: 'planned' }),
      w(['A', 'B'], { finishedAt: 'x' }),
    ];
    expect(templateAdherence(list)).toEqual({ total: 2, unchanged: 1 });
  });

  it('toggle и перемещение', () => {
    expect(toggleId(['A'], 'B')).toEqual(['A', 'B']);
    expect(toggleId(['A', 'B'], 'A')).toEqual(['B']);
    expect(moveId(['A', 'B', 'C'], 0, 1)).toEqual(['B', 'A', 'C']);
    expect(moveId(['A', 'B'], 0, -1)).toEqual(['A', 'B']);
  });
});
