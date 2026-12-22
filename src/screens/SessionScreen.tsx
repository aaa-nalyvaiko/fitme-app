import { useEffect, useMemo, useRef, useState } from 'react';
import { Block, Button, Dialog, DialogButton, Link, List, ListItem, Navbar, Page } from 'konsta/react';
import { finishWorkout, uid, upsertWorkout, useStore } from '../model/store';
import { useNav } from '../nav';
import { findPrevious, fmt, isRepsBased } from '../logic/progress';
import {
  addSetHere, adjustRest, beginSet, endRest, endSet, endSide, ensureLive, goTo, saveSet, secSince, skipExercise, switchTarget, SWITCH_SEC,
} from '../logic/session';
import type { Exercise, Workout } from '../model/types';
import { groupsOf, inSuperset } from '../logic/supersets';
import { isPerSide } from '../logic/sides';
import { Icon, Muted, SetTag } from '../ui/common';
import { SectionHeader } from '../ui/ios';

// ── Помощники: тик, звук, экран не гаснет

function useNow(ms = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    const vis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [ms]);
  return now;
}

let audio: AudioContext | null = null;
/** iOS разрешает звук только после касания — вызываем на любом нажатии кнопки */
function unlockAudio() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audio && Ctx) audio = new Ctx();
    if (audio?.state === 'suspended') audio.resume();
  } catch {
    /* без звука */
  }
}
function beep() {
  try {
    if (!audio) return;
    [0, 0.25, 0.5].forEach((t, i) => {
      const o = audio!.createOscillator();
      const g = audio!.createGain();
      o.frequency.value = i === 2 ? 1320 : 880;
      g.gain.setValueAtTime(0.0001, audio!.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.4, audio!.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, audio!.currentTime + t + 0.18);
      o.connect(g).connect(audio!.destination);
      o.start(audio!.currentTime + t);
      o.stop(audio!.currentTime + t + 0.2);
    });
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    /* без звука */
  }
}

function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const req = async () => {
      try {
        lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen') ?? null;
      } catch {
        /* не поддерживается */
      }
    };
    req();
    const vis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', vis);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      lock?.release().catch(() => {});
    };
  }, []);
}

const clock = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

const plural = (n: number, one: string, few: string, many: string) =>
  n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many;

// ── Экран

