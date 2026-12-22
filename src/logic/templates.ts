import type { Workout, WorkoutTemplate } from '../model/types';
import { shapeOf, signature } from './supersets';

/** Отличается ли состав, порядок или сеты тренировки от шаблона */
export const differsFrom = (w: Workout, t: Pick<WorkoutTemplate, 'exerciseIds' | 'supersets'>) => signature(shapeOf(w)) !== signature(t);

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
