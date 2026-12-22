import { useState } from 'react';
import { List, ListItem, Navbar, NavbarBackLink, Page, Searchbar, Segmented, SegmentedButton } from 'konsta/react';
import { fmtDate, upsertExercise, useStore } from '../model/store';
import Swipeable from '../ui/Swipeable';
import { useNav } from '../nav';
import type { Exercise, Workout } from '../model/types';
import { FavButton, NavIconButton, SectionHeader } from '../ui/ios';
import ExerciseEditor from './ExerciseEditor';
import { workingSets } from '../logic/progress';

export function lastDone(workouts: Workout[], id: string): string | null {
  let best: string | null = null;
  for (const w of workouts)
    if (w.entries.some((e) => e.exerciseId === id && workingSets(e).length) && (!best || w.date > best)) best = w.date;
  return best;
}

export default function ExercisesScreen() {
  const nav = useNav();
  const exercises = useStore((d) => d.exercises);
  const workouts = useStore((d) => d.workouts);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<'active' | 'favorite' | 'archive'>('active');
  const [creating, setCreating] = useState(false);

  const list = exercises
    .filter((e) => (filter === 'archive' ? e.archived : !e.archived && (filter === 'active' || e.favorite)))
    .filter((e) => !q || (e.name + ' ' + e.muscles.join(' ')).toLowerCase().includes(q.toLowerCase()));
  const zones = ['Верх', 'Низ', 'Пресс'] as const;

  const row = (e: Exercise) => {
    const last = lastDone(workouts, e.id);
    return (
      <Swipeable
        key={e.id}
        tone={e.archived ? 'red' : 'orange'}
        actionLabel={e.archived ? 'Вернуть' : 'В архив'}
        onAction={() => upsertExercise({ ...e, archived: !e.archived })}
      >
      <ListItem
        component="div"
        link
        onClick={() => nav.push({ name: 'exercise', id: e.id })}
        media={<FavButton on={e.favorite} name={e.name} onToggle={() => upsertExercise({ ...e, favorite: !e.favorite })} />}
        title={e.name}
        subtitle={e.muscles.join(', ')}
        after={last ? <span className="text-[13px]">{fmtDate(last)}</span> : undefined}
      />
      </Swipeable>
    );
  };

  return (
    <Page className="pb-32">
      <Navbar
        title="Упражнения"
        left={<NavbarBackLink text="Тренировки" onClick={nav.back} />}
        right={<NavIconButton kind="plus" label="Новое упражнение" onClick={() => setCreating(true)} />}
      />
      <Searchbar
        value={q}
        placeholder="Поиск"
        onInput={(e: React.ChangeEvent<HTMLInputElement>) => setQ(e.target.value)}
        onClear={() => setQ('')}
        disableButton={false}
      />
      <div className="px-4 mt-3">
        <Segmented strong rounded>
          <SegmentedButton active={filter === 'active'} onClick={() => setFilter('active')}>
            Активные
          </SegmentedButton>
          <SegmentedButton active={filter === 'favorite'} onClick={() => setFilter('favorite')}>
            Избранные
          </SegmentedButton>
          <SegmentedButton active={filter === 'archive'} onClick={() => setFilter('archive')}>
            Архив
          </SegmentedButton>
        </Segmented>
      </div>
      {zones.map((z) => {
        const items = list.filter((e) => e.zone === z).sort((a, b) => a.name.localeCompare(b.name, 'ru'));
        if (!items.length) return null;
        return (
          <div key={z}>
            <SectionHeader title={z} />
            <List strong inset>
              {items.map(row)}
            </List>
          </div>
        );
      })}
      {!list.length && (
        <List strong inset>
          <ListItem title={filter === 'favorite' && !q ? 'Отметь упражнение звездой — оно появится здесь' : 'Ничего не найдено'} />
        </List>
      )}
      <ExerciseEditor opened={creating} onClose={() => setCreating(false)} />
    </Page>
  );
}
