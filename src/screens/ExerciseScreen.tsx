import { useState } from 'react';
import { Block, List, ListItem, Navbar, NavbarBackLink, Page, Segmented, SegmentedButton } from 'konsta/react';
import { fmtDate, upsertExercise, useStore } from '../model/store';
import { useNav } from '../nav';
import { compare, fmt, isRepsBased, metrics, summaryLabel } from '../logic/progress';
import type { Workout } from '../model/types';
import { Muted, VerdictBadge } from '../ui/common';
import { FavButton, NavIconButton } from '../ui/ios';
import { isPerSide, sideRestOf } from '../logic/sides';
import ExerciseEditor from './ExerciseEditor';
import { SectionHeader } from '../ui/ios';

export default function ExerciseScreen({ id }: { id: string }) {
  const nav = useNav();
  const ex = useStore((d) => d.exercises.find((e) => e.id === id));
  const workouts = useStore((d) => d.workouts);
  const [metric, setMetric] = useState<'best' | 'volume'>('best');
  const [editing, setEditing] = useState(false);
  if (!ex) return null;

  const repsBased = isRepsBased(ex);
  const history = workouts
    .flatMap((w) => w.entries.filter((e) => e.exerciseId === id).map((entry) => ({ w, entry })))
    .sort((a, b) => (a.w.date === b.w.date ? (a.w.startedAt < b.w.startedAt ? -1 : 1) : a.w.date < b.w.date ? -1 : 1));
  const points = history
    .map(({ w, entry }) => ({ w, m: metrics(entry, ex) }))
    .filter((p) => p.m) as { w: Workout; m: NonNullable<ReturnType<typeof metrics>> }[];

  const label = metric === 'best' ? (repsBased ? 'Лучший подход, повт.' : 'e1RM, кг') : repsBased ? 'Сумма повторов' : 'Объём, кг';

  return (
    <Page className="pb-16">
      <Navbar
        left={<NavbarBackLink text="Упражнения" onClick={nav.back} />}
        right={<NavIconButton kind="edit" label="Изменить упражнение" onClick={() => setEditing(true)} />}
      />
      {/* Длинные названия — в контенте, а не в хедере */}
      <div className="px-4 mb-4">
        <div className="flex items-start gap-2">
          <h1 className="flex-1 text-[28px] font-bold leading-tight">{ex.name}</h1>
          <FavButton on={ex.favorite} name={ex.name} onToggle={() => upsertExercise({ ...ex, favorite: !ex.favorite })} className="-mt-1 -mr-2" />
        </div>
        <Muted className="text-[15px]">{[ex.zone, ex.muscles.join(', ')].filter(Boolean).join(' · ')}</Muted>
      </div>

      <Block strong inset>
        <Segmented strong rounded>
          <SegmentedButton active={metric === 'best'} onClick={() => setMetric('best')}>
            {repsBased ? 'Лучший подход' : 'e1RM'}
          </SegmentedButton>
          <SegmentedButton active={metric === 'volume'} onClick={() => setMetric('volume')}>
            {repsBased ? 'Повторы' : 'Объём'}
          </SegmentedButton>
        </Segmented>
        <div className="mt-3 text-[13px]">
          <Muted>{label}</Muted>
        </div>
        <Chart values={points.map((p) => (metric === 'best' ? p.m.best : p.m.volume))} labels={points.map((p) => fmtDate(p.w.date))} />
      </Block>

      <SectionHeader title="Параметры" />
      <List strong inset>
        <ListItem title="Мышцы" after={ex.muscles.join(', ') || '—'} />
        <ListItem title="Оборудование" after={ex.equipment + (ex.twoDumbbells ? ', две гантели' : '')} />
        <ListItem title="Диапазон повторов" after={ex.repMin != null ? `${ex.repMin}–${ex.repMax}` : '—'} />
        <ListItem title="Шаг веса" after={ex.step != null ? `${fmt(ex.step)} кг` : '—'} />
        <ListItem title="Отдых" after={`${ex.restSec ?? 90} с`} />
        {isPerSide(ex) && <ListItem title="Пауза между сторонами" after={`${sideRestOf(ex)} с`} />}
      </List>
      {ex.technique && (
        <>
          <SectionHeader title="Техника" />
          <Block strong inset className="text-[15px]">
            {ex.technique}
          </Block>
        </>
      )}

      <SectionHeader title="История" />
      <List strong inset>
        {[...history].reverse().map(({ w, entry }) => (
          <ListItem
            key={entry.id}
            media={<VerdictBadge v={compare(workouts, w, entry, ex).verdict} />}
            header={`${fmtDate(w.date)} · ${w.title}`}
            title={<span className="text-[15px]">{summaryLabel(entry, ex)}</span>}
            footer={entry.note || undefined}
            link
            chevron={false}
            onClick={() => nav.push({ name: 'workout', id: w.id })}
          />
        ))}
        {!history.length && <ListItem title={<Muted>Пока нет записей</Muted>} />}
      </List>

      <ExerciseEditor opened={editing} onClose={() => setEditing(false)} exercise={ex} />
    </Page>
  );
}

function Chart({ values, labels }: { values: number[]; labels: string[] }) {
  if (values.length < 2) {
    return (
      <div className="h-36 flex items-center justify-center text-[14px]">
        <Muted>{values.length ? 'Нужно минимум две записи для графика' : 'Нет данных'}</Muted>
      </div>
    );
  }
  const W = 320, H = 140, P = 24;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = (i: number) => P + (i * (W - 2 * P)) / (values.length - 1);
  const y = (v: number) => H - P - ((v - min) / span) * (H - 2 * P);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-40 mt-1" role="img" aria-label="График прогресса">
      <path d={d} fill="none" stroke="var(--color-primary)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {values.map((v, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(v)} r={3.5} fill="var(--color-primary)" />
          {(i === 0 || i === values.length - 1 || values.length <= 6) && (
            <>
              <text x={x(i)} y={y(v) - 8} textAnchor="middle" fontSize={11} className="fill-current opacity-70">
                {fmt(v)}
              </text>
              <text x={x(i)} y={H - 4} textAnchor="middle" fontSize={10} className="fill-current opacity-45">
                {labels[i]}
              </text>
            </>
          )}
        </g>
      ))}
    </svg>
  );
}
