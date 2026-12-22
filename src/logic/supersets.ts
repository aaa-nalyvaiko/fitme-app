// Сеты: соседние упражнения с одинаковой меткой группы. Метка у одиночного упражнения сетом не считается.
import type { Workout, WorkoutEntry, WorkoutTemplate } from '../model/types';

type Groups = (string | undefined)[];

/** Границы сета [первый, последний], в который входит позиция i. Одиночное упражнение — [i, i] */
export function runAt(groups: Groups, i: number): [number, number] {
  const g = groups[i];
  if (!g) return [i, i];
  let a = i;
  let b = i;
  while (a > 0 && groups[a - 1] === g) a--;
  while (b < groups.length - 1 && groups[b + 1] === g) b++;
  return [a, b];
}

export const inSuperset = (groups: Groups, i: number) => {
  const [a, b] = runAt(groups, i);
  return b > a;
};

/** Объединить позицию i (вместе с её сетом) со следующей */
export function linkNext(groups: Groups, i: number, id: string): Groups {
  const [a, b] = runAt(groups, i);
  if (b + 1 >= groups.length) return groups;
  const [, end] = runAt(groups, b + 1);
  return groups.map((g, k) => (k >= a && k <= end ? id : g));
}

/** Разъединить весь сет, в который входит позиция i */
export function unlink(groups: Groups, i: number): Groups {
  const [a, b] = runAt(groups, i);
  return groups.map((g, k) => (k >= a && k <= b ? undefined : g));
}

/** Связь между позициями i и i+1: есть — разрезать сет в этом месте, нет — объединить */
export function toggleLink(groups: Groups, i: number, id: string): Groups {
  const [, b] = runAt(groups, i);
  return b > i ? groups.map((g, k) => (k > i && k <= b ? id : g)) : linkNext(groups, i, id);
}

/** Перемещение: внутри сета меняются местами упражнения, на его краю сет едет целиком и не распадается */
export function moveInSets<T>(items: T[], groups: Groups, i: number, dir: -1 | 1): T[] {
  const j = i + dir;
  if (j < 0 || j >= items.length) return items;
  const arr = [...items];
  const [a, b] = runAt(groups, i);
  if (j >= a && j <= b) {
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return arr;
  }
  const [c, d] = runAt(groups, dir < 0 ? a - 1 : b + 1);
  const [lo, mid, hi] = dir < 0 ? [c, a, b] : [a, c, d];
  return [...arr.slice(0, lo), ...arr.slice(mid, hi + 1), ...arr.slice(lo, mid), ...arr.slice(hi + 1)];
}

export const groupsOf = (entries: Pick<WorkoutEntry, 'superset'>[]): Groups => entries.map((e) => e.superset);
export const applyGroups = (entries: WorkoutEntry[], groups: Groups): WorkoutEntry[] =>
  entries.map((e, i) => (e.superset === groups[i] ? e : { ...e, superset: groups[i] }));

// ── Шаблон: метки лежат рядом со списком упражнений

type Tpl = Pick<WorkoutTemplate, 'exerciseIds' | 'supersets'>;
export const templateGroups = (t: Tpl): Groups => t.exerciseIds.map((id) => t.supersets?.[id]);

/** Метки только для настоящих сетов — чтобы убранное упражнение не вернулось в старый сет */
export function packGroups(ids: string[], groups: Groups): Record<string, string> | undefined {
  const res: Record<string, string> = {};
  ids.forEach((id, i) => {
    if (inSuperset(groups, i)) res[id] = groups[i]!;
  });
  return Object.keys(res).length ? res : undefined;
}

/** Новый список упражнений в шаблоне с сохранением сетов */
export const withIds = <T extends Tpl>(t: T, exerciseIds: string[]): T => ({
  ...t, exerciseIds, supersets: packGroups(exerciseIds, exerciseIds.map((id) => t.supersets?.[id])),
});

/** Состав с сетами одной строкой: «a+b|c» — для сравнения тренировки с шаблоном */
export const signature = (t: Tpl) => {
  const g = templateGroups(t);
  return t.exerciseIds.map((id, i) => (i ? (g[i] && g[i] === g[i - 1] ? '+' : '|') : '') + id).join('');
};

/** Состав тренировки в форме шаблона, без повторов упражнений */
export function shapeOf(w: Workout): { exerciseIds: string[]; supersets?: Record<string, string> } {
  const first = w.entries.filter((e, i) => w.entries.findIndex((x) => x.exerciseId === e.exerciseId) === i);
  const exerciseIds = first.map((e) => e.exerciseId);
  return { exerciseIds, supersets: packGroups(exerciseIds, groupsOf(first)) };
}
