// Модель данных FitMe. Схема экспорта = эта модель (schemaVersion в AppData).
// Держим её независимой от UI, чтобы перенести 1:1 в SwiftUI.

export type Zone = 'Низ' | 'Верх' | 'Пресс';

export type Equipment =
  | 'Штанга'
  | 'Смит'
  | 'Гантели'
  | 'Тренажёр'
  | 'Блок'
  | 'Кроссовер'
  | 'Свой вес'
  | 'Резинка';

export interface Exercise {
  id: string;
  name: string;
  zone: Zone;
  muscles: string[];
  equipment: Equipment;
  /** Вес вводится за одну гантель, в расчётах удваивается */
  twoDumbbells: boolean;
  repMin: number | null;
  repMax: number | null;
  /** Шаг прибавки в единицах ввода (кг) */
  step: number | null;
  technique: string;
  archived: boolean;
}

export interface WorkoutSet {
  id: string;
  /** Вес как вводится: за одну гантель, если twoDumbbells. null — без веса */
  weight: number | null;
  reps: number | null;
  warmup: boolean;
  /** Подход выполнен (отмечен галочкой). Неотмеченные не участвуют в расчётах */
  done: boolean;
  /** Сколько раз правили поля до отметки — для метрики «отмечено одним тапом» */
  edits: number;
  doneAt?: string;
}

export interface Recommendation {
  kind: 'increase' | 'hold' | 'decrease' | 'reps';
  /** Рекомендованный вес (в единицах ввода) для kind = increase/decrease */
  weight?: number;
  text: string;
}

export interface WorkoutEntry {
  id: string;
  exerciseId: string;
  note: string;
  sets: WorkoutSet[];
  /** Рекомендация, зафиксированная при завершении тренировки */
  recommendation?: Recommendation;
}

export interface Workout {
  id: string;
  date: string; // YYYY-MM-DD
  title: string; // «Верх», «Низ», …
  note: string;
  entries: WorkoutEntry[]; // порядок в массиве = порядок в тренировке
  startedAt: string;
  finishedAt?: string;
  /** Импортировано из Notion — сравнение может быть менее точным */
  source?: 'notion';
}

export interface AppData {
  schemaVersion: 1;
  exercises: Exercise[];
  workouts: Workout[];
}
