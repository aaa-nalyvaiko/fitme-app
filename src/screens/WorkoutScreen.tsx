import { useMemo, useState } from 'react';
import {
  Actions, ActionsButton, ActionsGroup, ActionsLabel, Block, Button, Dialog, DialogButton, Link, List,
  ListInput, ListItem, Navbar, NavbarBackLink, Page,
} from 'konsta/react';
import { buildEntry, deleteWorkout, finishWorkout, fmtDate, uid, upsertWorkout, useStore } from '../model/store';
import ExercisePicker from '../ui/ExercisePicker';
import SetActions from '../ui/SetActions';
import { applyGroups, groupsOf, inSuperset, moveInSets } from '../logic/supersets';
import { useNav } from '../nav';
import { compare, findPrevious, fmt, isRepsBased, load, summaryLabel } from '../logic/progress';
import { VerdictBadge } from '../ui/common';
import type { Exercise, Workout, WorkoutEntry, WorkoutSet } from '../model/types';
import { Icon, Muted, NumInput, SetTag } from '../ui/common';
import { NavIconButton, SectionHeader } from '../ui/ios';

export default function WorkoutScreen({ id }: { id: string }) {
  const nav = useNav();
  const workout = useStore((d) => d.workouts.find((w) => w.id === id));
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const [picker, setPicker] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [techFor, setTechFor] = useState<Exercise | null>(null);
  // Завершённые тренировки открываются на просмотр, править — по «Изм.»
  const [editing, setEditing] = useState(() => !workout?.finishedAt);

  if (!workout) {
    return (
      <Page>
        <Navbar title="Тренировка" left={<NavbarBackLink text="Назад" onClick={nav.back} />} />
        <Block>Тренировка не найдена.</Block>
      </Page>
    );
  }
  const active = !workout.finishedAt;
  const exById = (eid: string) => exercises.find((e) => e.id === eid);
  const save = (w: Workout) => upsertWorkout(w);
  const setEntry = (entryId: string, fn: (e: WorkoutEntry) => WorkoutEntry) =>
    save({ ...workout, entries: workout.entries.map((e) => (e.id === entryId ? fn(e) : e)) });

  const addExercise = (ex: Exercise) => {
    save({ ...workout, entries: [...workout.entries, buildEntry(ex, workouts, workout)] });
    setPicker(false);
  };

  const undone = workout.entries.reduce((a, e) => a + e.sets.filter((s) => !s.done).length, 0);

  const finish = () => {
    finishWorkout(workout);
    setConfirmFinish(false);
    nav.reset();
    nav.push({ name: 'summary', id: workout.id });
  };

  const groups = groupsOf(workout.entries);
  const menuEntry = workout.entries.find((e) => e.id === menuFor);
  const menuIdx = menuEntry ? workout.entries.indexOf(menuEntry) : -1;
  const move = (dir: -1 | 1) => {
    save({ ...workout, entries: moveInSets(workout.entries, groups, menuIdx, dir) });
    setMenuFor(null);
  };

  return (
    <Page className="pb-24">
      <Navbar
        title={workout.title}
        subtitle={active ? `обзор · ${fmtDate(workout.date)}` : fmtDate(workout.date)}
        left={<NavbarBackLink text="Назад" onClick={nav.back} />}
        right={
          active ? (
            <Link onClick={() => (undone ? setConfirmFinish(true) : finish())}>
              <b>Завершить</b>
            </Link>
          ) : editing ? (
            <NavIconButton kind="check" label="Готово" onClick={() => setEditing(false)} />
          ) : (
            <NavIconButton kind="edit" label="Изменить тренировку" onClick={() => setEditing(true)} />
          )
        }
      />

      {!editing && (
        <>
          {workout.entries.map((entry, i) => {
            const ex = exById(entry.exerciseId);
            return ex ? <ReadEntry key={entry.id} index={i} entry={entry} ex={ex} workout={workout} workouts={workouts} /> : null;
          })}
          {!workout.entries.length && (
            <Block className="text-center !mt-10">
              <Muted>В этой тренировке нет упражнений.</Muted>
            </Block>
          )}
          <Block inset className="!mt-6">
            <Button large rounded tonal onClick={() => nav.push({ name: 'summary', id: workout.id })}>
              <Icon name="chart_bar_alt_fill" className="!text-[18px] mr-1.5" />
              Итог и рекомендации
            </Button>
          </Block>
        </>
      )}
      {editing && (<>

      {workout.note && (
        <Block className="!mt-4">
          <Muted className="text-[15px]">{workout.note}</Muted>
        </Block>
      )}

      {workout.entries.map((entry, i) => {
        const ex = exById(entry.exerciseId);
        if (!ex) return null;
        return (
          <EntryCard
            key={entry.id}
            index={i}
            entry={entry}
            ex={ex}
            workout={workout}
            workouts={workouts}
            onChange={(fn) => setEntry(entry.id, fn)}
            onMenu={() => setMenuFor(entry.id)}
            onTech={() => setTechFor(ex)}
          />
        );
      })}

      {!workout.entries.length && (
        <Block className="text-center !mt-10">
          <Muted>Добавь первое упражнение — прошлые веса и повторы подставятся сами.</Muted>
        </Block>
      )}

      <Block inset className="!mt-6">
        <Button large rounded tonal onClick={() => setPicker(true)}>
          <Icon name="plus" className="!text-[18px] mr-1.5" />
          Добавить упражнение
        </Button>
      </Block>

      <SectionHeader title="Параметры" />
      <List strong inset>
        <ListInput
          label="Дата"
          type="date"
          value={workout.date}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.value && save({ ...workout, date: e.target.value })}
        />
        <ListInput
          label="Название"
          type="text"
          value={workout.title}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => save({ ...workout, title: e.target.value })}
        />
      </List>
      <List strong inset>
        <ListItem
          title={<span className="text-red-500">Удалить тренировку</span>}
          link
          chevron={false}
          onClick={() => setConfirmDelete(true)}
        />
      </List>
      </>)}

      <ExercisePicker
        opened={picker}
        onClose={() => setPicker(false)}
        exercises={exercises}
        workout={workout}
        workouts={workouts}
        onPick={addExercise}
      />

      <Actions opened={!!menuEntry} onBackdropClick={() => setMenuFor(null)}>
        <ActionsGroup>
          <ActionsLabel>{menuEntry && exById(menuEntry.exerciseId)?.name}</ActionsLabel>
          <ActionsButton onClick={() => move(-1)} disabled={menuIdx <= 0}>
            Переместить выше
          </ActionsButton>
          <ActionsButton onClick={() => move(1)} disabled={menuIdx >= workout.entries.length - 1}>
            Переместить ниже
          </ActionsButton>
          <SetActions groups={groups} idx={menuIdx} onChange={(g) => { save({ ...workout, entries: applyGroups(workout.entries, g) }); setMenuFor(null); }} />
          <ActionsButton
            onClick={() => {
              if (menuEntry) setEntry(menuEntry.id, (e) => ({ ...e, sets: e.sets.slice(0, -1) }));
              setMenuFor(null);
            }}
          >
            Удалить последний подход
          </ActionsButton>
          <ActionsButton
            className="!text-red-500"
            onClick={() => {
              save({ ...workout, entries: workout.entries.filter((e) => e.id !== menuFor) });
              setMenuFor(null);
            }}
          >
            Удалить упражнение
          </ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton bold onClick={() => setMenuFor(null)}>
            Отмена
          </ActionsButton>
        </ActionsGroup>
      </Actions>

      <Dialog
        opened={confirmFinish}
        onBackdropClick={() => setConfirmFinish(false)}
        title="Завершить тренировку?"
        content={`Неотмеченные подходы (${undone}) не сохранятся. Отметь их галочкой, если выполнила.`}
        buttons={
          <>
            <DialogButton onClick={() => setConfirmFinish(false)}>Отмена</DialogButton>
            <DialogButton strong onClick={finish}>
              Завершить
            </DialogButton>
          </>
        }
      />

      <Dialog
        opened={confirmDelete}
        onBackdropClick={() => setConfirmDelete(false)}
        title="Удалить тренировку?"
        content="Её нельзя будет восстановить, если нет экспорта."
        buttons={
          <>
            <DialogButton onClick={() => setConfirmDelete(false)}>Отмена</DialogButton>
            <DialogButton
              strong
              className="!bg-red-500 !text-white"
              onClick={() => {
                deleteWorkout(workout.id);
                nav.back();
              }}
            >
              Удалить
            </DialogButton>
          </>
        }
      />

      <Dialog
        opened={!!techFor}
        onBackdropClick={() => setTechFor(null)}
        title={techFor?.name}
        content={
          <div className="text-left space-y-1">
            <div>{techFor?.technique || 'Заметок по технике нет.'}</div>
            {techFor?.repMin != null && (
              <div className="opacity-60">
                Диапазон {techFor.repMin}–{techFor.repMax} · шаг {techFor.step ?? '—'} кг
                {techFor.twoDumbbells ? ' · вес за одну гантель' : ''}
              </div>
            )}
          </div>
        }
        buttons={<DialogButton onClick={() => setTechFor(null)}>OK</DialogButton>}
      />
    </Page>
  );
}

