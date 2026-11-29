// Процесс тренировки: машина состояний «готов → подход → повторы → отдых → готов…».
// Чистые функции над Workout, таймеры считаются от меток времени (переживают сворачивание и перезагрузку).
import type { Exercise, LiveState, Workout, WorkoutSet } from '../model/types';

export const DEFAULT_REST = 90;

const now = () => new Date().toISOString();
const secSince = (iso: string, at = Date.now()) => Math.max(0, Math.round((at - new Date(iso).getTime()) / 1000));

export function restOf(ex: Exercise | undefined): number {
  return ex?.restSec ?? DEFAULT_REST;
}

/** Первая невыполненная позиция: сначала дальше по текущему упражнению, потом следующие, потом пропущенные выше */
export function nextPosition(w: Workout, from: { entryIdx: number; setIdx: number } | null): { entryIdx: number; setIdx: number } | null {
  const n = w.entries.length;
  if (!n) return null;
  const start = from ? from.entryIdx : 0;
  for (let k = 0; k < n; k++) {
    const ei = (start + k) % n;
    const si = w.entries[ei].sets.findIndex((s) => !s.done);
    if (si >= 0) return { entryIdx: ei, setIdx: si };
  }
  return null;
}

function withLive(w: Workout, live: LiveState): Workout {
  return { ...w, live };
}

function patchSet(w: Workout, ei: number, si: number, patch: Partial<WorkoutSet>): Workout {
  return {
    ...w,
    entries: w.entries.map((e, i) => (i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j !== si ? s : { ...s, ...patch })) })),
  };
}

/** План → процесс */
export function startWorkout(w: Workout): Workout {
  const pos = nextPosition(w, null) ?? { entryIdx: 0, setIdx: 0 };
  return withLive({ ...w, status: 'active', startedAt: now() }, { ...pos, phase: 'ready', phaseStartedAt: now() });
}

/** Гарантирует корректное live-состояние (для старых или отредактированных в «Обзоре» тренировок) */
export function ensureLive(w: Workout): Workout {
  const l = w.live;
  const valid = l && w.entries[l.entryIdx]?.sets[l.setIdx];
  if (valid && (l.phase === 'rest' || !w.entries[l.entryIdx].sets[l.setIdx].done)) return w;
  const pos = nextPosition(w, l ?? null);
  if (!pos) return l?.phase === 'done' ? w : withLive(w, { entryIdx: 0, setIdx: 0, phase: 'done', phaseStartedAt: now() });
  return withLive(w, { ...pos, phase: 'ready', phaseStartedAt: now() });
}

export function beginSet(w: Workout): Workout {
  return withLive(w, { ...w.live!, phase: 'set', phaseStartedAt: now() });
}

/** Подход окончен (или ввод без таймера) → ввод повторов */
export function endSet(w: Workout, timed: boolean): Workout {
  const l = w.live!;
  const dur = timed && l.phase === 'set' ? secSince(l.phaseStartedAt) : undefined;
  const w2 = dur != null ? patchSet(w, l.entryIdx, l.setIdx, { durationSec: dur }) : w;
  return withLive(w2, { ...l, phase: 'reps', phaseStartedAt: now() });
}

/**
 * Повторы введены → подход выполнен → отдых до следующего подхода (или конец).
 * edited — менялись ли предзаполненные цифры (для метрики «одним тапом»).
 */
export function saveSet(w: Workout, weight: number | null, reps: number | null, edited: boolean, exercises: Exercise[]): Workout {
  const l = w.live!;
  const cur = w.entries[l.entryIdx].sets[l.setIdx];
  let w2 = patchSet(w, l.entryIdx, l.setIdx, {
    weight,
    reps,
    done: true,
    doneAt: now(),
    edits: cur.edits + (edited ? 1 : 0),
  });
  const next = nextPosition(w2, { entryIdx: l.entryIdx, setIdx: l.setIdx });
  if (!next) return withLive(w2, { ...l, phase: 'done', phaseStartedAt: now() });
  const ex = exercises.find((e) => e.id === w2.entries[l.entryIdx].exerciseId);
  w2 = withLive(w2, {
    ...next,
    phase: 'rest',
    phaseStartedAt: now(),
    restTotal: restOf(ex),
    restAfter: { entryIdx: l.entryIdx, setIdx: l.setIdx },
  });
  return w2;
}

/** Отдых закончился или пропущен → записываем фактический отдых и ждём следующий подход */
export function endRest(w: Workout): Workout {
  const l = w.live!;
  let w2 = w;
  if (l.restAfter && w.entries[l.restAfter.entryIdx]?.sets[l.restAfter.setIdx]) {
    w2 = patchSet(w, l.restAfter.entryIdx, l.restAfter.setIdx, { restSec: secSince(l.phaseStartedAt) });
  }
  return withLive(w2, { entryIdx: l.entryIdx, setIdx: l.setIdx, phase: 'ready', phaseStartedAt: now() });
}

export function adjustRest(w: Workout, delta: number): Workout {
  const l = w.live!;
  return withLive(w, { ...l, restTotal: Math.max(0, (l.restTotal ?? DEFAULT_REST) + delta) });
}

/** Перейти к конкретному подходу (пропуск, выбор другого упражнения) */
export function goTo(w: Workout, entryIdx: number, setIdx?: number): Workout {
  const e = w.entries[entryIdx];
  if (!e) return w;
  const si = setIdx ?? e.sets.findIndex((s) => !s.done);
  if (si < 0) return w;
  return withLive(w, { entryIdx, setIdx: si, phase: 'ready', phaseStartedAt: now() });
}

/** Пропустить текущее упражнение: следующее с невыполненными подходами */
export function skipExercise(w: Workout): Workout {
  const l = w.live!;
  const n = w.entries.length;
  for (let k = 1; k <= n; k++) {
    const ei = (l.entryIdx + k) % n;
    if (ei === l.entryIdx) break;
    const si = w.entries[ei].sets.findIndex((s) => !s.done);
    if (si >= 0) return goTo(w, ei, si);
  }
  return w;
}

/** Добавить подход к текущему упражнению (копия последнего) и встать на него */
export function addSetHere(w: Workout, id: string): Workout {
  const l = w.live!;
  const e = w.entries[l.entryIdx];
  const last = e.sets[e.sets.length - 1];
  const set: WorkoutSet = { id, weight: last?.weight ?? null, reps: last?.reps ?? null, warmup: false, done: false, edits: 0 };
  const entries = w.entries.map((x, i) => (i === l.entryIdx ? { ...x, sets: [...x.sets, set] } : x));
  return withLive({ ...w, entries }, { entryIdx: l.entryIdx, setIdx: e.sets.length, phase: 'ready', phaseStartedAt: now() });
}

export { secSince };
