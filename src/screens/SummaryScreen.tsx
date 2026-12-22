import { useState } from 'react';
import { Block, BlockFooter, Button, List, ListItem, Navbar, NavbarBackLink, Page, Sheet, Toolbar } from 'konsta/react';
import { fmtDate, useStore } from '../model/store';
import { useNav } from '../nav';
import { compare, e1rm, fmt, load, recommend, workingSets, type Comparison } from '../logic/progress';
import type { Exercise, WorkoutEntry } from '../model/types';
import { Icon, Muted, VERDICT, VerdictBadge } from '../ui/common';
import { NavIconButton, SectionHeader } from '../ui/ios';

const signed = (n: number, unit: string) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${fmt(Math.abs(n))}${unit}`;

export default function SummaryScreen({ id }: { id: string }) {
  const nav = useNav();
  const workout = useStore((d) => d.workouts.find((w) => w.id === id));
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const [hint, setHint] = useState<{ ex: Exercise; entry: WorkoutEntry; c: Comparison } | null>(null);

  if (!workout) return null;
  const rows = workout.entries
    .map((entry) => {
      const ex = exercises.find((e) => e.id === entry.exerciseId);
      return ex ? { entry, ex, c: compare(workouts, workout, entry, ex) } : null;
    })
    .filter(Boolean) as { entry: WorkoutEntry; ex: Exercise; c: Comparison }[];

  const n = (v: string) => rows.filter((r) => r.c.verdict === v).length;

  return (
    <Page className="pb-16">
      <Navbar
        title="Итог"
        subtitle={`${workout.title} · ${fmtDate(workout.date)}`}
        left={<NavbarBackLink text="Назад" onClick={nav.back} />}
        right={<NavIconButton kind="check" label="Готово" onClick={nav.reset} />}
      />

      <Block strong inset className="!mt-4">
        <div className="grid grid-cols-3 text-center">
          {(['progress', 'stable', 'regress'] as const).map((v) => (
            <div key={v}>
              <div className={`text-[28px] font-bold tabular-nums ${VERDICT[v].cls}`}>{n(v)}</div>
              <Muted className="text-[13px]">{VERDICT[v].label}</Muted>
            </div>
          ))}
        </div>
      </Block>

      <SectionHeader title="Упражнения" />
      <List strong inset>
        {rows.map(({ entry, ex, c }) => {
          const rec = entry.recommendation ?? recommend(entry, ex);
          const showDelta = c.verdict !== 'first' && c.verdict !== 'nodata' && c.curr;
          return (
            <ListItem
              key={entry.id}
              title={ex.name}
              media={<VerdictBadge v={c.verdict} />}
              after={
                <button aria-label="Как посчитано" className="text-primary" onClick={() => setHint({ ex, entry, c })}>
                  <Icon name="info_circle" className="!text-[22px]" />
                </button>
              }
              footer={
                <div className="space-y-0.5 text-[14px] leading-snug mt-0.5">
                  {showDelta && (
                    <div>
                      {c.curr!.repsBased
                        ? `Повторы ${signed(c.dVolume, '')} · лучший подход ${signed(c.dBest, '')}`
                        : `Объём ${signed(c.dVolume, ' кг')} · e1RM ${signed(c.dBest, ' кг')}`}
                    </div>
                  )}
                  {c.verdict === 'first' && <div>Первая запись — сравнивать пока не с чем</div>}
                  {c.verdict === 'nodata' && <div>Нет отмеченных подходов</div>}
                  {c.orderShift && (
                    <div className="text-orange-600 dark:text-orange-400">
                      Стояло {c.orderShift.now}-м, в прошлый раз {c.orderShift.before}-м — сравнение неточное
                      {c.softened ? ', регресс не засчитан' : ''}
                    </div>
                  )}
                  {c.setShift && (
                    <div className="text-orange-600 dark:text-orange-400">
                      Сейчас в сете, в прошлый раз отдельно — сравнение неточное{c.softened ? ', регресс не засчитан' : ''}
                    </div>
                  )}
                  {rec && (
                    <div className="text-black dark:text-white">
                      <b>Дальше:</b> {rec.text}
                    </div>
                  )}
                </div>
              }
            />
          );
        })}
      </List>
      <BlockFooter>Нажми ⓘ, чтобы увидеть, откуда цифры и как получен вердикт.</BlockFooter>

      <Block inset className="!mt-6">
        <Button large rounded onClick={nav.reset}>
          Готово
        </Button>
      </Block>

      <Sheet opened={!!hint} onBackdropClick={() => setHint(null)} className="pb-safe max-h-[85vh] overflow-auto">
        <Toolbar top className="justify-end ios:pt-4">
          <div className="ios:hidden" />
          <div className="flex-1 px-4 font-semibold text-[17px] self-center">Как посчитано</div>
          <NavIconButton kind="close" label="Закрыть" onClick={() => setHint(null)} />
        </Toolbar>
        {hint && <Explain {...hint} />}
      </Sheet>
    </Page>
  );
}

/** Объяснение вердикта на цифрах пользователя */
function Explain({ ex, entry, c }: { ex: Exercise; entry: WorkoutEntry; c: Comparison }) {
  const reps = c.curr?.repsBased;
  const sets = workingSets(entry);
  const best = c.curr?.bestSet;
  const prevDate = c.prevRef ? fmtDate(c.prevRef.workout.date) : null;
  return (
    <Block className="space-y-4 text-[15px] leading-relaxed !mt-2">
      <div className="font-semibold text-[17px]">{ex.name}</div>

      {reps ? (
        <p>
          Упражнение без веса, поэтому прогресс считается <b>по повторам</b>: сумма повторов во всех рабочих подходах и
          лучший подход. Разминочные подходы (Р) не учитываются.
        </p>
      ) : (
        <>
          <p>
            <b>Объём</b> — сколько всего ты подняла: сумма «вес × повторы» по рабочим подходам. Растёт, если прибавила вес,
            повторы или подход.
            {sets.length > 0 && (
              <span className="block mt-1 opacity-70 tabular-nums">
                Сегодня: {sets.map((s) => `${fmt(load(s, ex))}×${s.reps}`).join(' + ')} = {fmt(c.curr?.volume ?? 0)} кг
              </span>
            )}
          </p>
          <p>
            <b>e1RM</b> — оценка веса, который ты подняла бы на 1 раз. Считается по лучшему подходу: вес × (1 + повторы / 30)
            (формула Эпли). Позволяет сравнить «25×12» и «30×8» в одной шкале.
            {best && (
              <span className="block mt-1 opacity-70 tabular-nums">
                Лучший подход: {fmt(load(best, ex))} × (1 + {best.reps}/30) = {fmt(e1rm(load(best, ex), best.reps ?? 0))} кг
              </span>
            )}
          </p>
          {ex.twoDumbbells && <p className="opacity-70">Вес вводится за одну гантель, в расчётах удваивается.</p>}
        </>
      )}

      <p>
        <b>Вердикт</b> — сравнение с прошлым выполнением{prevDate ? ` (${prevDate})` : ''}:
        <span className="block">↑ прогресс — выросло хотя бы одно и ничего не упало;</span>
        <span className="block">= стабильно — всё на месте, или одно выросло, а другое упало;</span>
        <span className="block">↓ регресс — упало, и ничего не выросло.</span>
      </p>
      {c.prev && c.curr && (
        <p className="tabular-nums opacity-70">
          {reps ? 'Повторы' : 'Объём'}: {fmt(c.prev.volume)} → {fmt(c.curr.volume)} ({signed(c.dVolume, '')})
          <br />
          {reps ? 'Лучший подход' : 'e1RM'}: {fmt(c.prev.best)} → {fmt(c.curr.best)} ({signed(c.dBest, '')})
        </p>
      )}
      <p>
        Если упражнение стояло в тренировке позже, чем в прошлый раз, или впервые попало в сет, сил к нему меньше —
        регресс в этом случае не засчитывается.
      </p>
      <p>
        <b>Рекомендация</b>: если все рабочие подходы на верхней границе диапазона
        {ex.repMax != null ? ` (${ex.repMax})` : ''} — прибавь шаг
        {ex.step ? ` (${fmt(ex.step)} кг)` : ''}; если большинство ниже нижней — сбавь; иначе держи вес и добирай повторы.
      </p>
    </Block>
  );
}