function EntryCard({
  index, entry, ex, workout, workouts, onChange, onMenu, onTech,
}: {
  index: number;
  entry: WorkoutEntry;
  ex: Exercise;
  workout: Workout;
  workouts: Workout[];
  onChange: (fn: (e: WorkoutEntry) => WorkoutEntry) => void;
  onMenu: () => void;
  onTech: () => void;
}) {
  const prev = useMemo(() => findPrevious(workouts, ex.id, workout), [workouts, ex.id, workout]);
  const reps = isRepsBased(ex);
  const prevSets = prev?.entry.sets.filter((s) => s.done) ?? [];

  const patchSet = (sid: string, patch: Partial<WorkoutSet>, isEdit = true) =>
    onChange((e) => ({
      ...e,
      sets: e.sets.map((s) => (s.id === sid ? { ...s, ...patch, edits: s.edits + (isEdit && !s.done ? 1 : 0) } : s)),
    }));

  const addSet = () =>
    onChange((e) => {
      const last = e.sets[e.sets.length - 1];
      return {
        ...e,
        sets: [
          ...e.sets,
          { id: uid(), weight: last?.weight ?? null, reps: last?.reps ?? null, warmup: false, done: false, edits: 0 },
        ],
      };
    });

  let workNo = 0;
  return (
    <>
      <div className="flex items-start gap-2 px-4 mt-7 mb-1.5">
        <button className="flex-1 text-left" onClick={onTech}>
          <div className="text-[17px] font-semibold leading-snug">
            <span className="text-black/35 dark:text-white/35 mr-1.5 tabular-nums">{index + 1}</span>
            {ex.name}
            {inSuperset(groupsOf(workout.entries), index) && <SetTag className="ml-2" />}
          </div>
          <div className="text-[13px] mt-0.5">
            {prev ? (
              <Muted>
                Прошлый раз, {fmtDate(prev.workout.date)}: {summaryLabel(prev.entry, ex)}
              </Muted>
            ) : (
              <Muted>Первый раз — прошлых данных нет</Muted>
            )}
          </div>
        </button>
        <button aria-label="Действия" onClick={onMenu} className="text-primary pt-0.5">
          <Icon name="ellipsis_circle" className="!text-[24px]" />
        </button>
      </div>

      <List strong inset className="!my-0">
        <li className="px-4 pt-2 pb-1 grid grid-cols-[44px_1fr_1fr_44px] gap-2 text-[12px] uppercase tracking-wide text-black/40 dark:text-white/40">
          <span>Подход</span>
          <span className="text-center">{reps ? '' : ex.twoDumbbells ? 'Кг / гант.' : 'Вес, кг'}</span>
          <span className="text-center">Повторы</span>
          <span className="text-center">✓</span>
        </li>
        {entry.sets.map((s, i) => {
          if (!s.warmup) workNo++;
          const p = prevSets[i];
          return (
            <li
              key={s.id}
              className={`px-4 py-1.5 grid grid-cols-[44px_1fr_1fr_44px] gap-2 items-center ${s.done ? 'bg-green-500/10' : ''}`}
            >
              <button
                aria-label="Разминочный подход"
                className={`h-9 rounded-lg text-[15px] font-semibold tabular-nums ${
                  s.warmup ? 'text-orange-500 bg-orange-500/10' : 'text-black/60 dark:text-white/60'
                }`}
                onClick={() => patchSet(s.id, { warmup: !s.warmup }, false)}
              >
                {s.warmup ? 'Р' : workNo}
              </button>
              {reps ? (
                <span />
              ) : (
                <NumInput
                  label="Вес"
                  value={s.weight}
                  placeholder={p?.weight != null ? String(p.weight) : 'кг'}
                  dim={!s.done && s.edits === 0}
                  onChange={(v) => patchSet(s.id, { weight: v })}
                />
              )}
              <NumInput
                label="Повторы"
                decimal={false}
                value={s.reps}
                placeholder={p?.reps != null ? String(p.reps) : '—'}
                dim={!s.done && s.edits === 0}
                onChange={(v) => patchSet(s.id, { reps: v })}
              />
              <button
                aria-label={s.done ? 'Снять отметку' : 'Отметить подход'}
                className={`h-9 rounded-lg flex items-center justify-center ${
                  s.done ? 'bg-green-500 text-white' : 'bg-black/5 dark:bg-white/10 text-black/30 dark:text-white/30'
                }`}
                onClick={() =>
                  patchSet(s.id, { done: !s.done, doneAt: !s.done ? new Date().toISOString() : undefined }, false)
                }
              >
                <Icon name="checkmark_alt" className="!text-[18px]" />
              </button>
            </li>
          );
        })}
        <li className="px-4 py-2 flex items-center justify-between">
          <button className="text-primary text-[17px] flex items-center gap-1" onClick={addSet}>
            <Icon name="plus" className="!text-[16px]" /> Подход
          </button>
          <Muted className="text-[13px]">
            {ex.repMin != null ? `цель ${ex.repMin}–${ex.repMax}` : reps ? 'по повторам' : ''}
          </Muted>
        </li>
        <li className="px-4 pb-3">
          <textarea
            rows={1}
            placeholder="Заметка: хват, боль, ощущения…"
            className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-black/30 dark:placeholder:text-white/30"
            value={entry.note}
            onChange={(e) => onChange((x) => ({ ...x, note: e.target.value }))}
          />
        </li>
      </List>
    </>
  );
}

