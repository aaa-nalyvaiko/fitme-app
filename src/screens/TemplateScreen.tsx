import { Fragment, useState } from 'react';
import {
  Actions, ActionsButton, ActionsGroup, ActionsLabel, Block, BlockFooter, Button, Dialog, DialogButton,
  List, ListInput, ListItem, Navbar, NavbarBackLink, Page,
} from 'konsta/react';
import { deleteTemplate, getState, planFromTemplate, uid, upsertTemplate, upsertWorkout, useStore } from '../model/store';
import { useNav } from '../nav';
import { toggleId } from '../logic/templates';
import { moveInSets, packGroups, runAt, templateGroups, toggleLink, withIds } from '../logic/supersets';
import type { Exercise, Workout, WorkoutTemplate } from '../model/types';
import ExercisePicker from '../ui/ExercisePicker';
import PlanDateDialog from '../ui/PlanDateDialog';
import Swipeable from '../ui/Swipeable';
import { Icon, Muted } from '../ui/common';
import { IOSSwitch, NavIconButton, SectionHeader } from '../ui/ios';

/** Пустой шаблон при выходе с экрана удаляется — не копим мусор */
function dropIfEmpty(id: string) {
  const t = getState().templates?.find((x) => x.id === id);
  if (t && !t.exerciseIds.length) deleteTemplate(id);
}

