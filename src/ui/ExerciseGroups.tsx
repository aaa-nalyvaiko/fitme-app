import { useState, type ReactNode } from 'react';
import { List } from 'konsta/react';
import { groupExercises } from '../logic/groups';
import type { Exercise } from '../model/types';
import { Icon } from './common';

/** Что раскрыто — помним между экранами: вернулась из упражнения, группа всё ещё открыта */
const memo: Record<string, string[]> = {};

/** Аккордеоны по группам мышц. expandAll — при поиске и фильтре результаты видны сразу */
export default function ExerciseGroups({
  id, list, expandAll, renderRow, selected,
}: {
  id: 'library' | 'picker';
  list: Exercise[];
  expandAll: boolean;
  renderRow: (e: Exercise) => ReactNode;
  /** Уже добавленные упражнения — их число видно на свёрнутой группе */
  selected?: Set<string>;
}) {
  const [open, setOpen] = useState<string[]>(() => memo[id] ?? []);
  const groups = groupExercises(list);

  const toggle = (name: string) => {
    memo[id] = open.includes(name) ? open.filter((x) => x !== name) : [...open, name];
    setOpen(memo[id]);
  };

  return groups.map(({ name, items }) => {
    const forced = expandAll || groups.length === 1;
    const on = forced || open.includes(name);
    const picked = selected ? items.filter((e) => selected.has(e.id)).length : 0;
    return (
      <List key={name} strong inset>
        <li className="list-none">
          <button
            aria-expanded={on}
            disabled={forced}
            onClick={() => toggle(name)}
            className={`w-full min-h-13 px-4 flex items-center gap-2 text-left enabled:active:bg-black/5 dark:enabled:active:bg-white/10 ${on ? 'border-b border-black/10 dark:border-white/10' : ''}`}
          >
            <span className="flex-1 text-[17px] font-bold">{name}</span>
            {picked > 0 && (
              <span className="flex items-center gap-0.5 text-[15px] font-semibold text-primary tabular-nums">
                <Icon name="checkmark_alt" className="!text-[16px]" />
                {picked}
              </span>
            )}
            <span className="text-[15px] text-black/45 dark:text-white/45 tabular-nums">{items.length}</span>
            {!forced && <Icon name="chevron_down" className={`!text-[16px] text-black/35 dark:text-white/35 transition-transform ${on ? 'rotate-180' : ''}`} />}
          </button>
        </li>
        {on && items.map(renderRow)}
      </List>
    );
  });
}
