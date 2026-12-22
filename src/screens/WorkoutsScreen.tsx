import { useState } from 'react';
import { Dialog, DialogButton, List, ListItem, Navbar, Page } from 'konsta/react';
import { dayInline, dayLabel, deleteWorkout, fmtDate, selectTemplates, getState, isActive, today, upsertWorkout, useStore } from '../model/store';
import { useNav } from '../nav';
import { compare } from '../logic/progress';
import { forStart, plannedByDate, plannedToday, reschedule } from '../logic/schedule';
import { startWorkout } from '../logic/session';
import type { Workout } from '../model/types';
import { Icon, Muted } from '../ui/common';
import { NavIconButton, SectionHeader } from '../ui/ios';
import Swipeable from '../ui/Swipeable';
import PlanPicker from '../ui/PlanPicker';
import Calendar, { typeColor, typeRing } from '../ui/Calendar';

const byDateDesc = (a: Workout, b: Workout) =>
  a.date === b.date ? (a.startedAt < b.startedAt ? 1 : -1) : a.date < b.date ? 1 : -1;

export function verdictCounts(w: Workout, all: Workout[]) {
  const ex = getState().exercises;
  const c = { progress: 0, stable: 0, regress: 0 };
  for (const e of w.entries) {
    const x = ex.find((x) => x.id === e.exerciseId);
    if (!x) continue;
    const v = compare(all, w, e, x).verdict;
    if (v === 'progress' || v === 'stable' || v === 'regress') c[v]++;
  }
  return c;
}

const sets = (w: Workout) => w.entries.reduce((a, e) => a + e.sets.filter((s) => !s.warmup).length, 0);

/** Месяц и день календаря переживают уход на другой экран, но не смену суток */
let calMemo: { day: string; month: { y: number; m: number }; selected: string } | null = null;

