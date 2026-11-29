import { useState } from 'react';
import {
  Actions, ActionsButton, ActionsGroup, ActionsLabel, Block, BlockTitle, Button, List, ListItem, Navbar, Page,
} from 'konsta/react';
import { fmtDate, getState, isPlanned, today, uid, upsertWorkout, useStore } from '../model/store';
import { useNav } from '../nav';
import { compare } from '../logic/progress';
import type { Workout } from '../model/types';
import { Icon, Muted } from '../ui/common';

const sortDesc = (a: Workout, b: Workout) =>
  a.date === b.date ? (a.startedAt < b.startedAt ? 1 : -1) : a.date < b.date ? 1 : -1;

function counts(w: Workout, all: Workout[]) {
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

export default function WorkoutsScreen() {
  const nav = useNav();
  const workouts = useStore((d) => d.workouts);
  const [chooser, setChooser] = useState(false);
  const active = workouts.filter((w) => !w.finishedAt).sort(sortDesc);
  const done = workouts.filter((w) => w.finishedAt).sort(sortDesc);

  const start = (title: string) => {
    const w: Workout = { id: uid(), date: today(), title, note: '', entries: [], startedAt: new Date().toISOString(), status: 'planned' };
    upsertWorkout(w);
    setChooser(false);
    nav.push({ name: 'plan', id: w.id });
  };

  return (
    <Page className="pb-32">
      <Navbar large transparent centerTitle title="Тренировки" />

      {active.map((w) => (
        <Block key={w.id} strong inset className="!my-4">
          <button className="w-full text-left" onClick={() => nav.push({ name: isPlanned(w) ? 'plan' : 'session', id: w.id })}>
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-primary/15 text-primary flex items-center justify-center">
                <Icon name={isPlanned(w) ? 'square_pencil' : 'flame_fill'} className="!text-[20px]" />
              </span>
              <div className="flex-1">
                <div className="font-semibold text-[17px]">{isPlanned(w) ? 'Черновик' : 'Идёт тренировка'} · {w.title}</div>
                <Muted className="text-[15px]">
                  {fmtDate(w.date)} · упражнений: {w.entries.length}
                </Muted>
              </div>
              <Icon name="chevron_right" className="!text-[17px] text-black/30 dark:text-white/30" />
            </div>
          </button>
        </Block>
      ))}

      {!active.length && (
        <Block inset className="!my-4">
          <Button large rounded onClick={() => setChooser(true)}>
            <Icon name="plus" className="!text-[18px] mr-1.5" />
            Начать тренировку
          </Button>
        </Block>
      )}

      {done.length > 0 && <BlockTitle>История</BlockTitle>}
      {done.length > 0 && (
        <List strong inset>
          {done.map((w) => {
            const c = counts(w, workouts);
            return (
              <ListItem
                key={w.id}
                link
                onClick={() => nav.push({ name: 'workout', id: w.id })}
                title={w.title}
                subtitle={`${w.entries.length} упр.${w.source === 'notion' ? ' · из Notion' : ''}`}
                header={fmtDate(w.date)}
                after={
                  <span className="flex gap-2 text-[15px] tabular-nums">
                    {c.progress > 0 && <span className="text-green-600 dark:text-green-400">↑{c.progress}</span>}
                    {c.stable > 0 && <span className="text-black/45 dark:text-white/45">={c.stable}</span>}
                    {c.regress > 0 && <span className="text-red-500">↓{c.regress}</span>}
                  </span>
                }
              />
            );
          })}
        </List>
      )}

      {!workouts.length && (
        <Block className="text-center">
          <Muted>
            Пока пусто. Начни тренировку или импортируй историю из Notion во вкладке «Данные».
          </Muted>
        </Block>
      )}

      <Actions opened={chooser} onBackdropClick={() => setChooser(false)}>
        <ActionsGroup>
          <ActionsLabel>Какая тренировка?</ActionsLabel>
          <ActionsButton onClick={() => start('Верх')}>Верх</ActionsButton>
          <ActionsButton onClick={() => start('Низ')}>Низ</ActionsButton>
          <ActionsButton onClick={() => start('Тренировка')}>Другое</ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton bold onClick={() => setChooser(false)}>
            Отмена
          </ActionsButton>
        </ActionsGroup>
      </Actions>
    </Page>
  );
}
