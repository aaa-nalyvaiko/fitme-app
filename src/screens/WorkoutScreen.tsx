import { useMemo, useState } from 'react';
import {
  Actions, ActionsButton, ActionsGroup, ActionsLabel, Block, BlockTitle, Button, Dialog, DialogButton, Link, List,
  ListInput, ListItem, Navbar, NavbarBackLink, Page, Popup, Searchbar, Segmented, SegmentedButton,
} from 'konsta/react';
import { deleteWorkout, fmtDate, uid, upsertWorkout, useStore } from '../model/store';
import { useNav } from '../nav';
import { findPrevious, isRepsBased, recommend, summaryLabel } from '../logic/progress';
import type { Exercise, Workout, WorkoutEntry, WorkoutSet, Zone } from '../model/types';
import { Icon, Muted, NumInput } from '../ui/common';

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
    const prev = findPrevious(workouts, ex.id, workout);
    const sets: WorkoutSet[] = prev
      ? prev.entry.sets
          .filter((s) => s.done)
          .map((s) => ({ id: uid(), weight: s.weight, reps: s.reps, warmup: s.warmup, done: false, edits: 0 }))
      : [{ id: uid(), weight: null, reps: null, warmup: false, done: false, edits: 0 }];
    const entry: WorkoutEntry = { id: uid(), exerciseId: ex.id, note: '', sets };
    save({ ...workout, entries: [...workout.entries, entry] });
    setPicker(false);
  };

  const undone = workout.entries.reduce((a, e) => a + e.sets.filter((s) => !s.done).length, 0);

  const finish = () => {
    const entries = workout.entries
      .map((e) => {
        const sets = e.sets.filter((s) => s.done);
        const ex = exById(e.exerciseId);
        const next = { ...e, sets };
        return { ...next, recommendation: ex ? recommend(next, ex) ?? undefined : undefined };
      })
      .filter((e) => e.sets.length || e.note.trim());
    save({ ...workout, entries, finishedAt: new Date().toISOString() });
    setConfirmFinish(false);
    nav.replace({ name: 'summary', id: workout.id });
  };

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

  return (
    <Page className="pb-24">
      <Navbar
        title={workout.title}
        subtitle={active ? `${fmtDate(workout.date)} · идёт` : fmtDate(workout.date)}
        left={<NavbarBackLink text="Тренировки" onClick={nav.back} />}
        right={
          active ? (
            <Link onClick={() => (undone ? setConfirmFinish(true) : finish())}>
              <b>Завершить</b>
            </Link>
          ) : (
            <Link onClick={() => nav.push({ name: 'summary', id: workout.id })}>Итог</Link>
          )
        }
      />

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

      <BlockTitle>Параметры</BlockTitle>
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
              className="!text-red-500"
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

function ExercisePicker({
  opened, onClose, exercises, workout, workouts, onPick,
}: {
  opened: boolean;
  onClose: () => void;
  exercises: Exercise[];
  workout: Workout;
  workouts: Workout[];
  onPick: (e: Exercise) => void;
}) {
  const initial: Zone | 'all' = workout.title === 'Верх' || workout.title === 'Низ' ? workout.title : 'all';
  const [zone, setZone] = useState<Zone | 'all'>(initial);
  const [q, setQ] = useState('');
  const inWorkout = new Set(workout.entries.map((e) => e.exerciseId));
  const list = exercises
    .filter((e) => !e.archived)
    .filter((e) => zone === 'all' || e.zone === zone)
    .filter((e) => !q || (e.name + ' ' + e.muscles.join(' ')).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  return (
    <Popup opened={opened} onBackdropClick={onClose}>
      <Page>
        <Navbar
          title="Упражнения"
          right={<Link onClick={onClose}>Закрыть</Link>}
          subnavbar={
            <Segmented strong>
              {(['Верх', 'Низ', 'Пресс', 'all'] as const).map((z) => (
                <SegmentedButton key={z} active={zone === z} onClick={() => setZone(z)}>
                  {z === 'all' ? 'Все' : z}
                </SegmentedButton>
              ))}
            </Segmented>
          }
        />
        <Searchbar
          value={q}
          placeholder="Поиск по названию или мышце"
          onInput={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
          onClear={() => setQ('')}
          disableButton={false}
        />
        <List strong inset>
          {list.map((e) => {
            const prev = findPrevious(workouts, e.id, workout);
            return (
              <ListItem
                key={e.id}
                link
                chevron={false}
                onClick={() => onPick(e)}
                title={e.name}
                subtitle={e.muscles.join(', ')}
                after={
                  inWorkout.has(e.id) ? (
                    <Icon name="checkmark_alt" className="!text-[18px] text-primary" />
                  ) : prev ? (
                    <span className="text-[13px]">{fmtDate(prev.workout.date)}</span>
                  ) : undefined
                }
              />
            );
          })}
          {!list.length && <ListItem title={<Muted>Ничего не найдено</Muted>} />}
        </List>
      </Page>
    </Popup>
  );
}
