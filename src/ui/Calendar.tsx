import type { Workout } from '../model/types';
import { Icon } from './common';

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/** Цвет точки по типу тренировки */
export function typeColor(title: string) {
  const t = title.toLowerCase();
  if (t.startsWith('верх')) return 'bg-primary';
  if (t.startsWith('низ')) return 'bg-pink-500';
  if (t.startsWith('старт')) return 'bg-gray-400';
  return 'bg-orange-500';
}

/** Контур того же цвета — запланированная тренировка */
export function typeRing(title: string) {
  const t = title.toLowerCase();
  if (t.startsWith('верх')) return 'border-primary';
  if (t.startsWith('низ')) return 'border-pink-500';
  if (t.startsWith('старт')) return 'border-gray-400';
  return 'border-orange-500';
}

export default function Calendar({
  workouts, planned, month, onMonth, selected, onSelect, today,
}: {
  /** Завершённые — закрашенная точка */
  workouts: Workout[];
  /** Запланированные, включая просроченные — контур */
  planned: Workout[];
  month: { y: number; m: number };
  onMonth: (m: { y: number; m: number }) => void;
  selected: string | null;
  onSelect: (iso: string) => void;
  today: string;
}) {
  const { y, m } = month;
  const first = new Date(y, m, 1);
  const offset = (first.getDay() + 6) % 7; // понедельник — первый день
  const days = new Date(y, m + 1, 0).getDate();
  const byDay = new Map<string, Workout[]>();
  [...workouts, ...planned].forEach((w) => byDay.set(w.date, [...(byDay.get(w.date) ?? []), w]));
  const inMonth = planned.filter((w) => w.date.startsWith(iso(y, m, 1).slice(0, 7)));
  const plannedCount = inMonth.filter((w) => w.date >= today).length;
  const overdue = inMonth.length - plannedCount;
  const count = workouts.filter((w) => w.date.startsWith(iso(y, m, 1).slice(0, 7)) && !w.date.endsWith('-00')).length;

  const shift = (d: number) => {
    const nm = m + d;
    onMonth({ y: y + Math.floor(nm / 12), m: ((nm % 12) + 12) % 12 });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div>
          <div className="text-[17px] font-semibold">
            {MONTHS[m]} {y}
          </div>
          <div className="text-[13px] text-black/45 dark:text-white/45">
            {count ? `${count} ${count === 1 ? 'тренировка' : count < 5 ? 'тренировки' : 'тренировок'}` : inMonth.length ? '' : 'нет тренировок'}
            {plannedCount > 0 && `${count ? ' · ' : ''}${plannedCount} в плане`}
            {overdue > 0 && (count || plannedCount) ? ' · ' : ''}
            {overdue > 0 && <span className="whitespace-nowrap text-orange-600 dark:text-orange-400">{overdue} просрочено</span>}
          </div>
        </div>
        <div className="flex gap-1 text-primary">
          <button aria-label="Предыдущий месяц" className="w-10 h-10 flex items-center justify-center" onClick={() => shift(-1)}>
            <Icon name="chevron_left" className="!text-[20px]" />
          </button>
          <button aria-label="Следующий месяц" className="w-10 h-10 flex items-center justify-center" onClick={() => shift(1)}>
            <Icon name="chevron_right" className="!text-[20px]" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[12px] text-black/40 dark:text-white/40 mb-1">
        {DAYS.map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {Array.from({ length: offset }, (_, i) => (
          <div key={'e' + i} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = iso(y, m, i + 1);
          const ws = byDay.get(d) ?? [];
          const isSel = d === selected;
          const isToday = d === today;
          return (
            <button
              key={d}
              aria-label={`${i + 1}${ws.length ? `, тренировок: ${ws.filter((w) => w.finishedAt).length}, в плане: ${ws.filter((w) => !w.finishedAt).length}` : ''}`}
              onClick={() => onSelect(d)}
              className="h-11 flex flex-col items-center justify-center gap-1"
            >
              <span
                className={`w-8 h-8 rounded-full flex items-center justify-center text-[15px] tabular-nums ${
                  isSel ? 'bg-primary text-white font-semibold' : isToday ? 'text-primary font-semibold' : ws.length ? 'font-semibold' : ''
                }`}
              >
                {i + 1}
              </span>
              <span className="flex items-center gap-0.5 h-2">
                {ws.slice(0, 3).map((w) => (
                  <span
                    key={w.id}
                    className={w.finishedAt ? `w-1.5 h-1.5 rounded-full ${typeColor(w.title)}` : `w-2 h-2 rounded-full border-[1.5px] ${typeRing(w.title)}`}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <div className="flex gap-4 mt-3 text-[12px] text-black/45 dark:text-white/45">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-primary" /> Верх</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-pink-500" /> Низ</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-500" /> Другое</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full border-[1.5px] border-current" /> В плане</span>
      </div>
    </div>
  );
}
