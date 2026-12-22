// План тренировок: запланированная тренировка = Workout со status 'planned' и датой.
import type { Workout } from '../model/types';

const isPlan = (w: Workout) => !w.finishedAt && w.status === 'planned';

/** Локальный день из метки времени */
export const dayOf = (ts: string): string => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Весь план по дате, включая просроченное */
export const plannedByDate = (workouts: Workout[]): Workout[] =>
  workouts.filter(isPlan).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.startedAt < b.startedAt ? -1 : 1));

/** Тренировка, запланированная ровно на сегодня */
export const plannedToday = (workouts: Workout[], today: string): Workout | undefined =>
  plannedByDate(workouts).find((w) => w.date === today);

/** У планов, созданных до появления полей, исходная дата = текущая, момент создания = startedAt */
const withOrigin = (w: Workout): Workout => ({ ...w, plannedFor: w.plannedFor ?? w.date, plannedAt: w.plannedAt ?? w.startedAt });

/**
 * Смена даты. Пока плановый день не наступил (или план создан сегодня), это ещё планирование — исходная дата едет следом.
 * Если день уже наступил, это перенос: исходная дата остаётся.
 */
export function reschedule(w: Workout, date: string, today: string): Workout {
  const o = withOrigin(w);
  const stillPlanning = o.plannedFor! > today || dayOf(o.plannedAt!) === today;
  return { ...o, date, plannedFor: stillPlanning ? date : o.plannedFor };
}

/** Перед стартом: тренировка записывается сегодняшним днём, исходная плановая дата сохраняется */
export const forStart = (w: Workout, today: string): Workout => ({ ...withOrigin(w), date: today });

/**
 * Метрика гипотезы «тренировка в календаре реже пропускается»: доля сделанных не позже планового дня.
 * Только запланированные заранее (хотя бы накануне), чей день прошёл или которые уже сделаны.
 */
export function planAdherence(workouts: Workout[], today: string) {
  const ahead = workouts
    .filter((w) => isPlan(w) || (w.finishedAt && w.plannedFor && w.plannedAt))
    .map(withOrigin)
    .filter((w) => dayOf(w.plannedAt!) < w.plannedFor!)
    .filter((w) => w.finishedAt || w.plannedFor! < today);
  return { total: ahead.length, onTime: ahead.filter((w) => w.finishedAt && w.date <= w.plannedFor!).length };
}
