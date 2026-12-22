// Процесс тренировки: машина состояний «готов → подход → повторы → отдых → готов…».
// Чистые функции над Workout, таймеры считаются от меток времени (переживают сворачивание и перезагрузку).
import type { Exercise, LiveState, Workout, WorkoutSet } from '../model/types';
import { groupsOf, runAt } from './supersets';
import { isPerSide, sideRestOf } from './sides';

export const DEFAULT_REST = 90;
/** Время занять позицию между упражнениями сета, сек */
export const SWITCH_SEC = 30;

const now = () => new Date().toISOString();
const secSince = (iso: string, at = Date.now()) => Math.max(0, Math.round((at - new Date(iso).getTime()) / 1000));

export function restOf(ex: Exercise | undefined): number {
  return ex?.restSec ?? DEFAULT_REST;
}

type Pos = { entryIdx: number; setIdx: number };

/** Номер круга — порядковый номер рабочего подхода в упражнении */
const roundOf = (w: Workout, p: Pos) => w.entries[p.entryIdx].sets.slice(0, p.setIdx).filter((s) => !s.warmup).length;

/** Следующий подход внутри сета: сначала разминки, потом рабочие по кругам — А1, Б1, А2, Б2 */
function nextInRun(w: Workout, a: number, b: number): Pos | null {
  let best: Pos | null = null;
  let bestRound = Infinity;
  for (let entryIdx = a; entryIdx <= b; entryIdx++) {
    const setIdx = w.entries[entryIdx].sets.findIndex((s) => !s.done);
    if (setIdx < 0) continue;
    const pos = { entryIdx, setIdx };
    const round = w.entries[entryIdx].sets[setIdx].warmup ? -1 : roundOf(w, pos);
    if (round < bestRound) {
      best = pos;
      bestRound = round;
    }
  }
  return best;
}

/** Переход from → to — смена упражнения в том же круге сета, то есть без отдыха */
function isSwitch(w: Workout, from: Pos, to: Pos): boolean {
  if (from.entryIdx === to.entryIdx) return false;
  const [a, b] = runAt(groupsOf(w.entries), from.entryIdx);
  if (to.entryIdx < a || to.entryIdx > b) return false;
  const warm = (p: Pos) => w.entries[p.entryIdx].sets[p.setIdx].warmup;
  return !warm(from) && !warm(to) && roundOf(w, from) === roundOf(w, to);
}

/** Куда сразу перейдём после текущего подхода, если это сет. null — дальше обычный отдых или конец */
export function switchTarget(w: Workout): Pos | null {
  const l = w.live;
  if (!l || !w.entries[l.entryIdx]?.sets[l.setIdx]) return null;
  const from = { entryIdx: l.entryIdx, setIdx: l.setIdx };
  const to = nextPosition(patchSet(w, l.entryIdx, l.setIdx, { done: true }), from);
  return to && isSwitch(w, from, to) ? to : null;
}

/** Первая невыполненная позиция: сначала дальше по текущему упражнению, потом следующие, потом пропущенные выше */
export function nextPosition(w: Workout, from: { entryIdx: number; setIdx: number } | null): { entryIdx: number; setIdx: number } | null {
  const n = w.entries.length;
  if (!n) return null;
  const start = from ? from.entryIdx : 0;
  const groups = groupsOf(w.entries);
  for (let k = 0; k < n; k++) {
    const ei = (start + k) % n;
    const [a, b] = runAt(groups, ei);
    if (b > a) {
      const pos = nextInRun(w, a, b);
      if (pos) return pos;
      continue;
    }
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

const exOf = (w: Workout, exercises: Exercise[], entryIdx: number) => exercises.find((e) => e.id === w.entries[entryIdx]?.exerciseId);

export function beginSet(w: Workout, exercises: Exercise[] = []): Workout {
  const { entryIdx, setIdx } = w.live!;
  const side = isPerSide(exOf(w, exercises, entryIdx)) ? 1 : undefined;
  return withLive(w, { entryIdx, setIdx, phase: 'set', phaseStartedAt: now(), ...(side && { side }) });
}

/** Первая сторона закончена → пауза, вторая сторона стартует сама */
export function endSide(w: Workout, exercises: Exercise[]): Workout {
  const { entryIdx, setIdx, phaseStartedAt } = w.live!;
  const restTotal = sideRestOf(exOf(w, exercises, entryIdx));
  const w2 = withLive(w, { entryIdx, setIdx, phase: 'rest', phaseStartedAt: now(), restTotal, side: 2, sideSec: secSince(phaseStartedAt) });
  return restTotal > 0 ? w2 : endRest(w2, exercises);
}

/** Подход окончен (или ввод без таймера) → ввод повторов */
export function endSet(w: Workout, timed: boolean): Workout {
  const l = w.live!;
  const dur = timed && l.phase === 'set' ? secSince(l.phaseStartedAt) + (l.sideSec ?? 0) : undefined;
  const w2 = dur != null ? patchSet(w, l.entryIdx, l.setIdx, { durationSec: dur }) : w;
  return withLive(w2, { entryIdx: l.entryIdx, setIdx: l.setIdx, phase: 'reps', phaseStartedAt: now() });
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
  const from = { entryIdx: l.entryIdx, setIdx: l.setIdx };
  if (isSwitch(w2, from, next)) {
    // Смена позиции идёт с конца подхода, поэтому ввод повторов её не удлиняет
    w2 = withLive(w2, { ...next, phase: 'rest', phaseStartedAt: l.phaseStartedAt, restTotal: SWITCH_SEC, restAfter: from, switching: true });
    return secSince(l.phaseStartedAt) >= SWITCH_SEC ? endRest(w2, exercises) : w2;
  }
  // После круга сета отдыхаем по самому требовательному упражнению
  const [a, b] = runAt(groupsOf(w2.entries), l.entryIdx);
  const rest = Math.max(...w2.entries.slice(a, b + 1).map((e) => restOf(exercises.find((x) => x.id === e.exerciseId))));
  w2 = withLive(w2, { ...next, phase: 'rest', phaseStartedAt: now(), restTotal: rest, restAfter: from });
  return w2;
}

/** Отдых закончился или пропущен → записываем фактический отдых и ждём следующий подход. В сете и на второй стороне подход стартует сразу */
export function endRest(w: Workout, exercises: Exercise[] = []): Workout {
  const l = w.live!;
  if (l.side) return withLive(w, { entryIdx: l.entryIdx, setIdx: l.setIdx, phase: 'set', phaseStartedAt: now(), side: l.side, sideSec: l.sideSec });
  let w2 = w;
  if (l.restAfter && w.entries[l.restAfter.entryIdx]?.sets[l.restAfter.setIdx]) {
    w2 = patchSet(w, l.restAfter.entryIdx, l.restAfter.setIdx, { restSec: secSince(l.phaseStartedAt) });
  }
  if (l.switching) return beginSet(w2, exercises);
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
