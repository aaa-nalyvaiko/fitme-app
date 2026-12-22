import { describe, expect, it, vi } from 'vitest';
import { addSetHere, ensureLive, beginSet, endRest, endSet, endSide, nextPosition, saveSet, skipExercise, startWorkout, switchTarget, SWITCH_SEC } from './session';
import { isPerSide } from './sides';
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

describe('сет', () => {
  const superset = (): Workout => ({
    ...plan(),
    entries: [
      { id: 'a', exerciseId: 'A', note: '', superset: 's', sets: [{ ...set('aw'), warmup: true }, set('a1'), set('a2'), set('a3')] },
      { id: 'b', exerciseId: 'B', note: '', superset: 's', sets: [set('b1'), set('b2')] },
      { id: 'c', exerciseId: 'C', note: '', sets: [set('c1')] },
    ],
  });
  const doSet = (w: Workout) => saveSet(endSet(w.live!.phase === 'set' ? w : beginSet(w), true), 25, 10, false, exs);
  const at = (w: Workout) => w.entries[w.live!.entryIdx].sets[w.live!.setIdx].id;

  it('разминка отдельно, дальше круги А1 Б1 → отдых → А2 Б2 → отдых → А3, потом следующее упражнение', () => {
    let w = startWorkout(superset());
    const log: string[] = [];
    for (let k = 0; k < 7; k++) {
      const id = at(w);
      w = doSet(w);
      if (w.live!.phase === 'done') {
        log.push(`${id} конец`);
        break;
      }
      log.push(`${id} ${w.live!.switching ? 'смена' : `отдых ${w.live!.restTotal}`}`);
      w = endRest(w);
    }
    expect(log).toEqual(['aw отдых 90', 'a1 смена', 'b1 отдых 90', 'a2 смена', 'b2 отдых 90', 'a3 отдых 90', 'c1 конец']);
  });

  it('после смены подход стартует сам, после отдыха — ждёт', () => {
    let w = endRest(doSet(startWorkout(superset()))); // разминка
    expect(w.live!.phase).toBe('ready');
    expect(switchTarget(w)).toEqual({ entryIdx: 1, setIdx: 0 });
    w = doSet(w);
    expect(w.live).toMatchObject({ phase: 'rest', switching: true, restTotal: SWITCH_SEC, entryIdx: 1 });
    w = endRest(w);
    expect(w.live).toMatchObject({ phase: 'set', entryIdx: 1, setIdx: 0 });
    expect(switchTarget(w)).toBeNull();
    w = endRest(doSet(w));
    expect(w.live).toMatchObject({ phase: 'ready', entryIdx: 0, setIdx: 2 });
    expect(w.live!.switching).toBeUndefined();
  });

  it('30 секунд идут с конца подхода: долгий ввод повторов — следующий подход сразу', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime('2026-12-22T10:00:00Z');
      const w = endSet(beginSet(endRest(doSet(startWorkout(superset())))), true);
      vi.setSystemTime('2026-12-22T10:00:12Z');
      expect(saveSet(w, 25, 10, false, exs).live).toMatchObject({ phase: 'rest', phaseStartedAt: '2026-12-22T10:00:00.000Z' });
      vi.setSystemTime('2026-12-22T10:00:41Z');
      const late = saveSet(w, 25, 10, false, exs);
      expect(late.live).toMatchObject({ phase: 'set', entryIdx: 1, phaseStartedAt: '2026-12-22T10:00:41.000Z' });
      expect(late.entries[0].sets[1].restSec).toBe(41);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('стороны', () => {
  const sided = [{ ...ex('A', 60), perSide: true, sideRestSec: 20 }, { ...ex('B'), perSide: true }];

  it('сторона 1 → пауза → сторона 2 стартует сама → один ввод повторов', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime('2026-12-22T10:00:00Z');
      let w = beginSet(startWorkout(plan()), sided);
      expect(w.live).toMatchObject({ phase: 'set', side: 1 });
      vi.setSystemTime('2026-12-22T10:00:40Z');
      w = endSide(w, sided);
      expect(w.live).toMatchObject({ phase: 'rest', side: 2, restTotal: 20, entryIdx: 0, setIdx: 0 });
      expect(ensureLive(w)).toBe(w);
      vi.setSystemTime('2026-12-22T10:01:00Z');
      w = endRest(w, sided);
      expect(w.live).toMatchObject({ phase: 'set', side: 2 });
      vi.setSystemTime('2026-12-22T10:01:35Z');
      w = endSet(w, true);
      expect(w.live).toMatchObject({ phase: 'reps' });
      expect(w.live!.side).toBeUndefined();
      expect(w.entries[0].sets[0].durationSec).toBe(75); // обе стороны без паузы
      w = saveSet(w, 25, 10, false, sided);
      expect(w.live).toMatchObject({ phase: 'rest', restTotal: 60, setIdx: 1 });
      expect(w.live!.side).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('в сете следующий подход тоже начинается с первой стороны', () => {
    const p = plan();
    const w0 = startWorkout({ ...p, entries: p.entries.map((e) => ({ ...e, superset: 's' })) });
    const w = saveSet(endSet(endRest(endSide(beginSet(w0, sided), sided), sided), true), 25, 10, false, sided);
    expect(w.live).toMatchObject({ switching: true, entryIdx: 1 });
    expect(endRest(w, sided).live).toMatchObject({ phase: 'set', side: 1, entryIdx: 1 });
  });

  it('пауза 0 — сразу вторая сторона', () => {
    const zero = [{ ...sided[0], sideRestSec: 0 }];
    expect(endSide(beginSet(startWorkout(plan()), zero), zero).live).toMatchObject({ phase: 'set', side: 2 });
  });

  it('определяется по названию, настройка важнее', () => {
    const yes = ['Болгарские выпады', 'Румынская тяга на одну ногу', 'Румынка на одной ноге', 'Разведения на заднюю дельту в кроссовере по одной руке', 'Кикбеки в кроссовере'];
    expect(yes.filter((name) => !isPerSide({ name }))).toEqual([]);
    expect(['Румынская тяга', 'Жим лёжа в Смите', 'Махи на среднюю дельту'].filter((name) => isPerSide({ name }))).toEqual([]);
    expect(isPerSide({ name: 'Болгарские выпады', perSide: false })).toBe(false);
  });
});
