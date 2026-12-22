import { Block, List, ListItem, Navbar, NavbarBackLink, Page } from 'konsta/react';
import { deleteTemplate, selectTemplates, uid, upsertTemplate, useStore } from '../model/store';
import { favoritesFirst } from '../logic/groups';
import { useNav } from '../nav';
import { Muted } from '../ui/common';
import { FavButton, NavIconButton } from '../ui/ios';
import Swipeable from '../ui/Swipeable';

/** Все шаблоны тренировок */
export default function TemplatesScreen() {
  const nav = useNav();
  const templates = favoritesFirst(useStore(selectTemplates));
  const exercises = useStore((d) => d.exercises);
  const exName = (id: string) => exercises.find((e) => e.id === id)?.name ?? '—';

  const create = () => {
    const id = uid();
    upsertTemplate({ id, name: '', exerciseIds: [], createdAt: new Date().toISOString() });
    nav.push({ name: 'template', id });
  };

  return (
    <Page className="pb-16">
      <Navbar
        title="Шаблоны"
        left={<NavbarBackLink text="Назад" onClick={nav.back} />}
        right={<NavIconButton kind="plus" label="Новый шаблон" onClick={create} />}
      />
      {templates.length ? (
        <List strong inset>
          {templates.map((tpl) => (
            <Swipeable key={tpl.id} onAction={() => deleteTemplate(tpl.id)}>
              <ListItem
                component="div"
                link
                onClick={() => nav.push({ name: 'template', id: tpl.id })}
                media={<FavButton on={tpl.favorite} name={tpl.name} onToggle={() => upsertTemplate({ ...tpl, favorite: !tpl.favorite })} />}
                title={tpl.name || 'Без названия'}
                subtitle={tpl.exerciseIds.length ? tpl.exerciseIds.map(exName).join(', ') : 'пусто'}
                after={`${tpl.exerciseIds.length} упр.`}
              />
            </Swipeable>
          ))}
        </List>
      ) : (
        <Block strong inset>
          <Muted className="text-[15px]">Сохрани постоянные тренировки как шаблоны — запланировать день можно будет в пару тапов, а веса подставятся из прошлого раза.</Muted>
        </Block>
      )}
    </Page>
  );
}
