import { useState } from 'react';
import {
  Actions, ActionsButton, ActionsGroup, ActionsLabel, Block, BlockTitle, Dialog, DialogButton, List, ListItem, Navbar, Page,
} from 'konsta/react';
import { fmtDate, getState, isActive, isPlanned, today, uid, upsertWorkout, useStore } from '../model/store';
import { useNav } from '../nav';
import { compare } from '../logic/progress';
import { startWorkout } from '../logic/session';
import type { Workout } from '../model/types';
import { Icon, Muted } from '../ui/common';
import Calendar, { typeColor } from '../ui/Calendar';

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
const dayLabel = (d: string) => {
  const t = today();
  if (d === t) return 'Сегодня';
  const tm = new Date(t);
  tm.setDate(tm.getDate() + 1);
  const tom = `${tm.getFullYear()}-${String(tm.getMonth() + 1).padStart(2, '0')}-${String(tm.getDate()).padStart(2, '0')}`;
  if (d === tom) return 'Завтра';
  return fmtDate(d);
};

/** Подсказка по сплиту «низ–верх»: чередуем от последней завершённой */
function splitSuggestion(done: Workout[]): string | null {
  const last = done.find((w) => /^(верх|низ)/i.test(w.title));
  if (!last) return null;
  return /^верх/i.test(last.title) ? 'Низ' : 'Верх';
}

export default function WorkoutsScreen() {
  const nav = useNav();
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const [chooser, setChooser] = useState(false);
  const [busy, setBusy] = useState(false);

  const t = today();
  const active = workouts.filter(isActive).sort(byDateDesc)[0];
  const drafts = workouts.filter(isPlanned).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const done = workouts.filter((w) => w.finishedAt).sort(byDateDesc);
  const todayDraft = drafts.find((w) => w.date === t) ?? drafts.find((w) => w.date < t);
  const suggestion = splitSuggestion(done);

  const lastDay = done[0]?.date ?? t;
  const [month, setMonth] = useState(() => ({ y: Number(lastDay.slice(0, 4)), m: Number(lastDay.slice(5, 7)) - 1 }));
  const [selected, setSelected] = useState<string | null>(done[0]?.date ?? null);
  const dayWorkouts = done.filter((w) => w.date === selected);

  const newDraft = (title: string) => {
    const w: Workout = { id: uid(), date: t, title, note: '', entries: [], startedAt: new Date().toISOString(), status: 'planned' };
    upsertWorkout(w);
    setChooser(false);
    nav.push({ name: 'plan', id: w.id });
  };

  const start = (d: Workout) => {
    if (active) return setBusy(true);
    upsertWorkout(startWorkout({ ...d, date: t }));
    nav.push({ name: 'session', id: d.id });
  };

  const exName = (id: string) => exercises.find((e) => e.id === id)?.name ?? '—';

  return (
    <Page className="pb-32">
      <Navbar title="Тренировки" />

      {/* ── Главный блок */}
      <div className="px-4 mt-4">
        {active ? (
          <Hero
            eyebrow="Идёт тренировка"
            title={active.title}
            meta={`${active.entries.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0)} из ${active.entries.reduce((a, e) => a + e.sets.length, 0)} подходов`}
            lines={active.entries.map((e) => exName(e.exerciseId))}
            primary={{ label: 'Продолжить', icon: 'play_fill', onClick: () => nav.push({ name: 'session', id: active.id }) }}
          />
        ) : todayDraft ? (
          <Hero
            eyebrow={todayDraft.date === t ? 'Сегодня у тебя' : `Черновик на ${fmtDate(todayDraft.date)}`}
            title={todayDraft.title}
            meta={`${todayDraft.entries.length} упр. · ${sets(todayDraft)} подходов`}
            lines={todayDraft.entries.map((e) => exName(e.exerciseId))}
            primary={{ label: 'Начать', icon: 'play_fill', onClick: () => start(todayDraft), disabled: !todayDraft.entries.length }}
            secondary={{ label: 'Изменить', onClick: () => nav.push({ name: 'plan', id: todayDraft.id }) }}
          />
        ) : (
          <Hero
            eyebrow={suggestion ? 'Сегодня по сплиту' : 'Сегодня'}
            title={suggestion ?? 'Новая тренировка'}
            meta={done[0] ? `Последняя: ${done[0].title}, ${fmtDate(done[0].date)}` : 'Собери план — веса подставятся из прошлого раза'}
            lines={[]}
            primary={{ label: 'Собрать тренировку', icon: 'plus', onClick: () => (suggestion ? newDraft(suggestion) : setChooser(true)) }}
            secondary={suggestion ? { label: 'Другая', onClick: () => setChooser(true) } : undefined}
          />
        )}
      </div>

      {/* ── Черновики */}
      <div className="flex items-end justify-between pr-4">
        <BlockTitle>Черновики</BlockTitle>
        <button className="text-primary text-[15px] flex items-center gap-1 mb-2" onClick={() => setChooser(true)}>
          <Icon name="plus" className="!text-[15px]" /> Новый
        </button>
      </div>
      {drafts.length ? (
        <List strong inset>
          {drafts.map((d) => (
            <ListItem
              key={d.id}
              link
              onClick={() => nav.push({ name: 'plan', id: d.id })}
              media={<span className={`block w-2.5 h-2.5 rounded-full ${typeColor(d.title)}`} />}
              title={d.title}
              subtitle={d.entries.length ? d.entries.map((e) => exName(e.exerciseId)).join(', ') : 'пусто'}
              after={<span className={d.date === t ? 'text-primary font-semibold' : ''}>{dayLabel(d.date)}</span>}
            />
          ))}
        </List>
      ) : (
        <Block strong inset>
          <Muted className="text-[15px]">Собери тренировки заранее — например, «Верх А» и «Низ Б» — и запускай в зале одним тапом.</Muted>
        </Block>
      )}

      {/* ── История: календарь */}
      <BlockTitle>История</BlockTitle>
      <Block strong inset>
        <Calendar workouts={done} month={month} onMonth={setMonth} selected={selected} onSelect={setSelected} today={t} />
      </Block>
      {selected && (
        <List strong inset>
          {dayWorkouts.length ? (
            dayWorkouts.map((w) => {
              const c = verdictCounts(w, workouts);
              return (
                <ListItem
                  key={w.id}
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
              );
            })
          ) : (
            <ListItem title={<Muted>{fmtDate(selected)} — тренировок нет</Muted>} />
          )}
        </List>
      )}

      <Actions opened={chooser} onBackdropClick={() => setChooser(false)}>
        <ActionsGroup>
          <ActionsLabel>Новый черновик</ActionsLabel>
          <ActionsButton onClick={() => newDraft('Верх')}>Верх</ActionsButton>
          <ActionsButton onClick={() => newDraft('Низ')}>Низ</ActionsButton>
          <ActionsButton onClick={() => newDraft('Тренировка')}>Другое</ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton bold onClick={() => setChooser(false)}>Отмена</ActionsButton>
        </ActionsGroup>
      </Actions>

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