export default function WorkoutsScreen() {
  const nav = useNav();
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const templates = useStore(selectTemplates);
  const [newOn, setNewOn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<Workout | null>(null);

  const t = today();
  const active = workouts.filter(isActive).sort(byDateDesc)[0];
  const planned = plannedByDate(workouts);
  const done = workouts.filter((w) => w.finishedAt).sort(byDateDesc);
  const todayPlan = plannedToday(workouts, t);

  const [cal, setCalState] = useState(() =>
    calMemo?.day === t ? calMemo : { day: t, month: { y: Number(t.slice(0, 4)), m: Number(t.slice(5, 7)) - 1 }, selected: t });
  const setCal = (patch: Partial<typeof cal>) => {
    calMemo = { ...cal, ...patch };
    setCalState(calMemo);
  };
  const { month, selected } = cal;
  const dayWorkouts = done.filter((w) => w.date === selected);
  const dayPlanned = planned.filter((w) => w.date === selected);

  const start = (d: Workout) => {
    if (active) return setBusy(true);
    upsertWorkout(startWorkout(forStart(d, t)));
    nav.push({ name: 'session', id: d.id });
  };

  const exName = (id: string) => exercises.find((e) => e.id === id)?.name ?? '—';

  return (
    <Page className="pb-32">
      <Navbar
        title="Тренировки"
        right={<NavIconButton kind="list" label="Упражнения" onClick={() => nav.push({ name: 'exercises' })} />}
      />

      {/* ── Главный блок */}
      <div className="px-4">
        {active ? (
          <Hero
            eyebrow="Идёт тренировка"
            title={active.title}
            meta={`${active.entries.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0)} из ${active.entries.reduce((a, e) => a + e.sets.length, 0)} подходов`}
            lines={active.entries.map((e) => exName(e.exerciseId))}
            primary={{ label: 'Продолжить', icon: 'play_fill', onClick: () => nav.push({ name: 'session', id: active.id }) }}
          />
        ) : todayPlan ? (
          <Hero
            eyebrow="Сегодня у тебя"
            title={todayPlan.title}
            meta={`${todayPlan.entries.length} упр. · ${sets(todayPlan)} подходов`}
            lines={todayPlan.entries.map((e) => exName(e.exerciseId))}
            primary={{ label: 'Начать', icon: 'play_fill', onClick: () => start(todayPlan), disabled: !todayPlan.entries.length }}
            secondary={{ label: 'Изменить', onClick: () => nav.push({ name: 'plan', id: todayPlan.id }) }}
          />
        ) : null}
      </div>

      {/* ── Календарь: сделанные и запланированные */}
      <SectionHeader title="Календарь" />
      <section className="mx-4 rounded-[26px] overflow-hidden bg-white dark:bg-[#1c1c1e]">
        <div className="p-4">
          <Calendar
            workouts={done}
            planned={planned}
            month={month}
            onMonth={(m) => setCal({ month: m })}
            selected={selected}
            onSelect={(d) => setCal({ selected: d })}
            today={t}
          />
        </div>
        {/* Выбранный день — часть той же карточки */}
        <List nested className="!my-0 border-t border-black/10 dark:border-white/10">
          {dayPlanned.map((w) => (
            <Swipeable key={w.id} onAction={() => deleteWorkout(w.id)}>
              <ListItem
                component="div"
                link
                onClick={() => nav.push({ name: 'plan', id: w.id })}
                media={<span className={`block w-2.5 h-2.5 rounded-full border-2 ${typeRing(w.title)}`} />}
                title={w.title}
                subtitle={`${dayLabel(w.date)} · ${w.entries.length} упр.`}
                after={w.date < t ? <span className="text-orange-600 dark:text-orange-400">Просрочена</span> : 'В плане'}
              />
            </Swipeable>
          ))}
          {selected < t && dayPlanned.map((w) => (
            <ListItem
              key={`move-${w.id}`}
              link
              chevron={false}
              title={<span className="text-primary">Перенести на сегодня{dayPlanned.length > 1 ? `: ${w.title}` : ''}</span>}
              onClick={() => {
                upsertWorkout(reschedule(w, t, t));
                setCal({ selected: t, month: { y: Number(t.slice(0, 4)), m: Number(t.slice(5, 7)) - 1 } });
              }}
            />
          ))}
          {dayWorkouts.map((w) => {
              const c = verdictCounts(w, workouts);
              return (
                <Swipeable key={w.id} onAction={() => setToDelete(w)}>
                <ListItem
                  component="div"
                  link
                  onClick={() => nav.push({ name: 'workout', id: w.id })}
                  media={<span className={`block w-2.5 h-2.5 rounded-full ${typeColor(w.title)}`} />}
                  title={w.title}
                  subtitle={`${fmtDate(w.date)} · ${w.entries.length} упр.${w.source === 'notion' ? ' · из Notion' : ''}`}
                  after={
                    <span className="flex gap-2 text-[15px] tabular-nums">
                      {c.progress > 0 && <span className="text-green-600 dark:text-green-400">↑{c.progress}</span>}
                      {c.stable > 0 && <span className="text-black/45 dark:text-white/45">={c.stable}</span>}
                      {c.regress > 0 && <span className="text-red-500">↓{c.regress}</span>}
                    </span>
                  }
                />
                </Swipeable>
              );
            })}
          {!dayWorkouts.length && !dayPlanned.length && selected < t && (
            <ListItem title={<Muted>{fmtDate(selected)} — тренировок нет</Muted>} />
          )}
          {selected >= t && (
            <ListItem
              link
              chevron={false}
              title={<span className="text-primary">Запланировать на {dayInline(selected)}</span>}
              onClick={() => setNewOn(selected)}
            />
          )}
        </List>
      </section>

      {/* ── Шаблоны: список на своём экране */}
      <List strong inset className="!mt-7">
        <ListItem
          link
          title="Шаблоны"
          after={templates.length || ''}
          media={<Icon name="doc_on_doc" className="!text-[22px] text-primary" />}
          onClick={() => nav.push({ name: 'templates' })}
        />
      </List>

      <PlanPicker date={newOn} onClose={() => setNewOn(null)} />

      <Dialog
        opened={!!toDelete}
        onBackdropClick={() => setToDelete(null)}
        title="Удалить тренировку?"
        content={toDelete ? `${toDelete.title}, ${fmtDate(toDelete.date)}. Восстановить можно только из экспорта.` : ''}
        buttons={
          <>
            <DialogButton onClick={() => setToDelete(null)}>Отмена</DialogButton>
            <DialogButton strong className="!bg-red-500 !text-white" onClick={() => { if (toDelete) deleteWorkout(toDelete.id); setToDelete(null); }}>Удалить</DialogButton>
          </>
        }
      />
      <Dialog
        opened={busy}
        onBackdropClick={() => setBusy(false)}
        title="Уже идёт тренировка"
        content="Заверши или продолжи текущую, потом запускай следующую."
        buttons={<DialogButton onClick={() => setBusy(false)}>OK</DialogButton>}
      />
    </Page>
  );
}

function Hero({
  eyebrow, title, meta, lines, primary, secondary,
}: {
  eyebrow: string;
  title: string;
  meta: string;
  lines: string[];
  primary: { label: string; icon: string; onClick: () => void; disabled?: boolean };
  secondary?: { label: string; onClick: () => void };
}) {
  return (
    <div className="rounded-[26px] p-5 text-white bg-gradient-to-br from-[#0a84ff] via-[#2f6bff] to-[#5e5ce6] shadow-[0_12px_30px_-12px_rgba(10,132,255,0.6)]">
      <div className="text-[13px] font-semibold uppercase tracking-wide opacity-80">{eyebrow}</div>
      <div className="text-[34px] font-bold leading-tight mt-0.5">{title}</div>
      <div className="text-[15px] opacity-85 mt-0.5">{meta}</div>
      {lines.length > 0 && (
        <div className="mt-3 text-[15px] leading-snug opacity-95">
          {lines.slice(0, 3).join(' · ')}
          {lines.length > 3 && <span className="opacity-70"> · ещё {lines.length - 3}</span>}
        </div>
      )}
      <div className="flex gap-2 mt-4">
        <button
          disabled={primary.disabled}
          onClick={primary.onClick}
          className="flex-1 h-12 rounded-full bg-white text-[#0a63ff] text-[17px] font-semibold flex items-center justify-center gap-1.5 active:opacity-80 disabled:opacity-50"
        >
          <Icon name={primary.icon} className="!text-[17px]" /> {primary.label}
        </button>
        {secondary && (
          <button onClick={secondary.onClick} className="h-12 px-5 rounded-full bg-white/20 text-white text-[17px] font-semibold active:opacity-80">
            {secondary.label}
          </button>
        )}
      </div>
    </div>
  );
}
