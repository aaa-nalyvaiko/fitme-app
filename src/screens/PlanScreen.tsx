import { Fragment, useState } from 'react';
import {
  Actions, ActionsButton, ActionsGroup, ActionsLabel, Block, BlockFooter, Button, Dialog, DialogButton,
  List, ListInput, ListItem, Navbar, NavbarBackLink, Page, Toast,
} from 'konsta/react';
import { buildEntry, dayInline, deleteWorkout, fmtDate, isActive, today, uid, upsertTemplate, upsertWorkout, useStore } from '../model/store';
import { differsFrom } from '../logic/templates';
import { applyGroups, groupsOf, inSuperset, moveInSets, runAt, shapeOf } from '../logic/supersets';
import { SWITCH_SEC } from '../logic/session';
import SetActions from '../ui/SetActions';
import { useNav } from '../nav';
import { findPrevious, fmt, isRepsBased, recommend, summaryLabel } from '../logic/progress';
import { startWorkout } from '../logic/session';
import { forStart, reschedule } from '../logic/schedule';
import type { Exercise, Workout, WorkoutEntry } from '../model/types';
import ExercisePicker from '../ui/ExercisePicker';
import Swipeable from '../ui/Swipeable';
import { Icon, Muted, NumInput, SetTag } from '../ui/common';
import { IOSStepper, IOSSwitch, NavIconButton, Row, SectionHeader } from '../ui/ios';

const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'подход' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'подхода' : 'подходов');

