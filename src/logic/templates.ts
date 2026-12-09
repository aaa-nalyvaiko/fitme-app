import type { Workout, WorkoutTemplate } from '../model/types';

/** Упражнения тренировки в порядке выполнения, без повторов */
export const exerciseIdsOf = (w: Workout): string[] => [...new Set(w.entries.map((e) => e.exerciseId))];

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Отличается ли состав/порядок тренировки от шаблона */
export const differsFrom = (w: Workout, t: Pick<WorkoutTemplate, 'exerciseIds'>) => !sameList(exerciseIdsOf(w), t.exerciseIds);

/**
 * Метрика гипотезы «шаблоны экономят ввод»: доля завершённых тренировок по шаблону,
 * где состав упражнений не меняли. Низкая доля — шаблоны не соответствуют реальным тренировкам.
 */
export function templateAdherence(workouts: Workout[]) {
  const fromTemplate = workouts.filter((w) => w.finishedAt && w.template);
  const unchanged = fromTemplate.filter((w) => !differsFrom(w, w.template!)).length;
  return { total: fromTemplate.length, unchanged };
}

/** Убрать/добавить упражнение в списке шаблона */
export const toggleId = (ids: string[], id: string) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);

export function moveId(ids: string[], idx: number, dir: -1 | 1): string[] {
  const j = idx + dir;
  if (j < 0 || j >= ids.length) return ids;
  const arr = [...ids];
  [arr[idx], arr[j]] = [arr[j], arr[idx]];
  return arr;
}
