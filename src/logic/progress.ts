// Логика прогресса. Чистые функции без UI — переносятся в SwiftUI один к одному.
import type { Exercise, Recommendation, Workout, WorkoutEntry, WorkoutSet } from '../model/types';
import { groupsOf, inSuperset } from './supersets';

export type Verdict = 'progress' | 'stable' | 'regress' | 'first' | 'nodata';

/** Упражнения, где прогресс считается по повторам, а не по весу */
export function isRepsBased(ex: Exercise): boolean {
  return ex.equipment === 'Свой вес' || ex.equipment === 'Резинка';
}

/** Рабочие (не разминочные), выполненные подходы с повторами */
export function workingSets(entry: WorkoutEntry): WorkoutSet[] {
  return entry.sets.filter((s) => s.done && !s.warmup && (s.reps ?? 0) > 0);
}

/** Фактическая нагрузка подхода: для двух гантелей вес одной × 2 */
export function load(set: WorkoutSet, ex: Exercise): number {
  const w = set.weight ?? 0;
  return ex.twoDumbbells ? w * 2 : w;
}

/** Оценка максимума на 1 повтор, формула Эпли: вес × (1 + повторы / 30) */
export function e1rm(weight: number, reps: number): number {
  return weight * (1 + reps / 30);
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export interface EntryMetrics {
  /** Вес-based: сумма «нагрузка × повторы»; reps-based: сумма повторов */
  volume: number;
  /** Вес-based: лучший e1RM; reps-based: лучший подход по повторам */
  best: number;
  /** Подход, давший best */
  bestSet: WorkoutSet | null;
  sets: number;
  repsBased: boolean;
}

export function metrics(entry: WorkoutEntry, ex: Exercise): EntryMetrics | null {
  const sets = workingSets(entry);
  if (!sets.length) return null;
  const repsBased = isRepsBased(ex) || sets.every((s) => !s.weight);
  let volume = 0;
  let best = 0;
  let bestSet: WorkoutSet | null = null;
  for (const s of sets) {
    const reps = s.reps ?? 0;
    const value = repsBased ? reps : e1rm(load(s, ex), reps);
    volume += repsBased ? reps : load(s, ex) * reps;
    if (value > best) {
      best = value;
      bestSet = s;
    }
  }
  return { volume: round1(volume), best: round1(best), bestSet, sets: sets.length, repsBased };
}

export interface PrevRef {
  workout: Workout;
  entry: WorkoutEntry;
  order: number;
}

/** Последнее выполнение упражнения до указанной тренировки (с рабочими подходами) */
export function findPrevious(
  workouts: Workout[],
  exerciseId: string,
  before: Workout,
): PrevRef | null {
  const sorted = [...workouts]
    .filter((w) => w.id !== before.id && keyOf(w) < keyOf(before))
    .sort((a, b) => (keyOf(a) < keyOf(b) ? 1 : -1));
  for (const w of sorted) {
    const i = w.entries.findIndex((e) => e.exerciseId === exerciseId && workingSets(e).length > 0);
    if (i >= 0) return { workout: w, entry: w.entries[i], order: i };
  }
  return null;
}

/** Последняя запись упражнения вообще (для предзаполнения), включая записи без повторов */
export function findLastEntry(workouts: Workout[], exerciseId: string, before: Workout): PrevRef | null {
  return findPrevious(workouts, exerciseId, before);
}

const keyOf = (w: Workout) => `${w.date}|${w.startedAt}`;

export interface Comparison {
  verdict: Verdict;
  curr: EntryMetrics | null;
  prev: EntryMetrics | null;
  prevRef: PrevRef | null;
  dVolume: number;
  dBest: number;
  /** Упражнение стояло позже, чем в прошлый раз — сравнение неточное */
  orderShift: { now: number; before: number } | null;
  /** Сейчас упражнение в сете, а в прошлый раз было отдельно */
  setShift: boolean;
  /** Регресс смягчён до «стабильно» из-за порядка или сета */
  softened: boolean;
}

const EPS = 0.05;

/**
 * Вердикт:
 *  ⬆️ прогресс — вырос объём или лучший подход, и ничего не упало;
 *  ⬇️ регресс — упал объём или лучший подход, и ничего не выросло;
 *  = стабильно — всё на месте или одно выросло, а другое упало.
 * Если упражнение стояло в тренировке позже, чем в прошлый раз, или впервые попало в сет, регресс не засчитывается.
 */
export function compare(
  workouts: Workout[],
  workout: Workout,
  entry: WorkoutEntry,
  ex: Exercise,
): Comparison {
  const curr = metrics(entry, ex);
  const prevRef = findPrevious(workouts, entry.exerciseId, workout);
  const prev = prevRef ? metrics(prevRef.entry, ex) : null;
  const base: Comparison = { verdict: 'nodata', curr, prev, prevRef, dVolume: 0, dBest: 0, orderShift: null, setShift: false, softened: false };
  if (!curr) return base;
  if (!prev) return { ...base, verdict: 'first' };

  const dVolume = round1(curr.volume - prev.volume);
  const dBest = round1(curr.best - prev.best);
  const up = dVolume > EPS || dBest > EPS;
  const down = dVolume < -EPS || dBest < -EPS;
  let verdict: Verdict = up && !down ? 'progress' : down && !up ? 'regress' : 'stable';

  const nowOrder = workout.entries.findIndex((e) => e.id === entry.id);
  const orderShift = prevRef && nowOrder > prevRef.order ? { now: nowOrder + 1, before: prevRef.order + 1 } : null;
  const inSet = (w: Workout, i: number) => inSuperset(groupsOf(w.entries), i);
  const setShift = !!prevRef && inSet(workout, nowOrder) && !inSet(prevRef.workout, prevRef.order);
  let softened = false;
  if (verdict === 'regress' && (orderShift || setShift)) {
    verdict = 'stable';
    softened = true;
  }
  return { verdict, curr, prev, prevRef, dVolume, dBest, orderShift, setShift, softened };
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

/**
 * Рекомендация на следующий раз.
 * Вес-based с диапазоном: все рабочие подходы на верхней границе → +шаг;
 * больше половины подходов ниже нижней границы → −шаг; иначе держать вес.
 */
export function recommend(entry: WorkoutEntry, ex: Exercise): Recommendation | null {
  const sets = workingSets(entry);
  if (!sets.length) return null;
  if (isRepsBased(ex) || sets.every((s) => !s.weight)) {
    const total = sets.reduce((a, s) => a + (s.reps ?? 0), 0);
    return { kind: 'reps', text: `Цель: больше ${total} повторов суммарно` };
  }
  const top = Math.max(...sets.map((s) => s.weight ?? 0));
  const topSets = sets.filter((s) => (s.weight ?? 0) === top);
  const unit = ex.twoDumbbells ? ' за гантель' : '';
  if (ex.repMax == null || ex.repMin == null) {
    return { kind: 'hold', weight: top, text: `Держи ${fmt(top)} кг${unit}` };
  }
  const step = ex.step ?? 0;
  if (step > 0 && topSets.every((s) => (s.reps ?? 0) >= ex.repMax!)) {
    const w = top + step;
    return { kind: 'increase', weight: w, text: `Все подходы на ${ex.repMax}+ — бери ${fmt(w)} кг${unit}` };
  }
  const below = topSets.filter((s) => (s.reps ?? 0) < ex.repMin!).length;
  if (step > 0 && below > topSets.length / 2 && top - step > 0) {
    const w = top - step;
    return { kind: 'decrease', weight: w, text: `Большинство подходов ниже ${ex.repMin} — сними до ${fmt(w)} кг${unit}` };
  }
  return { kind: 'hold', weight: top, text: `Держи ${fmt(top)} кг${unit}, добирай до ${ex.repMax} повторов` };
}

/** Последовала ли рекомендации «повысить»: в следующий раз взят вес ≥ рекомендованного */
export function followedIncrease(rec: Recommendation, next: WorkoutEntry): boolean {
  if (rec.kind !== 'increase' || rec.weight == null) return false;
  const top = Math.max(0, ...workingSets(next).map((s) => s.weight ?? 0));
  return top >= rec.weight;
}

/** Строка «прошлый раз» для подхода: 25 × 12 */
export function setLabel(s: WorkoutSet, ex: Exercise): string {
  if (isRepsBased(ex) || s.weight == null) return `${s.reps ?? '—'} повт.`;
  return `${fmt(s.weight)} × ${s.reps ?? '—'}`;
}

export function summaryLabel(entry: WorkoutEntry, ex: Exercise): string {
  const sets = workingSets(entry);
  if (!sets.length) return entry.note ? entry.note : 'нет подходов';
  if (isRepsBased(ex) || sets.every((s) => !s.weight)) return sets.map((s) => s.reps).join(' / ') + ' повт.';
  const weights = new Set(sets.map((s) => s.weight));
  if (weights.size === 1) return `${fmt(sets[0].weight ?? 0)} кг · ${sets.map((s) => s.reps).join(' / ')}`;
  return sets.map((s) => setLabel(s, ex)).join(', ');
}

export { fmt };

// ── Лучший подход: основа статистики ─────────────────────────────────────────

export interface BestSet {
  /** Вес как вводится (за одну гантель). null — упражнение по повторам */
  weight: number | null;
  /** Фактическая нагрузка, кг — для сравнения */
  load: number;
  reps: number;
  repsBased: boolean;
}

/** Лучший подход: максимальный вес и лучшие повторы на нём. Для своего веса — максимум повторов */
export function bestSet(entry: WorkoutEntry, ex: Exercise): BestSet | null {
  const sets = workingSets(entry);
  if (!sets.length) return null;
  const repsBased = isRepsBased(ex) || sets.every((s) => !s.weight);
  if (repsBased) return { weight: null, load: 0, reps: Math.max(...sets.map((s) => s.reps ?? 0)), repsBased };
  const top = Math.max(...sets.map((s) => load(s, ex)));
  const atTop = sets.filter((s) => load(s, ex) === top);
  const best = atTop.reduce((a, s) => ((s.reps ?? 0) > (a.reps ?? 0) ? s : a));
  return { weight: best.weight, load: top, reps: best.reps ?? 0, repsBased };
}

/**
 * Сравнение лучших подходов:
 *  вес больше (и повторов не меньше нижней границы диапазона) → прогресс;
 *  вес тот же: повторов больше → прогресс, столько же → стабильно, меньше → регресс;
 *  вес меньше → регресс.
 */
export function compareBest(curr: BestSet, prev: BestSet, ex: Exercise): 'progress' | 'stable' | 'regress' {
  if (curr.repsBased || prev.repsBased) {
    return curr.reps > prev.reps ? 'progress' : curr.reps < prev.reps ? 'regress' : 'stable';
  }
  if (curr.load > prev.load + EPS) return ex.repMin != null && curr.reps < ex.repMin ? 'stable' : 'progress';
  if (curr.load < prev.load - EPS) return 'regress';
  return curr.reps > prev.reps ? 'progress' : curr.reps < prev.reps ? 'regress' : 'stable';
}

export function bestLabel(b: BestSet): string {
  return b.repsBased ? `${b.reps} повт.` : `${fmt(b.weight ?? 0)} × ${b.reps}`;
}

const addDays = (iso: string, d: number) => {
  const t = new Date(iso + 'T12:00:00');
  t.setDate(t.getDate() + d);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

export interface ExerciseTrend {
  ex: Exercise;
  verdict: 'progress' | 'stable' | 'regress' | 'single';
  now: BestSet;
  nowDate: string;
  base: BestSet | null;
  baseDate: string | null;
}

export interface PeriodStats {
  from: string;
  to: string;
  workouts: number;
  trends: ExerciseTrend[];
  counts: { progress: number; stable: number; regress: number; single: number };
}

/**
 * Статистика за период (по умолчанию 4 недели): последний лучший подход
 * против последнего результата на дату начала периода или раньше.
 * Если до периода упражнения не было — сравнение с первой записью в периоде.
 */
export function periodStats(workouts: Workout[], exercises: Exercise[], to: string, days = 28): PeriodStats {
  const from = addDays(to, -days);
  const done = workouts.filter((w) => w.finishedAt && w.date <= to).sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : 1));
  const counts = { progress: 0, stable: 0, regress: 0, single: 0 };
  const trends: ExerciseTrend[] = [];
  for (const ex of exercises) {
    const recs = done.flatMap((w) =>
      w.entries.filter((e) => e.exerciseId === ex.id).map((e) => ({ w, b: bestSet(e, ex) })),
    ).filter((r) => r.b) as { w: Workout; b: BestSet }[];
    const inPeriod = recs.filter((r) => r.w.date > from);
    if (!inPeriod.length) continue;
    const last = inPeriod[inPeriod.length - 1];
    const before = recs.filter((r) => r.w.date <= from);
    const baseRec = before.length ? before[before.length - 1] : inPeriod.length > 1 ? inPeriod[0] : null;
    const verdict = baseRec ? compareBest(last.b, baseRec.b, ex) : 'single';
    counts[verdict]++;
    trends.push({ ex, verdict, now: last.b, nowDate: last.w.date, base: baseRec?.b ?? null, baseDate: baseRec?.w.date ?? null });
  }
  const nWorkouts = done.filter((w) => w.date > from).length;
  return { from, to, workouts: nWorkouts, trends, counts };
}

/** Вывод словами для экрана статистики */
export function periodHeadline(c: PeriodStats['counts']): { kind: 'up' | 'hold' | 'down' | 'none'; text: string } {
  const compared = c.progress + c.stable + c.regress;
  if (!compared) return { kind: 'none', text: 'Пока мало данных' };
  if (c.regress > c.progress && c.regress >= c.stable) return { kind: 'down', text: 'Есть просадка' };
  if (c.progress > c.regress && c.progress >= c.stable) return { kind: 'up', text: 'Ты прогрессируешь' };
  return { kind: 'hold', text: 'Держишь форму' };
}
