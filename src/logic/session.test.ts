import { describe, expect, it } from 'vitest';
import { addSetHere, ensureLive, beginSet, endRest, endSet, nextPosition, saveSet, skipExercise, startWorkout } from './session';
import type { Exercise, Workout } from '../model/types';

const ex = (id: string, restSec?: number): Exercise => ({
  id, name: id, zone: 'Верх', muscles: [], equipment: 'Блок', twoDumbbells: false,
  repMin: 10, repMax: 12, step: 5, technique: '', archived: false, restSec,
});
const set = (i: string, done = false) => ({ id: i, weight: 25, reps: 10, warmup: false, done, edits: 0 });
const plan = (): Workout => ({
  id: 'w', date: '2026-11-29', title: 'Верх', note: '', startedAt: '', status: 'planned',
  entries: [
    { id: 'a', exerciseId: 'A', note: '', sets: [set('a1'), set('a2')] },
    { id: 'b', exerciseId: 'B', note: '', sets: [set('b1')] },
  ],
});
const exs = [ex('A', 60), ex('B')];

describe('session', () => {
  it('старт ставит на первый подход', () => {
    const w = startWorkout(plan());
    expect(w.status).toBe('active');
    expect(w.live).toMatchObject({ entryIdx: 0, setIdx: 0, phase: 'ready' });
  });

  it('подход → повторы → отдых → следующий подход', () => {
    let w = startWorkout(plan());
    w = beginSet(w);
    w = endSet(w, true);
    expect(w.live!.phase).toBe('reps');
    w = saveSet(w, 25, 12, true, exs);
    expect(w.entries[0].sets[0]).toMatchObject({ done: true, reps: 12, edits: 1 });
    expect(w.live).toMatchObject({ phase: 'rest', entryIdx: 0, setIdx: 1, restTotal: 60 });
    w = endRest(w);
    expect(w.live).toMatchObject({ phase: 'ready', entryIdx: 0, setIdx: 1 });
    expect(w.entries[0].sets[0].restSec).toBeTypeOf('number');
  });

  it('после последнего подхода упражнения — следующее упражнение, в конце — done', () => {
    let w = startWorkout(plan());
    w = saveSet(endSet(w, false), 25, 10, false, exs);
    w = saveSet(endSet(endRest(w), false), 25, 10, false, exs);
    expect(w.live).toMatchObject({ phase: 'rest', entryIdx: 1, setIdx: 0 });
    w = saveSet(endSet(endRest(w), false), 25, 10, false, exs);
    expect(w.live!.phase).toBe('done');
    expect(ensureLive(w)).toBe(w); // без бесконечного цикла перерисовок
  });

  it('пропуск упражнения и возврат к пропущенному', () => {
    let w = skipExercise(startWorkout(plan()));
    expect(w.live).toMatchObject({ entryIdx: 1, setIdx: 0 });
    w = saveSet(endSet(w, false), 25, 10, false, exs);
    expect(w.live).toMatchObject({ phase: 'rest', entryIdx: 0, setIdx: 0 });
  });

  it('добавить подход', () => {
    const w = addSetHere(startWorkout(plan()), 'x');
    expect(w.entries[0].sets).toHaveLength(3);
    expect(w.live).toMatchObject({ entryIdx: 0, setIdx: 2 });
  });

  it('nextPosition = null, когда всё сделано', () => {
    const w = plan();
    w.entries.forEach((e) => e.sets.forEach((s) => (s.done = true)));
    expect(nextPosition(w, null)).toBeNull();
  });
});
