import { useState } from 'react';
import { List, ListItem, Navbar, Page, Popup, Searchbar, Segmented, SegmentedButton } from 'konsta/react';
import { fmtDate } from '../model/store';
import { findPrevious } from '../logic/progress';
import type { Exercise, Workout, Zone } from '../model/types';
import { Icon, Muted } from './common';
import { NavIconButton } from './ios';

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
