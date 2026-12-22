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
  /** Отдых после подхода, сек. По умолчанию 90 */
  restSec?: number;
  /** Делается на каждую сторону отдельно. Не задано — определяем по названию (logic/sides) */
  perSide?: boolean;
  /** Пауза между сторонами, сек. По умолчанию 30 */
  sideRestSec?: number;
  favorite?: boolean;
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
  /** Длительность подхода по секундомеру, сек */
  durationSec?: number;
  /** Фактический отдых после подхода, сек */
  restSec?: number;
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
  /** Метка сета: соседние упражнения с одной меткой делаются подряд, без отдыха (logic/supersets) */
  superset?: string;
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
  /** Исходная плановая дата. Перенос и старт в другой день её не меняют (см. logic/schedule) */
  plannedFor?: string;
  /** Когда тренировку запланировали (ISO) */
  plannedAt?: string;
  /** planned — запланирована; active — идёт; нет поля + finishedAt — завершена */
  status?: 'planned' | 'active';
  /** Состояние экрана процесса, переживает перезагрузку */
  live?: LiveState;
  /** Из какого шаблона собрана тренировка — снимок состава на момент сборки */
  template?: TemplateRef;
}

/** Шаблон тренировки: только набор и порядок упражнений. Веса подставляются из прошлого раза */
export interface WorkoutTemplate {
  id: string;
  name: string;
  exerciseIds: string[];
  createdAt: string;
  /** Сеты: id упражнения → метка */
  supersets?: Record<string, string>;
  favorite?: boolean;
}

export interface TemplateRef {
  id: string;
  name: string;
  exerciseIds: string[];
  supersets?: Record<string, string>;
}

export type LivePhase = 'ready' | 'set' | 'reps' | 'rest' | 'done';

export interface LiveState {
  entryIdx: number;
  setIdx: number;
  phase: LivePhase;
  /** Когда началась текущая фаза (ISO) — таймеры считаются от него, а не тиками */
  phaseStartedAt: string;
  /** Длительность текущего отдыха, сек */
  restTotal?: number;
  /** Смена упражнения внутри сета: по окончании подход стартует сам */
  switching?: boolean;
  /** Упражнение на стороны: какая сейчас. На паузе — та, что начнётся */
  side?: 1 | 2;
  /** Длительность первой стороны, сек */
  sideSec?: number;
  /** Подход, после которого идёт отдых — чтобы записать фактический отдых */
  restAfter?: { entryIdx: number; setIdx: number };
}

export interface AppData {
  schemaVersion: 1;
  exercises: Exercise[];
  workouts: Workout[];
  /** Необязательное поле: старые бэкапы без шаблонов остаются валидными */
  templates?: WorkoutTemplate[];
}
