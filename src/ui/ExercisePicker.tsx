import { useState } from 'react';
import { List, ListItem, Navbar, Page, Popup, Searchbar, Segmented, SegmentedButton } from 'konsta/react';
import { fmtDate, upsertExercise } from '../model/store';
import { findPrevious } from '../logic/progress';
import type { Exercise, Workout, Zone } from '../model/types';
import { Icon, Muted } from './common';
import ExerciseGroups from './ExerciseGroups';
import { FavButton, FavFilter, NavIconButton } from './ios';

export default function ExercisePicker({
  opened, onClose, exercises, workout, workouts, onPick, multi = false,
}: {
  opened: boolean;
  onClose: () => void;
  exercises: Exercise[];
  workout: Workout;
  workouts: Workout[];
  onPick: (e: Exercise) => void;
  /** Множественный выбор: попап не закрывается, повторный тап убирает упражнение */
  multi?: boolean;
}) {
  const t = workout.title.toLowerCase();
  const initial: Zone | 'all' = t.startsWith('верх') ? 'Верх' : t.startsWith('низ') ? 'Низ' : 'all';
  const [zone, setZone] = useState<Zone | 'all'>(initial);
  const [q, setQ] = useState('');
  const [fav, setFav] = useState(false);
  const inWorkout = new Set(workout.entries.map((e) => e.exerciseId));
  const inZone = exercises.filter((e) => !e.archived).filter((e) => zone === 'all' || e.zone === zone);
  const list = inZone
    .filter((e) => !fav || e.favorite)
    .filter((e) => !q || (e.name + ' ' + e.muscles.join(' ')).toLowerCase().includes(q.toLowerCase()));

  return (
    <Popup opened={opened} onBackdropClick={onClose}>
      <Page>
        <Navbar
          title="Упражнения"
          right={
            multi ? (
              <NavIconButton kind="check" label="Готово" onClick={onClose} />
            ) : (
              <NavIconButton kind="close" label="Закрыть" onClick={onClose} />
            )
          }
          subnavbar={
            <Segmented strong rounded>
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
        <div className="px-4 mt-3 mb-3">
          <FavFilter on={fav} count={inZone.filter((e) => e.favorite).length} onChange={setFav} />
        </div>
        <ExerciseGroups
          id="picker"
          list={list}
          expandAll={!!q || fav}
          selected={inWorkout}
          renderRow={(e) => {
            const prev = findPrevious(workouts, e.id, workout);
            return (
              <ListItem
                key={e.id}
                component="div"
                link
                chevron={false}
                onClick={() => onPick(e)}
                media={<FavButton on={e.favorite} name={e.name} onToggle={() => upsertExercise({ ...e, favorite: !e.favorite })} />}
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
          }}
        />
        {!list.length && (
          <List strong inset>
            <ListItem title={<Muted>{fav && !q ? 'Здесь пока нет избранных. Отметь упражнение звездой' : 'Ничего не найдено'}</Muted>} />
          </List>
        )}
      </Page>
    </Popup>
  );
}
