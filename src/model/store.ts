import { useSyncExternalStore } from 'react';
import { SEED_EXERCISES } from '../data/exercises';
import type { AppData, Exercise, Workout, WorkoutEntry, WorkoutSet, WorkoutTemplate } from './types';
import { findPrevious, recommend } from '../logic/progress';

const KEY = 'fitme.v1';

export const uid = () =>
  (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

function load(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as AppData;
      if (d.schemaVersion === 1) return d;
    }
  } catch {
    /* пустое хранилище или приватный режим */
  }
  return { schemaVersion: 1, exercises: SEED_EXERCISES, workouts: [] };
}

let state: AppData = load();
const listeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* переполнение / запрет — данные останутся до перезагрузки */
  }
}

export function setState(fn: (d: AppData) => AppData) {
  state = fn(state);
  persist();
  listeners.forEach((l) => l());
}

export function getState() {
  return state;
}

export function useStore<T>(sel: (d: AppData) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => sel(state),
  );
}

// ── Действия

export function upsertWorkout(w: Workout) {
  setState((d) => {
    const i = d.workouts.findIndex((x) => x.id === w.id);
    const workouts = [...d.workouts];
    if (i >= 0) workouts[i] = w;
    else workouts.push(w);
    return { ...d, workouts };
  });
}

export function deleteWorkout(id: string) {
  setState((d) => ({ ...d, workouts: d.workouts.filter((w) => w.id !== id) }));
}

export function upsertExercise(e: Exercise) {
  setState((d) => {
    const i = d.exercises.findIndex((x) => x.id === e.id);
    const exercises = [...d.exercises];
    if (i >= 0) exercises[i] = e;
    else exercises.push(e);
    return { ...d, exercises };
  });
}

/** Стабильная ссылка для селекторов: новый [] на каждый вызов зацикливает useSyncExternalStore */
const NO_TEMPLATES: WorkoutTemplate[] = [];
export const selectTemplates = (d: AppData) => d.templates ?? NO_TEMPLATES;

export function upsertTemplate(t: WorkoutTemplate) {
  setState((d) => {
    const list = [...(d.templates ?? [])];
    const i = list.findIndex((x) => x.id === t.id);
    if (i >= 0) list[i] = t;
    else list.push(t);
    return { ...d, templates: list };
  });
}

export function deleteTemplate(id: string) {
  setState((d) => ({ ...d, templates: (d.templates ?? []).filter((t) => t.id !== id) }));
}

export function exportJSON(): string {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString() }, null, 1);
}

/**
 * Импорт: полный бэкап (exercises + workouts) или файл только с тренировками (история из Notion).
 * Тренировки сливаются по id, существующие с тем же id перезаписываются.
 */
export function importJSON(text: string): { workouts: number; exercises: number; templates: number } {
  const d = JSON.parse(text);
  if (d.schemaVersion !== 1 || !Array.isArray(d.workouts)) throw new Error('Неизвестный формат файла');
  const ws = d.workouts as Workout[];
  const exs = Array.isArray(d.exercises) ? (d.exercises as Exercise[]) : [];
  const tpls = Array.isArray(d.templates) ? (d.templates as WorkoutTemplate[]) : [];
  setState((s) => {
    const tMap = new Map((s.templates ?? []).map((t) => [t.id, t]));
    tpls.forEach((t) => tMap.set(t.id, t));
    const wMap = new Map(s.workouts.map((w) => [w.id, w]));
    ws.forEach((w) => wMap.set(w.id, w));
    const eMap = new Map(s.exercises.map((e) => [e.id, e]));
    exs.forEach((e) => eMap.set(e.id, e));
    return { ...s, workouts: [...wMap.values()], exercises: [...eMap.values()], templates: [...tMap.values()] };
  });
  return { workouts: ws.length, exercises: exs.length, templates: tpls.length };
}

export function resetAll() {
  setState(() => ({ schemaVersion: 1, exercises: SEED_EXERCISES, workouts: [] }));
}

/** Просим браузер не вычищать данные (iOS делает это для неустановленных сайтов) */
export async function requestPersist(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const fmtDate = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}`;
};

/** Дата внутри фразы: «сегодня» / «завтра» / «25 дек» */
export const dayInline = (d: string) => dayLabel(d).toLowerCase();

/** «Сегодня» / «Завтра» / «25 дек» */
export const dayLabel = (d: string) => {
  const t = today();
  if (d === t) return 'Сегодня';
  const [y, m, day] = t.split('-').map(Number);
  const tm = new Date(y, m - 1, day + 1);
  const tom = `${tm.getFullYear()}-${String(tm.getMonth() + 1).padStart(2, '0')}-${String(tm.getDate()).padStart(2, '0')}`;
  return d === tom ? 'Завтра' : fmtDate(d);
};

// ── Тренировка: сборка и завершение


/** Новая запись упражнения, подходы предзаполнены прошлым разом */
export function buildEntry(ex: Exercise, workouts: Workout[], w: Workout): WorkoutEntry {
  const prev = findPrevious(workouts, ex.id, w);
  const sets: WorkoutSet[] = prev
    ? prev.entry.sets
        .filter((s) => s.done)
        .map((s) => ({ id: uid(), weight: s.weight, reps: s.reps, warmup: s.warmup, done: false, edits: 0 }))
    : [
        { id: uid(), weight: null, reps: ex.repMin, warmup: false, done: false, edits: 0 },
        { id: uid(), weight: null, reps: ex.repMin, warmup: false, done: false, edits: 0 },
        { id: uid(), weight: null, reps: ex.repMin, warmup: false, done: false, edits: 0 },
      ];
  return { id: uid(), exerciseId: ex.id, note: '', sets };
}

/** Пустая запланированная тренировка на дату */
export function emptyPlan(title: string, date: string): Workout {
  const now = new Date().toISOString();
  return { id: uid(), date, title, note: '', entries: [], startedAt: now, status: 'planned', plannedFor: date, plannedAt: now };
}

/**
 * Запланированная тренировка из шаблона: упражнения из шаблона, подходы и веса — из прошлого раза, как при ручном добавлении.
 * Это копия: правки в нём шаблон не меняют.
 */
export function planFromTemplate(t: WorkoutTemplate, exercises: Exercise[], workouts: Workout[], date: string): Workout {
  const w: Workout = {
    ...emptyPlan(t.name || 'Тренировка', date),
    template: { id: t.id, name: t.name, exerciseIds: [...t.exerciseIds], supersets: t.supersets },
  };
  const entries = t.exerciseIds
    .map((id) => exercises.find((e) => e.id === id))
    .filter((e): e is Exercise => !!e)
    .map((ex) => ({ ...buildEntry(ex, workouts, w), superset: t.supersets?.[ex.id] }));
  return { ...w, entries };
}

/** Завершение: невыполненные подходы удаляются, фиксируются рекомендации */
export function finishWorkout(w: Workout) {
  const exercises = getState().exercises;
  const entries = w.entries
    .map((e) => {
      const sets = e.sets.filter((s) => s.done);
      const ex = exercises.find((x) => x.id === e.exerciseId);
      const next = { ...e, sets };
      return { ...next, recommendation: ex ? recommend(next, ex) ?? undefined : undefined };
    })
    .filter((e) => e.sets.length || e.note.trim());
  upsertWorkout({ ...w, entries, status: undefined, live: undefined, finishedAt: new Date().toISOString() });
}

export const isPlanned = (w: Workout) => !w.finishedAt && w.status === 'planned';
export const isActive = (w: Workout) => !w.finishedAt && w.status !== 'planned';
