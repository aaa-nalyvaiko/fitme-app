import { useEffect, useState } from 'react';
import { List, ListInput, ListItem, Navbar, Page, Popup } from 'konsta/react';
import { emptyPlan, planFromTemplate, selectTemplates, today, upsertTemplate, upsertWorkout, useStore } from '../model/store';
import { favoritesFirst } from '../logic/groups';
import { useNav } from '../nav';
import type { Workout } from '../model/types';
import { Muted } from './common';
import { FavButton, FavFilter, NavIconButton, SectionHeader } from './ios';

/** Запланировать тренировку: дата + шаблон (или пустая). date = null — закрыто */
export default function PlanPicker({ date, onClose }: { date: string | null; onClose: () => void }) {
  const nav = useNav();
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const templates = favoritesFirst(useStore(selectTemplates).filter((x) => x.exerciseIds.length));
  const [day, setDay] = useState(date ?? today());
  const [fav, setFav] = useState(false);
  useEffect(() => {
    if (date) setDay(date);
  }, [date]);

  const exName = (id: string) => exercises.find((e) => e.id === id)?.name ?? '—';
  const favs = templates.filter((x) => x.favorite);
  const list = fav ? favs : templates;

  const open = (w: Workout) => {
    upsertWorkout(w);
    onClose();
    nav.push({ name: 'plan', id: w.id });
  };

  return (
    <Popup className="!z-50" opened={!!date} onBackdropClick={onClose}>
      <Page className="pb-10">
        <Navbar title="Запланировать" right={<NavIconButton kind="close" label="Закрыть" onClick={onClose} />} />
        <List strong inset>
          <ListInput label="Дата" type="date" value={day} onChange={(e: React.ChangeEvent<HTMLInputElement>) => e.target.value && setDay(e.target.value)} />
        </List>

        {templates.length > 0 && (
          <>
            <SectionHeader title="Из шаблона" />
            <div className="px-4 mb-3">
              <FavFilter on={fav} count={favs.length} onChange={setFav} />
            </div>
            <List strong inset className="!mt-0">
              {list.map((tpl) => (
                <ListItem
                  key={tpl.id}
                  component="div"
                  link
                  chevron={false}
                  onClick={() => open(planFromTemplate(tpl, exercises, workouts, day))}
                  media={<FavButton on={tpl.favorite} name={tpl.name} onToggle={() => upsertTemplate({ ...tpl, favorite: !tpl.favorite })} />}
                  title={tpl.name || 'Без названия'}
                  subtitle={tpl.exerciseIds.map(exName).join(', ')}
                />
              ))}
              {!list.length && <ListItem title={<Muted>Отметь шаблон звездой — он появится здесь</Muted>} />}
            </List>
          </>
        )}

        <SectionHeader title="Пустая тренировка" />
        <List strong inset className="!mt-0">
          <ListItem link title="Верх" onClick={() => open(emptyPlan('Верх', day))} />
          <ListItem link title="Низ" onClick={() => open(emptyPlan('Низ', day))} />
          <ListItem link title="Другое" onClick={() => open(emptyPlan('Тренировка', day))} />
        </List>
      </Page>
    </Popup>
  );
}
