import { describe, expect, it } from 'vitest';
import type { Workout } from '../model/types';
import { forStart, planAdherence, plannedByDate, plannedToday, reschedule } from './schedule';

const T = '2026-12-22';
const w = (id: string, date: string, extra: Partial<Workout> = {}): Workout => ({
  id, date, title: id, note: '', entries: [], startedAt: '2026-12-10T10:00:00', status: 'planned', ...extra,
});
const done = { status: undefined, finishedAt: 'x', plannedAt: '2026-12-10T10:00:00' } as const;

describe('план тренировок', () => {
  const all = [w('future', '2026-12-25'), w('today', T), w('overdue', '2026-12-20'), w('active', T, { status: 'active' }), w('done', T, done)];

  it('план по дате, с просроченными, без активных и завершённых', () => {
    expect(plannedByDate(all).map((x) => x.id)).toEqual(['overdue', 'today', 'future']);
  });
  it('на сегодня — только тренировка с сегодняшней датой', () => {
    expect(plannedToday(all, T)?.id).toBe('today');
    expect(plannedToday(all.filter((x) => x.id !== 'today'), T)).toBeUndefined();
  });

  it('смена даты до наступления дня — планирование, исходная дата едет следом', () => {
    expect(reschedule(w('a', '2026-12-25'), '2026-12-27', T)).toMatchObject({ date: '2026-12-27', plannedFor: '2026-12-27' });
  });
  it('план, созданный сегодня на сегодня, ещё можно поправить', () => {
    expect(reschedule(w('a', T, { startedAt: `${T}T09:00:00` }), '2026-12-24', T).plannedFor).toBe('2026-12-24');
  });
  it('перенос просроченной сохраняет исходную дату, даже повторный', () => {
    const a = reschedule(w('a', '2026-12-20'), T, T);
    expect(a).toMatchObject({ date: T, plannedFor: '2026-12-20' });
    expect(reschedule(a, '2026-12-24', T).plannedFor).toBe('2026-12-20');
  });
  it('старт не теряет исходную дату', () => {
    expect(forStart(w('a', '2026-12-20'), T)).toMatchObject({ date: T, plannedFor: '2026-12-20', plannedAt: '2026-12-10T10:00:00' });
  });

  it('метрика: вовремя, раньше, позже и пропущенные; остальное не считается', () => {
    const list = [
      w('в срок', '2026-12-15', { ...done, plannedFor: '2026-12-15' }),
      w('раньше', '2026-12-15', { ...done, plannedFor: '2026-12-16' }),
      w('позже', '2026-12-18', { ...done, plannedFor: '2026-12-17' }),
      w('пропущена', '2026-12-20'),
      w('перенесена на потом', '2026-12-24', { plannedFor: '2026-12-19' }),
      w('ещё впереди', '2026-12-25'),
      w('сегодня', T),
      w('день в день', '2026-12-10', { ...done, plannedFor: '2026-12-10' }),
      w('без плана', '2026-12-11', { status: undefined, finishedAt: 'x' }),
    ];
    expect(planAdherence(list, T)).toEqual({ total: 5, onTime: 2 });
  });
});