/** Просмотр упражнения завершённой тренировки */
function ReadEntry({ index, entry, ex, workout, workouts }: { index: number; entry: WorkoutEntry; ex: Exercise; workout: Workout; workouts: Workout[] }) {
  const c = compare(workouts, workout, entry, ex);
  const reps = isRepsBased(ex);
  let n = 0;
  return (
    <>
      <div className="flex items-center gap-2 px-4 mt-6 mb-1.5">
        <div className="flex-1 text-[17px] font-semibold leading-snug">
          <span className="text-black/35 dark:text-white/35 mr-1.5 tabular-nums">{index + 1}</span>
          {ex.name}
          {inSuperset(groupsOf(workout.entries), index) && <SetTag className="ml-2" />}
        </div>
        <VerdictBadge v={c.verdict} withLabel />
      </div>
      <List strong inset className="!my-0">
        {entry.sets.map((s) => {
          if (!s.warmup) n++;
          return (
            <li key={s.id} className="px-4 py-2 flex items-center gap-3 text-[16px]">
              <span className={`w-6 text-center font-semibold tabular-nums ${s.warmup ? 'text-orange-500' : 'text-black/40 dark:text-white/40'}`}>
                {s.warmup ? 'Р' : n}
              </span>
              <span className="flex-1 tabular-nums">
                {reps || s.weight == null ? `${s.reps ?? '—'} повт.` : `${fmt(s.weight)} кг × ${s.reps ?? '—'}`}
                {ex.twoDumbbells && s.weight != null && <Muted className="text-[13px] ml-1.5">({fmt(load(s, ex))} кг всего)</Muted>}
              </span>
              {s.durationSec != null && <Muted className="text-[13px] tabular-nums">{Math.floor(s.durationSec / 60)}:{String(s.durationSec % 60).padStart(2, '0')}</Muted>}
            </li>
          );
        })}
        {!entry.sets.length && <li className="px-4 py-2"><Muted>Подходы не записаны</Muted></li>}
        {entry.note && (
          <li className="px-4 py-2 text-[14px]">
            <Muted>{entry.note}</Muted>
          </li>
        )}
      </List>
    </>
  );
}