export default function SessionScreen({ id }: { id: string }) {
  const nav = useNav();
  const stored = useStore((d) => d.workouts.find((w) => w.id === id));
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const now = useNow();
  useWakeLock();
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [tech, setTech] = useState(false);

  // Корректное live-состояние (после правок в «Обзоре» или старых данных)
  useEffect(() => {
    if (stored && !stored.finishedAt) {
      const fixed = ensureLive(stored);
      if (fixed !== stored) upsertWorkout(fixed);
    }
  }, [stored]);

  const w = stored && stored.live ? stored : null;
  const live = w?.live;
  const entry = w && live ? w.entries[live.entryIdx] : undefined;
  const set = entry && live ? entry.sets[live.setIdx] : undefined;
  const ex = entry ? exercises.find((e) => e.id === entry.exerciseId) : undefined;

  // Черновик веса/повторов текущего подхода
  const posKey = live ? `${live.entryIdx}-${live.setIdx}` : '';
  const [draftW, setDraftW] = useState<number | null>(null);
  const [draftR, setDraftR] = useState<number | null>(null);
  useEffect(() => {
    setDraftW(set?.weight ?? null);
    setDraftR(set?.reps ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posKey]);

  // Конец отдыха → сигнал и следующий подход
  const fired = useRef('');
  useEffect(() => {
    if (!w || !live || live.phase !== 'rest') return;
    const left = (live.restTotal ?? 0) - secSince(live.phaseStartedAt, now);
    if (left <= 0 && fired.current !== live.phaseStartedAt) {
      fired.current = live.phaseStartedAt;
      beep();
      upsertWorkout(endRest(w, exercises));
    }
  }, [now, w, live, exercises]);

  // В сете время на смену позиции идёт, пока вводятся повторы. Сигнал — когда пора начинать
  const next = w && live && (live.phase === 'reps' || live.phase === 'set' || live.phase === 'ready') ? switchTarget(w) : null;
  const switchLeft = live?.phase === 'reps' && next ? SWITCH_SEC - secSince(live.phaseStartedAt, now) : null;
  const nextName = next ? exercises.find((e) => e.id === w!.entries[next.entryIdx].exerciseId)?.name : undefined;
  useEffect(() => {
    if (switchLeft == null || switchLeft > 0 || !live || fired.current === live.phaseStartedAt) return;
    fired.current = live.phaseStartedAt;
    beep();
  }, [switchLeft, live]);

  const prev = useMemo(() => (w && ex ? findPrevious(workouts, ex.id, w) : null), [workouts, ex, w]);

  if (!stored) return null;
  if (stored.finishedAt) {
    return (
      <Page>
        <Navbar title="Тренировка завершена" />
        <Block>
          <Button onClick={() => nav.reset()}>К списку</Button>
        </Block>
      </Page>
    );
  }
  if (!w || !live) return null;

  const save = (x: Workout) => upsertWorkout(x);
  const act = (fn: () => void) => () => {
    unlockAudio();
    fn();
  };

  const totalSets = w.entries.reduce((a, e) => a + e.sets.length, 0);
  const doneSets = w.entries.reduce((a, e) => a + e.sets.filter((s) => s.done).length, 0);
  const undone = totalSets - doneSets;

  const finish = () => {
    finishWorkout(w);
    setConfirmFinish(false);
    nav.reset();
    nav.push({ name: 'summary', id: w.id });
  };

  const repsBased = ex ? isRepsBased(ex) : false;
  const perSide = isPerSide(ex);
  const step = ex?.step ?? 2.5;
  const workIdx = entry ? entry.sets.slice(0, live.setIdx + 1).filter((s) => !s.warmup).length : 0;
  const workTotal = entry ? entry.sets.filter((s) => !s.warmup).length : 0;
  const prevSet = prev?.entry.sets.filter((s) => s.done)[live.setIdx];
  const unit = ex?.twoDumbbells ? 'кг × 2' : 'кг';

  const elapsed = secSince(w.startedAt, now);

  return (
    <Page className="pb-16">
      <Navbar
        title={w.title}
        subtitle={clock(elapsed)}
        left={
          <Link onClick={() => nav.push({ name: 'workout', id: w.id })}>
            <Icon name="list_bullet" className="!text-[20px] mr-1" /> Обзор
          </Link>
        }
        right={
          <Link onClick={() => (undone ? setConfirmFinish(true) : finish())}>
            <b>Завершить</b>
          </Link>
        }
      />

      {/* Прогресс по упражнениям */}
      <div className="flex gap-1 px-4 mt-3" aria-label={`Выполнено подходов: ${doneSets} из ${totalSets}`}>
        {w.entries.map((e, i) => {
          const d = e.sets.filter((s) => s.done).length / Math.max(1, e.sets.length);
          return (
            <button
              key={e.id}
              aria-label={`Упражнение ${i + 1}`}
              className={`h-1.5 flex-1 rounded-full overflow-hidden bg-black/10 dark:bg-white/15 ${i === live.entryIdx ? 'ring-2 ring-primary/40' : ''}`}
              onClick={() => e.sets.some((s) => !s.done) && save(goTo(w, i))}
            >
              <span className="block h-full bg-primary" style={{ width: `${d * 100}%` }} />
            </button>
          );
        })}
      </div>

      {live.phase === 'done' || !entry || !ex || !set ? (
        <Block strong inset className="!mt-6 text-center space-y-3">
          <span className="w-14 h-14 mx-auto rounded-full bg-green-500/15 text-green-600 flex items-center justify-center"><Icon name="flag_fill" className="!text-[26px]" /></span>
          <div className="text-[22px] font-semibold">Все подходы выполнены</div>
          <Muted className="block">{doneSets} {plural(doneSets, 'подход', 'подхода', 'подходов')} за {clock(elapsed)}</Muted>
          <Button large rounded onClick={finish}>
            Завершить и посмотреть итог
          </Button>
          <Button large rounded clear onClick={() => nav.push({ name: 'workout', id: w.id })}>
            Добавить упражнение в обзоре
          </Button>
        </Block>
      ) : (
        <>
          {/* Текущее упражнение и подход */}
          <Block strong inset className="!mt-4">
            <div className="flex items-start gap-2">
              <div className="flex-1">
                <Muted className="text-[13px]">
                  Упражнение {live.entryIdx + 1} из {w.entries.length}
                </Muted>
                {inSuperset(groupsOf(w.entries), live.entryIdx) && <SetTag className="ml-2" />}
                <div className="text-[22px] font-semibold leading-tight mt-0.5">{ex.name}</div>
              </div>
              <button aria-label="Техника" className="text-primary pt-1" onClick={() => setTech(true)}>
                <Icon name="info_circle" className="!text-[24px]" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 mt-3">
              {entry.sets.map((s, i) => (
                <button
                  key={s.id}
                  aria-label={`Подход ${i + 1}`}
                  onClick={() => !s.done && live.phase !== 'set' && save(goTo(w, live.entryIdx, i))}
                  className={`h-7 min-w-7 px-1.5 rounded-full text-[13px] font-semibold tabular-nums flex items-center justify-center ${
                    s.done
                      ? 'bg-green-500 text-white'
                      : i === live.setIdx
                        ? 'bg-primary text-white'
                        : 'bg-black/5 dark:bg-white/10 text-black/50 dark:text-white/50'
                  }`}
                >
                  {s.done ? <Icon name="checkmark_alt" className="!text-[13px]" /> : s.warmup ? 'Р' : entry.sets.slice(0, i + 1).filter((x) => !x.warmup).length}
                </button>
              ))}
            </div>

            <div className="mt-3 text-[15px]">
              <b>{set.warmup ? 'Разминочный подход' : `Подход ${workIdx} из ${workTotal}`}</b>
              <Muted className="ml-2">
                {prevSet
                  ? `в прошлый раз ${repsBased || prevSet.weight == null ? `${prevSet.reps} повт.` : `${fmt(prevSet.weight)} × ${prevSet.reps}`}`
                  : 'в прошлый раз —'}
              </Muted>
            </div>
            {nextName && live.phase !== 'reps' && (
              <div className="mt-1 text-[15px]"><Muted>Сразу после: </Muted>{nextName}</div>
            )}
          </Block>

          {/* Фаза */}
          {live.phase === 'ready' && (
            <Block strong inset>
              {!repsBased && (
                <BigValue
                  label={`Вес, ${unit}`}
                  value={draftW}
                  onMinus={() => setDraftW(Math.max(0, +((draftW ?? 0) - step).toFixed(2)))}
                  onPlus={() => setDraftW(+((draftW ?? 0) + step).toFixed(2))}
                  onSet={setDraftW}
                />
              )}
              <div className="text-center mt-2 text-[15px]">
                <Muted>
                  {ex.repMin != null ? `Цель: ${ex.repMin}–${ex.repMax} повторов` : repsBased ? 'Цель: больше повторов, чем в прошлый раз' : ''}
                  {perSide && (ex.repMin != null || repsBased ? ' на каждую сторону' : 'На каждую сторону')}
                </Muted>
              </div>
              <Button large rounded className="mt-4" onClick={act(() => save(beginSet(w, exercises)))}>
                <Icon name="play_fill" className="!text-[18px] mr-1.5" /> Начать подход
              </Button>
              <Button large rounded clear className="mt-1" onClick={act(() => save(endSet(w, false)))}>
                Ввести без таймера
              </Button>
            </Block>
          )}

          {live.phase === 'set' && (
            <Block strong inset className="text-center">
              <Muted className="text-[13px] uppercase tracking-wide">{live.side ? `Сторона ${live.side} из 2` : 'Подход идёт'}</Muted>
              <div className="text-[72px] font-light tabular-nums leading-none my-3">{clock(secSince(live.phaseStartedAt, now))}</div>
              {!repsBased && draftW != null && (
                <div className="text-[17px] mb-4">
                  {fmt(draftW)} {unit}
                </div>
              )}
              <Button large rounded className="!bg-green-500" onClick={act(() => save(live.side === 1 ? endSide(w, exercises) : endSet(w, true)))}>
                <Icon name="checkmark_alt" className="!text-[18px] mr-1.5" /> {live.side === 1 ? 'Закончить сторону' : 'Закончить подход'}
              </Button>
            </Block>
          )}

          {live.phase === 'reps' && (
            <Block strong inset>
              {switchLeft != null && (
                <div className={`mb-4 px-3 py-2 rounded-xl flex items-center gap-2 text-[15px] ${switchLeft > 0 ? 'bg-primary/10' : 'bg-orange-500/15'}`}>
                  <span className="flex-1 leading-snug"><Muted>Дальше: </Muted><b>{nextName}</b></span>
                  <span className="font-semibold tabular-nums">{switchLeft > 0 ? clock(switchLeft) : 'пора'}</span>
                </div>
              )}
              <BigValue
                label={perSide ? 'Повторов на сторону?' : 'Сколько повторов?'}
                value={draftR}
                decimal={false}
                onMinus={() => setDraftR(Math.max(0, (draftR ?? 0) - 1))}
                onPlus={() => setDraftR((draftR ?? 0) + 1)}
                onSet={setDraftR}
              />
              {perSide && <Muted className="block text-center text-[13px] mt-1">Если вышло по-разному, запиши меньшее</Muted>}
              {ex.repMin != null && ex.repMax != null && (
                <div className="flex flex-wrap justify-center gap-2 mt-3">
                  {Array.from({ length: ex.repMax - ex.repMin + 3 }, (_, i) => ex.repMin! - 2 + i)
                    .filter((n) => n > 0)
                    .map((n) => (
                      <button
                        key={n}
                        onClick={() => setDraftR(n)}
                        className={`h-9 min-w-11 px-2 rounded-full text-[15px] tabular-nums ${
                          draftR === n ? 'bg-primary text-white' : 'bg-black/5 dark:bg-white/10'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                </div>
              )}
              {!repsBased && (
                <div className="flex items-center justify-between mt-4 px-1">
                  <span className="text-[15px]">Вес, {unit}</span>
                  <div className="flex items-center gap-2">
                    <RoundBtn label="Меньше" icon="minus" onClick={() => setDraftW(Math.max(0, +((draftW ?? 0) - step).toFixed(2)))} />
                    <span className="w-14 text-center text-[17px] font-semibold tabular-nums">{draftW == null ? '—' : fmt(draftW)}</span>
                    <RoundBtn label="Больше" icon="plus" onClick={() => setDraftW(+((draftW ?? 0) + step).toFixed(2))} />
                  </div>
                </div>
              )}
              <Button
                large
                rounded
                className="mt-4"
                disabled={!draftR}
                onClick={act(() =>
                  save(saveSet(w, repsBased ? null : draftW, draftR, draftW !== set.weight || draftR !== set.reps, exercises)),
                )}
              >
                <Icon name="checkmark_alt" className="!text-[18px] mr-1.5" /> {switchLeft != null && switchLeft <= 0 ? 'Сохранить и начать' : 'Сохранить'}
              </Button>
            </Block>
          )}

          {live.phase === 'rest' && <Rest w={w} now={now} exercises={exercises} onSkip={act(() => save(endRest(w, exercises)))} onAdjust={(d) => save(adjustRest(w, d))} />}

          {/* Действия с упражнением */}
          {live.phase !== 'set' && (
            <List strong inset>
              <ListItem link chevron={false} title="Добавить подход" media={<Icon name="plus_circle" className="!text-[22px] text-primary" />} onClick={() => save(addSetHere(w, uid()))} />
              {w.entries.some((e, i) => i !== live.entryIdx && e.sets.some((s) => !s.done)) && (
                <ListItem link chevron={false} title="Следующее упражнение" media={<Icon name="forward_end_fill" className="!text-[20px] text-primary" />} onClick={() => save(skipExercise(w))} />
              )}
              <li className="px-4 py-3">
                <textarea
                  rows={2}
                  placeholder="Заметка к упражнению: хват, боль, ощущения…"
                  className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-black/30 dark:placeholder:text-white/30"
                  value={entry.note}
                  onChange={(e) => save({ ...w, entries: w.entries.map((x, i) => (i === live.entryIdx ? { ...x, note: e.target.value } : x)) })}
                />
              </li>
            </List>
          )}
        </>
      )}

      {/* Дальше по плану */}
      <SectionHeader title="План" />
      <List strong inset>
        {w.entries.map((e, i) => {
          const x = exercises.find((q) => q.id === e.exerciseId);
          const d = e.sets.filter((s) => s.done).length;
          const current = i === live.entryIdx && live.phase !== 'done';
          return (
            <ListItem
              key={e.id}
              link={!current && d < e.sets.length && live.phase !== 'set'}
              chevron={false}
              onClick={() => !current && d < e.sets.length && live.phase !== 'set' && save(goTo(w, i))}
              media={
                d === e.sets.length ? (
                  <Icon name="checkmark_circle_fill" className="!text-[22px] text-green-500" />
                ) : (
                  <span className={`w-[22px] text-center font-semibold tabular-nums ${current ? 'text-primary' : 'text-black/35 dark:text-white/35'}`}>{i + 1}</span>
                )
              }
              title={<span className={current ? 'font-semibold' : ''}>{x?.name ?? '—'}</span>}
              subtitle={inSuperset(groupsOf(w.entries), i) ? <SetTag /> : undefined}
              after={<span className="text-[15px] tabular-nums">{d}/{e.sets.length}</span>}
            />
          );
        })}
      </List>

      <Dialog
        opened={confirmFinish}
        onBackdropClick={() => setConfirmFinish(false)}
        title="Завершить тренировку?"
        content={`Невыполненные подходы (${undone}) не сохранятся.`}
        buttons={
          <>
            <DialogButton onClick={() => setConfirmFinish(false)}>Отмена</DialogButton>
            <DialogButton strong onClick={finish}>Завершить</DialogButton>
          </>
        }
      />
      <Dialog
        opened={tech}
        onBackdropClick={() => setTech(false)}
        title={ex?.name}
        content={
          <div className="text-left space-y-1">
            <div>{ex?.technique || 'Заметок по технике нет.'}</div>
            {ex && ex.repMin != null && (
              <div className="opacity-60">
                Диапазон {ex.repMin}–{ex.repMax} · шаг {ex.step ?? '—'} кг · отдых {clock(ex.restSec ?? 90)}
                {ex.twoDumbbells ? ' · вес за одну гантель' : ''}
              </div>
            )}
          </div>
        }
        buttons={<DialogButton onClick={() => setTech(false)}>OK</DialogButton>}
      />
    </Page>
  );
}

function Rest({ w, now, exercises, onSkip, onAdjust }: { w: Workout; now: number; exercises: Exercise[]; onSkip: () => void; onAdjust: (d: number) => void }) {
  const live = w.live!;
  const total = live.restTotal ?? 90;
  const left = total - secSince(live.phaseStartedAt, now);
  const frac = Math.max(0, Math.min(1, left / Math.max(1, total)));
  const R = 88;
  const C = 2 * Math.PI * R;
  const nextEntry = w.entries[live.entryIdx];
  const nextSet = nextEntry?.sets[live.setIdx];
  const nextEx = exercises.find((e) => e.id === nextEntry?.exerciseId);
  const auto = live.switching || !!live.side;
  const sameExercise = live.restAfter?.entryIdx === live.entryIdx;
  return (
    <Block strong inset className="text-center">
      <Muted className="text-[13px] uppercase tracking-wide">{live.side ? 'Смени сторону' : live.switching ? 'Сет: займи позицию' : 'Отдых'}</Muted>
      <div className="relative w-[200px] h-[200px] mx-auto my-3">
        <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90" aria-hidden>
          <circle cx="100" cy="100" r={R} fill="none" strokeWidth="10" className="stroke-black/10 dark:stroke-white/15" />
          <circle
            cx="100"
            cy="100"
            r={R}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            stroke="var(--color-primary)"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - frac)}
            style={{ transition: 'stroke-dashoffset 0.25s linear' }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-[52px] font-light tabular-nums">{clock(left)}</div>
      </div>
      <div className="flex justify-center gap-3">
        <Button rounded tonal className="!w-auto px-5" onClick={() => onAdjust(-15)}>−15 с</Button>
        <Button rounded tonal className="!w-auto px-5" onClick={() => onAdjust(15)}>+15 с</Button>
      </div>
      <div className="mt-4 text-[15px]">
        <Muted>Дальше: </Muted>
        {live.side ? (
          <b>вторая сторона</b>
        ) : sameExercise ? (
          <span>
            подход{nextSet?.weight != null ? ` · ${fmt(nextSet.weight)} кг` : ''}
            {nextSet?.reps != null ? ` × ${nextSet.reps}` : ''}
          </span>
        ) : (
          <b>{nextEx?.name}</b>
        )}
        {auto && nextSet?.weight != null && <div className="mt-0.5 text-[20px] font-semibold tabular-nums">{fmt(nextSet.weight)} {nextEx?.twoDumbbells ? 'кг × 2' : 'кг'}</div>}
        {auto && <Muted className="block mt-1 text-[13px]">{live.side ? 'Начнётся сама' : 'Подход начнётся сам'}</Muted>}
      </div>
      <Button large rounded clear className="mt-2" onClick={onSkip}>
        {auto ? 'Начать сейчас' : 'Пропустить отдых'}
      </Button>
    </Block>
  );
}

function RoundBtn({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button aria-label={label} onClick={onClick} className="w-11 h-11 rounded-full bg-black/5 dark:bg-white/10 text-primary flex items-center justify-center active:opacity-60">
      <Icon name={icon} className="!text-[20px]" />
    </button>
  );
}

function BigValue({
  label, value, onMinus, onPlus, onSet, decimal = true,
}: {
  label: string;
  value: number | null;
  onMinus: () => void;
  onPlus: () => void;
  onSet: (v: number | null) => void;
  decimal?: boolean;
}) {
  const [text, setText] = useState(value == null ? '' : fmt(value));
  useEffect(() => {
    const parsed = text === '' ? null : Number(text.replace(',', '.'));
    if (parsed !== value) setText(value == null ? '' : fmt(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className="text-center">
      <Muted className="text-[13px] uppercase tracking-wide">{label}</Muted>
      <div className="flex items-center justify-center gap-4 mt-2">
        <RoundBtn label="Меньше" icon="minus" onClick={onMinus} />
        <input
          aria-label={label}
          inputMode={decimal ? 'decimal' : 'numeric'}
          value={text}
          placeholder="—"
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            const t = e.target.value.replace('.', ',').replace(decimal ? /[^\d,]/g : /\D/g, '');
            setText(t);
            const n = Number(t.replace(',', '.'));
            onSet(t === '' || Number.isNaN(n) ? null : n);
          }}
          className="w-32 bg-transparent text-center text-[56px] font-semibold tabular-nums leading-none outline-none"
        />
        <RoundBtn label="Больше" icon="plus" onClick={onPlus} />
      </div>
    </div>
  );
}
