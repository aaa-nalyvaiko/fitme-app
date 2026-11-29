import { useState } from 'react';
import {
  Actions, ActionsButton, ActionsGroup, ActionsLabel, Block, BlockFooter, BlockTitle, Button, Dialog, DialogButton,
  List, ListInput, ListItem, Navbar, NavbarBackLink, Page, Stepper,
} from 'konsta/react';
import { buildEntry, deleteWorkout, fmtDate, isActive, today, uid, upsertWorkout, useStore } from '../model/store';
import { useNav } from '../nav';
import { findPrevious, isRepsBased, recommend, summaryLabel } from '../logic/progress';
import { startWorkout } from '../logic/session';
import type { Exercise, Workout } from '../model/types';
import ExercisePicker from '../ui/ExercisePicker';
import { Icon, Muted, NumInput } from '../ui/common';

/** Создание тренировки: упражнения, число подходов, порядок. Ввод цифр — уже в процессе. */
export default function PlanScreen({ id }: { id: string }) {
  const nav = useNav();
  const workout = useStore((d) => d.workouts.find((w) => w.id === id));
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const [picker, setPicker] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const otherActive = workouts.some((w) => w.id !== id && isActive(w));

  if (!workout) return null;
  const save = (w: Workout) => upsertWorkout(w);
  const exById = (eid: string) => exercises.find((e) => e.id === eid);

  const add = (ex: Exercise) => {
    save({ ...workout, entries: [...workout.entries, buildEntry(ex, workouts, workout)] });
    setPicker(false);
  };

  const setCount = (entryId: string, n: number) =>
    save({
      ...workout,
      entries: workout.entries.map((e) => {
        if (e.id !== entryId) return e;
        if (n < 1) return e;
        if (n < e.sets.length) return { ...e, sets: e.sets.slice(0, n) };
        const last = e.sets[e.sets.length - 1];
        const extra = Array.from({ length: n - e.sets.length }, () => ({
          id: uid(), weight: last?.weight ?? null, reps: last?.reps ?? null, warmup: false, done: false, edits: 0,
        }));
        return { ...e, sets: [...e.sets, ...extra] };
      }),
    });

  const toggleWarmup = (entryId: string) =>
    save({
      ...workout,
      entries: workout.entries.map((e) => {
        if (e.id !== entryId) return e;
        if (e.sets[0]?.warmup) return { ...e, sets: e.sets.slice(1) };
        const first = e.sets.find((s) => !s.warmup);
        const w = first?.weight != null ? Math.round((first.weight * 0.5) / 2.5) * 2.5 : null;
        return { ...e, sets: [{ id: uid(), weight: w, reps: 15, warmup: true, done: false, edits: 0 }, ...e.sets] };
      }),
    });

  const menuEntry = workout.entries.find((e) => e.id === menuFor);
  const menuIdx = menuEntry ? workout.entries.indexOf(menuEntry) : -1;
  const move = (dir: -1 | 1) => {
    const arr = [...workout.entries];
    const j = menuIdx + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[menuIdx], arr[j]] = [arr[j], arr[menuIdx]];
    save({ ...workout, entries: arr });
    setMenuFor(null);
  };

  const start = () => {
    if (otherActive) return setBusy(true);
    save(startWorkout({ ...workout, date: today() }));
    nav.replace({ name: 'session', id: workout.id });
  };

  /** Вес на сегодня — для всех рабочих подходов */
  const setWeight = (entryId: string, v: number | null) =>
    save({
      ...workout,
      entries: workout.entries.map((e) => (e.id !== entryId ? e : { ...e, sets: e.sets.map((s) => (s.warmup ? s : { ...s, weight: v })) })),
    });

  return (
    <Page className="pb-40">
      <Navbar
        title={`Черновик · ${workout.title}`}
        subtitle={fmtDate(workout.date)}
        left={<NavbarBackLink text="Тренировки" onClick={nav.back} />}
      />

      <BlockTitle>Упражнения</BlockTitle>
      {workout.entries.length > 0 ? (
        <List strong inset>
          {workout.entries.map((entry, i) => {
            const ex = exById(entry.exerciseId);
            if (!ex) return null;
            const prev = findPrevious(workouts, ex.id, workout);
            const work = entry.sets.filter((s) => !s.warmup).length;
            const workSets = entry.sets.filter((s) => !s.warmup);
            const workFirst = workSets[0];
            const mixed = new Set(workSets.map((s) => s.weight)).size > 1;
            const warm = entry.sets.some((s) => s.warmup);
            return (
              <ListItem
                key={entry.id}
                media={<span className="w-6 text-center text-black/35 dark:text-white/35 tabular-nums font-semibold">{i + 1}</span>}
                title={<span className="font-medium">{ex.name}</span>}
                after={
                  <button aria-label="Действия" className="text-primary" onClick={() => setMenuFor(entry.id)}>
                    <Icon name="ellipsis_circle" className="!text-[22px]" />
                  </button>
                }
                footer={
                  <div className="mt-1 space-y-2">
                    <div className="text-[13px]">
                      {prev ? `Прошлый раз, ${fmtDate(prev.workout.date)}: ${summaryLabel(prev.entry, ex)}` : 'Первый раз'}
                    </div>
                    {(() => {
                      const rec = prev ? prev.entry.recommendation ?? recommend(prev.entry, ex) : null;
                      if (!rec) return null;
                      const canApply = rec.weight != null && (rec.kind === 'increase' || rec.kind === 'decrease');
                      return (
                        <div className={`text-[13px] flex items-center gap-2 ${rec.kind === 'increase' ? 'text-green-700 dark:text-green-400' : rec.kind === 'decrease' ? 'text-orange-600 dark:text-orange-400' : ''}`}>
                          <Icon name={rec.kind === 'increase' ? 'arrow_up_circle_fill' : rec.kind === 'decrease' ? 'arrow_down_circle_fill' : 'equal_circle_fill'} className="!text-[15px]" />
                          <span className="flex-1">Сигнал: {rec.text}</span>
                          {canApply && workFirst?.weight !== rec.weight && (
                            <button className="text-primary font-semibold" onClick={() => setWeight(entry.id, rec.weight!)}>
                              Применить
                            </button>
                          )}
                        </div>
                      );
                    })()}
                    <div className="flex items-center gap-3">
                      <Stepper
                        small
                        raised
                        value={work}
                        onMinus={() => work > 1 && setCount(entry.id, entry.sets.length - 1)}
                        onPlus={() => setCount(entry.id, entry.sets.length + 1)}
                      />
                      <span className="text-[14px] text-black dark:text-white">
                        {work} {work === 1 ? 'подход' : work < 5 ? 'подхода' : 'подходов'}
                        {warm ? ' + разм.' : ''}
                      </span>
                      {!isRepsBased(ex) && (
                        <div className="ml-auto w-[92px]">
                          <NumInput
                            label="Вес на сегодня"
                            value={workFirst?.weight ?? null}
                            placeholder="кг"
                            onChange={(v) => setWeight(entry.id, v)}
                          />
                        </div>
                      )}
                    </div>
                    {!isRepsBased(ex) && (
                      <div className="text-[12px] text-right -mt-1">
                        вес{ex.twoDumbbells ? ' одной гантели' : ''}, кг{mixed ? ' · был разный по подходам' : ''}
                      </div>
                    )}
                  </div>
                }
              />
            );
          })}
        </List>
      ) : (
        <Block strong inset className="text-center">
          <Muted>Выбери упражнения под настроение. Веса и повторы подставятся из прошлого раза — вводить их будешь по ходу.</Muted>
        </Block>
      )}

      <Block inset>
        <Button large rounded tonal onClick={() => setPicker(true)}>
          <Icon name="plus" className="!text-[18px] mr-1.5" />
          Добавить упражнение
        </Button>
      </Block>

      <BlockTitle>Параметры</BlockTitle>
      <List strong inset>
        <ListInput label="Название" type="text" value={workout.title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => save({ ...workout, title: e.target.value })} />
        <ListInput label="Дата" type="date" value={workout.date} onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.value && save({ ...workout, date: e.target.value })} />
      </List>
      <List strong inset>
        <ListItem link chevron={false} title={<span className="text-red-500">Удалить черновик</span>} onClick={() => setConfirmDelete(true)} />
      </List>
      <BlockFooter>Черновик сохраняется — можно собрать тренировку заранее и начать в зале.</BlockFooter>

      <div className="fixed left-0 right-0 bottom-0 z-30 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] bg-gradient-to-t from-[#f2f2f7] via-[#f2f2f7] dark:from-black dark:via-black to-transparent">
        <Button large rounded disabled={!workout.entries.length} onClick={start}>
          <Icon name="play_fill" className="!text-[18px] mr-1.5" />
          Начать тренировку
        </Button>
      </div>

      <ExercisePicker opened={picker} onClose={() => setPicker(false)} exercises={exercises} workout={workout} workouts={workouts} onPick={add} />

      <Actions opened={!!menuEntry} onBackdropClick={() => setMenuFor(null)}>
        <ActionsGroup>
          <ActionsLabel>{menuEntry && exById(menuEntry.exerciseId)?.name}</ActionsLabel>
          <ActionsButton onClick={() => { if (menuEntry) toggleWarmup(menuEntry.id); setMenuFor(null); }}>
            {menuEntry?.sets[0]?.warmup ? 'Убрать разминочный подход' : 'Добавить разминочный подход'}
          </ActionsButton>
          <ActionsButton onClick={() => move(-1)} disabled={menuIdx <= 0}>Переместить выше</ActionsButton>
          <ActionsButton onClick={() => move(1)} disabled={menuIdx >= workout.entries.length - 1}>Переместить ниже</ActionsButton>
          <ActionsButton className="!text-red-500" onClick={() => { save({ ...workout, entries: workout.entries.filter((e) => e.id !== menuFor) }); setMenuFor(null); }}>
            Удалить из тренировки
          </ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton bold onClick={() => setMenuFor(null)}>Отмена</ActionsButton>
        </ActionsGroup>
      </Actions>

      <Dialog
        opened={busy}
        onBackdropClick={() => setBusy(false)}
        title="Уже идёт тренировка"
        content="Заверши текущую тренировку, потом запускай эту."
        buttons={<DialogButton onClick={() => setBusy(false)}>OK</DialogButton>}
      />
      <Dialog
        opened={confirmDelete}
        onBackdropClick={() => setConfirmDelete(false)}
        title="Удалить черновик?"
        buttons={
          <>
            <DialogButton onClick={() => setConfirmDelete(false)}>Отмена</DialogButton>
            <DialogButton strong className="!text-red-500" onClick={() => { deleteWorkout(workout.id); nav.back(); }}>Удалить</DialogButton>
          </>
        }
      />
    </Page>
  );
}
