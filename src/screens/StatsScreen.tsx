import { useState } from 'react';
import { Block, BlockFooter, List, ListItem, Navbar, Page } from 'konsta/react';
import { fmtDate, today, useStore } from '../model/store';
import { useNav } from '../nav';
import { bestLabel, periodHeadline, periodStats, type ExerciseTrend } from '../logic/progress';
import { Icon, Muted, VerdictBadge } from '../ui/common';
import { SectionHeader } from '../ui/ios';

const ZONES = ['Низ', 'Верх', 'Пресс'] as const;

const HEADLINE = {
  up: 'bg-green-500/12 text-green-700 dark:text-green-400',
  hold: 'bg-black/[0.05] dark:bg-white/[0.08] text-black/75 dark:text-white/80',
  down: 'bg-orange-500/12 text-orange-700 dark:text-orange-400',
  none: 'bg-black/[0.05] dark:bg-white/[0.08] text-black/60 dark:text-white/60',
} as const;

const word = (n: number, forms: [string, string, string]) =>
  forms[n % 10 === 1 && n % 100 !== 11 ? 0 : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 1 : 2];

/** Статистика: прогрессирую ли я — сейчас против 4 недель назад, по лучшему подходу. */
export default function StatsScreen() {
  const nav = useNav();
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const [days] = useState(28);

  const s = periodStats(workouts, exercises, today(), days);
  const { counts: c } = s;
  const compared = c.progress + c.stable + c.regress;
  const head = periodHeadline(c);
  const perWeek = Math.round((s.workouts / (days / 7)) * 10) / 10;

  const sub =
    head.kind === 'none'
      ? 'Нужно минимум две записи упражнения, чтобы сравнить'
      : `${c.progress} из ${compared} ${word(compared, ['упражнения', 'упражнений', 'упражнений'])} ${word(c.progress, ['выросло', 'выросли', 'выросли'])}`;

  const row = (t: ExerciseTrend) => (
    <ListItem
      key={t.ex.id}
      link
      chevron={false}
      media={<VerdictBadge v={t.verdict === 'single' ? 'first' : t.verdict} />}
      title={t.ex.name}
      footer={
        <span className="text-[14px] tabular-nums">
          {t.base ? `${bestLabel(t.base)} → ${bestLabel(t.now)}` : `${bestLabel(t.now)} · ${fmtDate(t.nowDate)}`}
        </span>
      }
      onClick={() => nav.push({ name: 'exercise', id: t.ex.id })}
    />
  );

  const comparedTrends = s.trends.filter((t) => t.verdict !== 'single');
  const singles = s.trends.filter((t) => t.verdict === 'single');

  return (
    <Page className="pb-32">
      <Navbar title="Статистика" subtitle="Сейчас против 4 недель назад" />

      <Block strong inset>
        <div className={`-mx-1 px-3 py-2.5 rounded-xl ${HEADLINE[head.kind]}`}>
          <div className="text-[17px] font-semibold">{head.text}</div>
          <div className="text-[14px]">{sub}</div>
        </div>

        {compared > 0 && (
          <>
            <div className="flex h-2 rounded-full overflow-hidden mt-4 gap-0.5" aria-hidden="true">
              {c.progress > 0 && <div className="bg-green-500" style={{ flex: c.progress }} />}
              {c.stable > 0 && <div className="bg-black/20 dark:bg-white/25" style={{ flex: c.stable }} />}
              {c.regress > 0 && <div className="bg-red-500" style={{ flex: c.regress }} />}
            </div>
            <div className="grid grid-cols-3 text-center mt-3">
              {([
                ['Выросли', c.progress, 'text-green-600 dark:text-green-400'],
                ['На месте', c.stable, ''],
                ['Упали', c.regress, 'text-red-500 dark:text-red-400'],
              ] as const).map(([label, n, cls]) => (
                <div key={label}>
                  <div className={`text-[24px] font-bold tabular-nums ${cls}`}>{n}</div>
                  <Muted className="text-[13px]">{label}</Muted>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex items-center gap-2 mt-4 pt-3 border-t border-black/10 dark:border-white/10 text-[15px]">
          <Icon name="flame" className="!text-[18px] text-primary" />
          <span className="flex-1 whitespace-nowrap">
            {s.workouts} {word(s.workouts, ['тренировка', 'тренировки', 'тренировок'])}
          </span>
          <Muted className="tabular-nums whitespace-nowrap">≈ {String(perWeek).replace('.', ',')} в неделю</Muted>
        </div>
      </Block>
      <BlockFooter>
        Сравнивается лучший подход: больше вес или больше повторов на том же весе — прогресс. На дефиците «на месте» — нормальный результат.
      </BlockFooter>

      {ZONES.map((z) => {
        const items = comparedTrends.filter((t) => t.ex.zone === z);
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

      {singles.length > 0 && (
        <>
          <SectionHeader title="Пока одна запись" />
          <List strong inset>
            {singles.map(row)}
          </List>
          <BlockFooter>Появятся в сравнении после следующей тренировки с этим упражнением.</BlockFooter>
        </>
      )}

      {!s.trends.length && (
        <>
          <div className="h-4" />
          <Block strong inset className="text-center">
            <Muted>За последние 4 недели тренировок нет. Заверши тренировку — здесь появится прогресс.</Muted>
          </Block>
        </>
      )}
    </Page>
  );
}