/** Шаблон: название, набор и порядок упражнений. Из него планируется тренировка. */
export default function TemplateScreen({ id }: { id: string }) {
  const nav = useNav();
  const template = useStore((d) => d.templates?.find((t) => t.id === id));
  const exercises = useStore((d) => d.exercises);
  const workouts = useStore((d) => d.workouts);
  const [picker, setPicker] = useState(false);
  const [menuIdx, setMenuIdx] = useState<number | null>(null);
  const [dating, setDating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!template) return null;
  const save = (t: WorkoutTemplate) => upsertTemplate(t);
  const exById = (eid: string) => exercises.find((e) => e.id === eid);
  const ids = template.exerciseIds;
  const groups = templateGroups(template);

  // Пикер работает с тренировкой — подаём ему шаблон в её форме
  const asWorkout: Workout = {
    id: `tpl-${template.id}`, date: '9999-12-31', title: template.name, note: '', startedAt: '',
    entries: ids.map((x) => ({ id: x, exerciseId: x, note: '', sets: [] })),
  };

  const toggle = (ex: Exercise) => save(withIds(template, toggleId(ids, ex.id)));

  const back = () => {
    dropIfEmpty(id);
    nav.back();
  };

  const plan = (date: string) => {
    const w = planFromTemplate(template, exercises, workouts, date);
    upsertWorkout(w);
    nav.replace({ name: 'plan', id: w.id });
  };

  const menuEx = menuIdx != null ? exById(ids[menuIdx]) : undefined;

  return (
    <Page className="pb-40">
      <Navbar
        title={template.name || 'Шаблон'}
        subtitle={`Шаблон · ${ids.length} упр.`}
        left={<NavbarBackLink text="Назад" onClick={back} />}
        right={<NavIconButton kind="check" label="Готово" onClick={back} />}
      />

      {ids.length ? (
        <List strong inset>
          {ids.map((eid, i) => {
            const ex = exById(eid);
            return (
              <Fragment key={eid}>
              <Swipeable onAction={() => save(withIds(template, ids.filter((x) => x !== eid)))}>
                <ListItem
                  component="div"
                  media={
                    <span className="w-6 h-6 rounded-full bg-primary/12 text-primary text-[13px] font-bold flex items-center justify-center tabular-nums">
                      {i + 1}
                    </span>
                  }
                  title={ex ? ex.name : <Muted>Упражнение удалено</Muted>}
                  subtitle={ex ? <>{ex.muscles.join(', ')}{ex.archived ? ' · в архиве' : ''}</> : undefined}
                  after={
                    <button aria-label="Действия" className="text-primary p-1" onClick={() => setMenuIdx(i)}>
                      <Icon name="ellipsis_circle" className="!text-[22px]" />
                    </button>
                  }
                />
              </Swipeable>
              {i < ids.length - 1 && (
                <SetLink
                  linked={runAt(groups, i)[1] > i}
                  onToggle={() => save({ ...template, supersets: packGroups(ids, toggleLink(groups, i, uid())) })}
                />
              )}
              </Fragment>
            );
          })}
        </List>
      ) : (
        <Block strong inset className="text-center">
          <Muted>Добавь упражнения, которые делаешь в этой тренировке. Веса подставятся из прошлого раза когда запланируешь тренировку.</Muted>
        </Block>
      )}

      <div className="px-4 mt-4">
        <Button large rounded tonal onClick={() => setPicker(true)}>
          <Icon name="plus" className="!text-[18px] mr-1.5" />
          {ids.length ? 'Изменить упражнения' : 'Добавить упражнения'}
        </Button>
      </div>

      <SectionHeader title="Параметры" />
      <List strong inset className="!mt-0">
        <ListInput
          label="Название"
          type="text"
          placeholder="Например, Верх А"
          value={template.name}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => save({ ...template, name: e.target.value })}
        />
        <ListItem
          title="В избранном"
          after={<IOSSwitch label="В избранном" checked={!!template.favorite} onChange={(v) => save({ ...template, favorite: v })} />}
        />
      </List>
      <List strong inset>
        <ListItem link chevron={false} title={<span className="text-red-500">Удалить шаблон</span>} onClick={() => setConfirmDelete(true)} />
      </List>
      <BlockFooter>
        Название начни с «Верх» или «Низ» — так тренировка получит цвет в календаре. Правки в запланированной тренировке шаблон не трогают.
      </BlockFooter>

      <div className="fixed left-0 right-0 bottom-0 z-30 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] bg-gradient-to-t from-[#efeff4] via-[#efeff4] dark:from-black dark:via-black to-transparent">
        <Button large rounded disabled={!ids.length} onClick={() => setDating(true)}>
          <Icon name="calendar_badge_plus" className="!text-[18px] mr-1.5" />
          Запланировать
        </Button>
      </div>

      <ExercisePicker
        opened={picker}
        onClose={() => setPicker(false)}
        exercises={exercises}
        workout={asWorkout}
        workouts={workouts}
        onPick={toggle}
        multi
      />

      <Actions opened={menuIdx != null} onBackdropClick={() => setMenuIdx(null)}>
        <ActionsGroup>
          <ActionsLabel>{menuEx?.name ?? 'Упражнение'}</ActionsLabel>
          <ActionsButton disabled={!menuIdx} onClick={() => { save(withIds(template, moveInSets(ids, groups, menuIdx!, -1))); setMenuIdx(null); }}>
            Переместить выше
          </ActionsButton>
          <ActionsButton
            disabled={menuIdx == null || menuIdx >= ids.length - 1}
            onClick={() => { save(withIds(template, moveInSets(ids, groups, menuIdx!, 1))); setMenuIdx(null); }}
          >
            Переместить ниже
          </ActionsButton>
          <ActionsButton className="!text-red-500" onClick={() => { save(withIds(template, ids.filter((_, i) => i !== menuIdx))); setMenuIdx(null); }}>
            Убрать из шаблона
          </ActionsButton>
        </ActionsGroup>
        <ActionsGroup>
          <ActionsButton bold onClick={() => setMenuIdx(null)}>Отмена</ActionsButton>
        </ActionsGroup>
      </Actions>

      <PlanDateDialog opened={dating} onClose={() => setDating(false)} onPick={plan} />

      <Dialog
        opened={confirmDelete}
        onBackdropClick={() => setConfirmDelete(false)}
        title="Удалить шаблон?"
        content="Запланированные и сделанные по нему тренировки, останутся."
        buttons={
          <>
            <DialogButton onClick={() => setConfirmDelete(false)}>Отмена</DialogButton>
            <DialogButton strong className="!bg-red-500 !text-white" onClick={() => { deleteTemplate(template.id); nav.back(); }}>Удалить</DialogButton>
          </>
        }
      />
    </Page>
  );
}

/** Связка между соседними упражнениями: тап объединяет в сет или разъединяет */
function SetLink({ linked, onToggle }: { linked: boolean; onToggle: () => void }) {
  return (
    <li className="list-none border-b border-black/10 dark:border-white/10">
      <button
        aria-pressed={linked}
        aria-label={linked ? 'Разъединить сет' : 'Объединить в сет'}
        onClick={onToggle}
        className={`w-full h-10 pl-4 pr-4 flex items-center gap-4 text-left text-[14px] font-semibold active:opacity-60 ${
          linked ? 'bg-primary/10 text-primary' : 'text-black/45 dark:text-white/45'
        }`}
      >
        <span className="w-6 flex justify-center"><Icon name={linked ? 'link' : 'plus'} className="!text-[16px]" /></span>
        <span className="flex-1">{linked ? 'Сет — подряд, без отдыха' : 'Объединить в сет'}</span>
        {linked && <Icon name="xmark" className="!text-[14px]" />}
      </button>
    </li>
  );
}
