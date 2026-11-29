import { describe, expect, it } from 'vitest';
import { compare, e1rm, metrics, recommend } from './progress';
import type { Exercise, Workout, WorkoutEntry } from '../model/types';

const ex: Exercise = {
  id: 'lat', name: 'Тяга вертикального блока', zone: 'Верх', muscles: ['Широчайшие'], equipment: 'Блок',
  twoDumbbells: false, repMin: 10, repMax: 12, step: 5, technique: '', archived: false,
};
const bw: Exercise = { ...ex, id: 'push', equipment: 'Свой вес', repMin: null, repMax: null, step: null };
const db: Exercise = { ...ex, id: 'raise', equipment: 'Гантели', twoDumbbells: true, step: 1 };

let n = 0;
const entry = (exerciseId: string, sets: [number | null, number, boolean?][]): WorkoutEntry => ({
  id: `e${n++}`, exerciseId, note: '',
  sets: sets.map(([weight, reps, warmup], i) => ({ id: `s${n}-${i}`, weight, reps, warmup: !!warmup, done: true, edits: 0 })),
});
const workout = (date: string, entries: WorkoutEntry[]): Workout => ({
  id: date, date, title: 'Верх', note: '', entries, startedAt: date + 'T10:00:00Z', finishedAt: date + 'T11:00:00Z',
});

describe('metrics', () => {
  it('e1RM по Эпли', () => expect(e1rm(30, 10)).toBeCloseTo(40));
  it('разминка не считается', () => {
    const m = metrics(entry('lat', [[10, 15, true], [25, 12]]), ex)!;
    expect(m.volume).toBe(300);
    expect(m.sets).toBe(1);
  });
  it('две гантели удваивают нагрузку', () => {
    expect(metrics(entry('raise', [[5, 10]]), db)!.volume).toBe(100);
  });
  it('свой вес — по повторам', () => {
    const m = metrics(entry('push', [[null, 7], [null, 5]]), bw)!;
    expect(m).toMatchObject({ volume: 12, best: 7, repsBased: true });
  });
});

describe('verdict', () => {
  it('тот же вес, больше повторов → прогресс', () => {
    const a = entry('lat', [[25, 10], [25, 10], [25, 8]]);
    const b = entry('lat', [[25, 10], [25, 10], [25, 10]]);
    const ws = [workout('2026-11-01', [a]), workout('2026-11-04', [b])];
    expect(compare(ws, ws[1], b, ex).verdict).toBe('progress');
  });
  it('объём вверх, максимум вниз → стабильно', () => {
    const a = entry('lat', [[30, 10]]);
    const b = entry('lat', [[25, 10], [25, 10]]);
    const ws = [workout('2026-11-01', [a]), workout('2026-11-04', [b])];
    expect(compare(ws, ws[1], b, ex).verdict).toBe('stable');
  });
  it('регресс при более позднем порядке смягчается', () => {
    const a = entry('lat', [[25, 12]]);
    const other = entry('push', [[null, 5]]);
    const b = entry('lat', [[25, 10]]);
    const ws = [workout('2026-11-01', [a]), workout('2026-11-04', [other, b])];
    const c = compare(ws, ws[1], b, ex);
    expect(c.verdict).toBe('stable');
    expect(c.softened).toBe(true);
    expect(c.orderShift).toEqual({ now: 2, before: 1 });
  });
  it('первый раз', () => {
    const a = entry('lat', [[25, 12]]);
    const ws = [workout('2026-11-01', [a])];
    expect(compare(ws, ws[0], a, ex).verdict).toBe('first');
  });
});

describe('recommend', () => {
  it('все на верхней границе → +шаг', () => {
    expect(recommend(entry('lat', [[25, 12], [25, 12]]), ex)).toMatchObject({ kind: 'increase', weight: 30 });
  });
  it('в диапазоне → держать', () => {
    expect(recommend(entry('lat', [[25, 12], [25, 10]]), ex)!.kind).toBe('hold');
  });
  it('большинство ниже границы → −шаг', () => {
    expect(recommend(entry('lat', [[25, 8], [25, 8], [25, 10]]), ex)).toMatchObject({ kind: 'decrease', weight: 20 });
  });
});