/** Создание тренировки: упражнения, число подходов, порядок, вес на сегодня. */
export default function PlanScreen({ id }: { id: string }) {
  const nav = useNav();
  const workout = useStore((d) => d.workouts.find((w) => w.id === id));
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const [picker, setPicker] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [tplToast, setTplToast] = useState<string | null>(null);
  const sourceTemplate = useStore((d) => (workout?.template ? d.templates?.find((t) => t.id === workout.template!.id) : undefined));
  const otherActive = workouts.some((w) => w.id !== id && isActive(w));

  if (!workout) return null;
  const save = (w: Workout) => upsertWorkout(w);
  const exById = (eid: string) => exercises.find((e) => e.id === eid);
  const patchEntry = (entryId: string, fn: (e: WorkoutEntry) => WorkoutEntry) =>
    save({ ...workout, entries: workout.entries.map((e) => (e.id === entryId ? fn(e) : e)) });

  const add = (ex: Exercise) => {
    save({ ...workout, entries: [...workout.entries, buildEntry(ex, workouts, workout)] });
    setPicker(false);
  };

  /** Число рабочих подходов (разминка не трогается) */
  const setWorkCount = (entryId: string, n: number) =>
    patchEntry(entryId, (e) => {
      const warm = e.sets.filter((s) => s.warmup);
      const work = e.sets.filter((s) => !s.warmup);
      if (n < 1) return e;
      if (n <= work.length) return { ...e, sets: [...warm, ...work.slice(0, n)] };
      const last = work[work.length - 1];
      const extra = Array.from({ length: n - work.length }, () => ({
        id: uid(), weight: last?.weight ?? null, reps: last?.reps ?? null, warmup: false, done: false, edits: 0,
      }));
      return { ...e, sets: [...warm, ...work, ...extra] };
    });

  const setWarmup = (entryId: string, on: boolean) =>
    patchEntry(entryId, (e) => {
      const has = e.sets.some((s) => s.warmup);
      if (on === has) return e;
      if (!on) return { ...e, sets: e.sets.filter((s) => !s.warmup) };
      const first = e.sets.find((s) => !s.warmup);
      const w = first?.weight != null ? Math.round((first.weight * 0.5) / 2.5) * 2.5 : null;
      return { ...e, sets: [{ id: uid(), weight: w, reps: 15, warmup: true, done: false, edits: 0 }, ...e.sets] };
    });

  /** Вес на сегодня — для всех рабочих подходов */
  const setWeight = (entryId: string, v: number | null) =>
    patchEntry(entryId, (e) => ({ ...e, sets: e.sets.map((s) => (s.warmup ? s : { ...s, weight: v })) }));

  const groups = groupsOf(workout.entries);
  const menuEntry = workout.entries.find((e) => e.id === menuFor);
  const menuIdx = menuEntry ? workout.entries.indexOf(menuEntry) : -1;
  const move = (dir: -1 | 1) => {
    save({ ...workout, entries: moveInSets(workout.entries, groups, menuIdx, dir) });
    setMenuFor(null);
  };

  const start = () => {
    if (otherActive) return setBusy(true);
    save(startWorkout(forStart(workout, today())));
    nav.replace({ name: 'session', id: workout.id });
  };

  const flashTpl = (text: string) => {
    setTplToast(text);
    setTimeout(() => setTplToast(null), 1800);
  };

  /** Новый шаблон из текущего состава. Тренировка привязывается к нему */
  const saveAsTemplate = () => {
    const tpl = { id: uid(), name: workout.title, ...shapeOf(workout), createdAt: new Date().toISOString() };
    upsertTemplate(tpl);
    save({ ...workout, template: { id: tpl.id, name: tpl.name, ...shapeOf(workout) } });
    flashTpl(`Шаблон «${tpl.name}» создан`);
  };

  /** Перенести сегодняшние правки состава в исходный шаблон */
  const updateTemplate = () => {
    if (!sourceTemplate) return;
    const shape = shapeOf(workout);
    upsertTemplate({ ...sourceTemplate, ...shape });
    save({ ...workout, template: { id: sourceTemplate.id, name: sourceTemplate.name, ...shape } });
    flashTpl(`Шаблон «${sourceTemplate.name}» обновлён`);
  };

  const changedVsTemplate = !!sourceTemplate && differsFrom(workout, sourceTemplate);

  const saveAndClose = () => {
    save({ ...workout });
    setSaved(true);
    setTimeout(() => nav.back(), 450);
  };

  return (
    <Page className="pb-40">
      <Navbar
        title={workout.title}
        subtitle={`План · ${dayInline(workout.date)}`}
        left={<NavbarBackLink text="Назад" onClick={nav.back} />}
        right={<NavIconButton kind="check" label="Сохранить" onClick={saveAndClose} />}
      />

      {workout.entries.map((entry, i) => {
        const ex = exById(entry.exerciseId);
        if (!ex) return null;
        const prev = findPrevious(workouts, ex.id, workout);
        const work = entry.sets.filter((s) => !s.warmup);
        const warm = entry.sets.some((s) => s.warmup);
        const first = work[0];
        const mixed = new Set(work.map((s) => s.weight)).size > 1;
        const rec = prev ? prev.entry.recommendation ?? recommend(prev.entry, ex) : null;
        const canApply = !!rec && rec.weight != null && (rec.kind === 'increase' || rec.kind === 'decrease') && first?.weight !== rec.weight;
        const weighted = !isRepsBased(ex);
        const inSet = inSuperset(groups, i);
        const [from, to] = runAt(groups, i);
        return (
          <Fragment key={entry.id}>
          {inSet && i === from && (
            <div className="px-8 mb-2 flex items-center gap-2 text-[13px]"><SetTag /><Muted>подходы подряд, {SWITCH_SEC} с на смену</Muted></div>
          )}
          <Swipeable as="div" className={`mx-4 rounded-[22px] ${inSet && i < to ? 'mb-1' : 'mb-4'}`} onAction={() => save({ ...workout, entries: workout.entries.filter((e) => e.id !== entry.id) })}>
          <section className="bg-white dark:bg-[#1c1c1e] overflow-hidden">
            {/* Заголовок карточки */}
            <div className="flex items-start gap-3 px-4 pt-3.5 pb-3">
              <span className="mt-0.5 w-6 h-6 rounded-full bg-primary/12 text-primary text-[13px] font-bold flex items-center justify-center tabular-nums">
                {i + 1}
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-[17px] font-semibold leading-snug">{ex.name}</div>
                <div className="text-[13px] text-black/45 dark:text-white/45 mt-0.5">
                  {prev ? `${fmtDate(prev.workout.date)} · ${summaryLabel(prev.entry, ex)}` : 'Первый раз'}
                </div>
              </div>
              <button aria-label="Действия" className="text-primary -mr-1 p-1" onClick={() => setMenuFor(entry.id)}>
                <Icon name="ellipsis_circle" className="!text-[22px]" />
              </button>
            </div>

            {/* Сигнал прошлого раза */}
            {rec && (
              <div
                className={`mx-4 mb-3 px-3 py-2 rounded-xl flex items-center gap-2 text-[14px] ${
                  rec.kind === 'increase'
                    ? 'bg-green-500/10 text-green-700 dark:text-green-400'
                    : rec.kind === 'decrease'
                      ? 'bg-orange-500/10 text-orange-700 dark:text-orange-400'
                      : 'bg-black/[0.04] dark:bg-white/[0.07] text-black/60 dark:text-white/60'
                }`}
              >
                <Icon
                  name={rec.kind === 'increase' ? 'arrow_up_circle_fill' : rec.kind === 'decrease' ? 'arrow_down_circle_fill' : 'equal_circle_fill'}
                  className="!text-[16px] shrink-0"
                />
                <span className="flex-1 leading-snug">{rec.text}</span>
                {canApply && (
                  <button className="text-primary font-semibold shrink-0" onClick={() => setWeight(entry.id, rec.weight!)}>
                    Применить
                  </button>
                )}
              </div>
            )}

            {/* Параметры */}
            <div className="border-t border-black/10 dark:border-white/10">
              <Row label="Подходы" sub={`${work.length} ${plural(work.length)}`}>
                <IOSStepper label="Подходы" value={work.length} min={1} onChange={(n) => setWorkCount(entry.id, n)} />
              </Row>
              {weighted && (
                <Row
                  label={ex.twoDumbbells ? 'Вес одной гантели' : 'Вес'}
                  sub={mixed ? `был разный: ${work.map((s) => (s.weight == null ? '—' : fmt(s.weight))).join(' / ')}` : 'на все рабочие подходы'}
                >
                  <div className="w-24 flex items-center gap-1.5">
                    <NumInput label="Вес на сегодня" value={first?.weight ?? null} placeholder="—" onChange={(v) => setWeight(entry.id, v)} />
                    <span className="text-[15px] text-black/45 dark:text-white/45">кг</span>
                  </div>
                </Row>
              )}
              <Row label="Разминочный подход" last>
                <IOSSwitch label="Разминочный подход" checked={warm} onChange={(v) => setWarmup(entry.id, v)} />
              </Row>
            </div>
          </section>
          </Swipeable>
          </Fragment>
        );
      })}

      {!workout.entries.length && (
        <Block strong inset className="text-center">
          <Muted>Выбери упражнения под настроение. Веса и повторы подставятся из прошлого раза.</Muted>
        </Block>
      )}

      <div className={`px-4 ${workout.entries.length ? '' : 'mt-3'}`}>
        <Button large rounded tonal onClick={() => setPicker(true)}>
          <Icon name="plus" className="!text-[18px] mr-1.5" />
          Добавить упражнение
        </Button>
      </div>

      <SectionHeader title="Параметры" />
      <List strong inset className="!mt-0">
        <ListInput label="Название" type="text" value={workout.title} onChange={(e: React.ChangeEvent<HTMLInputElement>) => save({ ...workout, title: e.target.value })} />
        <ListInput label="Дата" type="date" value={workout.date} onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.value && save(reschedule(workout, e.target.value, today()))} />
      </List>
      <SectionHeader title="Шаблон" />
      <List strong inset className="!mt-0">
        {sourceTemplate && (
          <ListItem
            title={sourceTemplate.name || 'Без названия'}
            subtitle={changedVsTemplate ? 'Состав сегодня отличается от шаблона' : 'Состав как в шаблоне'}
            after={<Icon name="doc_on_doc" className="!text-[18px] text-black/35 dark:text-white/35" />}
          />
        )}
        {changedVsTemplate && (
          <ListItem link chevron={false} title={<span className="text-primary">Обновить шаблон по этой тренировке</span>} onClick={updateTemplate} />
        )}
        <ListItem
          link
          chevron={false}
          title={<span className={workout.entries.length ? 'text-primary' : 'text-black/30 dark:text-white/30'}>Сохранить как новый шаблон</span>}
          onClick={() => workout.entries.length && saveAsTemplate()}
        />
      </List>
      <BlockFooter>
        {sourceTemplate
          ? 'Правки здесь касаются только этого дня. Чтобы они стали постоянными — обнови шаблон.'
          : 'Шаблон запомнит упражнения и их порядок. Веса каждый раз берутся из прошлого раза.'}
      </BlockFooter>

      <List strong inset>
        <ListItem link chevron={false} title={<span className="text-red-500">Удалить из плана</span>} onClick={() => setConfirmDelete(true)} />
      </List>
      <BlockFooter>Изменения сохраняются сразу. ✓ вверху — сохранить и вернуться.</BlockFooter>

      <div className="fixed left-0 right-0 bottom-0 z-30 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] bg-gradient-to-t from-[#efeff4] via-[#efeff4] dark:from-black dark:via-black to-transparent">
        <Button large rounded disabled={!workout.entries.length} onClick={start}>
          <Icon name="play_fill" className="!text-[18px] mr-1.5" />
          Начать тренировку
        </Button>
      </div>

      <ExercisePicker opened={picker} onClose={() => setPicker(false)} exercises={exercises} workout={workout} workouts={workouts} onPick={add} />

      <Actions opened={!!menuEntry} onBackdropClick={() => setMenuFor(null)}>
        <ActionsGroup>
          <ActionsLabel>{menuEntry && exById(menuEntry.exerciseId)?.name}</ActionsLabel>
          <ActionsButton onClick={() => move(-1)} disabled={menuIdx <= 0}>Переместить выше</ActionsButton>
          <ActionsButton onClick={() => move(1)} disabled={menuIdx >= workout.entries.length - 1}>Переместить ниже</ActionsButton>
          <SetActions groups={groups} idx={menuIdx} onChange={(g) => { save({ ...workout, entries: applyGroups(workout.entries, g) }); setMenuFor(null); }} />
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
        title="Удалить из плана?"
        buttons={
          <>
            <DialogButton onClick={() => setConfirmDelete(false)}>Отмена</DialogButton>
            <DialogButton strong className="!bg-red-500 !text-white" onClick={() => { deleteWorkout(workout.id); nav.back(); }}>Удалить</DialogButton>
          </>
        }
      />
      <Toast position="center" opened={!!tplToast}>
        <div className="shrink flex items-center gap-2"><Icon name="checkmark_alt" className="!text-[16px]" /> {tplToast}</div>
      </Toast>
      <Toast position="center" opened={saved}>
        <div className="shrink flex items-center gap-2"><Icon name="checkmark_alt" className="!text-[16px]" /> Сохранено</div>
      </Toast>
    </Page>
  );
}
