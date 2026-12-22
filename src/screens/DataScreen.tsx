import { useRef, useState } from 'react';
import { BlockFooter, Dialog, DialogButton, List, ListItem, Navbar, Page, Toast } from 'konsta/react';
import { exportJSON, importJSON, resetAll, selectTemplates, today, useStore } from '../model/store';
import { followedIncrease } from '../logic/progress';
import { templateAdherence } from '../logic/templates';
import { planAdherence } from '../logic/schedule';
import type { Workout } from '../model/types';
import { Icon } from '../ui/common';
import { SectionHeader } from '../ui/ios';

/** Метрики гипотез из описания проекта. Считаются только по тренировкам, внесённым в приложении. */
function useHypothesisMetrics(workouts: Workout[]) {
  const own = workouts.filter((w) => w.source !== 'notion' && w.finishedAt);
  const sets = own.flatMap((w) => w.entries.flatMap((e) => e.sets.filter((s) => s.done)));
  const oneTap = sets.filter((s) => s.edits === 0).length;

  // Рекомендации «повысить» и следующее выполнение того же упражнения
  const sorted = [...workouts].sort((a, b) => (a.date < b.date ? -1 : 1));
  let given = 0;
  let followed = 0;
  sorted.forEach((w, i) => {
    w.entries.forEach((e) => {
      if (e.recommendation?.kind !== 'increase') return;
      const next = sorted.slice(i + 1).flatMap((x) => x.entries).find((x) => x.exerciseId === e.exerciseId && x.sets.some((s) => s.done));
      if (!next) return;
      given++;
      if (followedIncrease(e.recommendation, next)) followed++;
    });
  });
  return { ownWorkouts: own.length, sets: sets.length, oneTap, given, followed, tpl: templateAdherence(workouts), plan: planAdherence(workouts, today()) };
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');

export default function DataScreen() {
  const workouts = useStore((d) => d.workouts);
  const exercises = useStore((d) => d.exercises);
  const templates = useStore(selectTemplates);
  const m = useHypothesisMetrics(workouts);
  const file = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const flash = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 2500);
  };

  const doExport = () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitme-backup-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      const r = importJSON(await f.text());
      flash(`Импортировано тренировок: ${r.workouts}${r.templates ? `, шаблонов: ${r.templates}` : ''}`);
    } catch (e) {
      flash(e instanceof Error ? e.message : 'Не удалось прочитать файл');
    }
    if (file.current) file.current.value = '';
  };

  return (
    <Page className="pb-32">
      <Navbar title="Данные" />

      <SectionHeader title="Метрики" />
      <List strong inset>
        <ListItem title="Тренировок в приложении" after={String(m.ownWorkouts)} />
        <ListItem title="Подходы одним тапом" footer="Отмечены галочкой без правки предзаполненных цифр" after={`${pct(m.oneTap, m.sets)} из ${m.sets}`} />
        <ListItem title="Рекомендации «повысить»" footer="Выполнено: в следующий раз взят рекомендованный вес" after={`${m.followed} из ${m.given}`} />
        <ListItem title="Тренировки по шаблону без правок" footer="Состав упражнений не меняли. Низкая доля — шаблоны пора пересобрать" after={`${pct(m.tpl.unchanged, m.tpl.total)} из ${m.tpl.total}`} />
        <ListItem title="Запланированные, сделанные в срок" footer="План хотя бы накануне, тренировка не позже своего дня. Удалённые из плана не считаются" after={`${pct(m.plan.onTime, m.plan.total)} из ${m.plan.total}`} />
      </List>
      <BlockFooter>Считаются только тренировки, внесённые в приложении: импорт из Notion в метрики не попадает.</BlockFooter>

      <SectionHeader title="Хранение" />
      <List strong inset>
        <ListItem title="Всего тренировок" after={String(workouts.length)} />
        <ListItem title="Упражнений в справочнике" after={String(exercises.length)} />
        <ListItem title="Шаблонов" after={String(templates.length)} />
        <ListItem link chevron={false} title="Экспорт в файл" media={<Icon name="arrow_up_doc" className="!text-[22px] text-primary" />} onClick={doExport} />
        <ListItem link chevron={false} title="Импорт из файла" footer="Бэкап FitMe или история из Notion" media={<Icon name="arrow_down_doc" className="!text-[22px] text-primary" />} onClick={() => file.current?.click()} />
      </List>
      <BlockFooter>
        Данные хранятся только на этом телефоне. Делай экспорт раз в неделю — это бэкап и способ перенести историю в будущую нативную версию.
      </BlockFooter>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

      <List strong inset>
        <ListItem link chevron={false} title={<span className="text-red-500">Стереть все данные</span>} onClick={() => setConfirmReset(true)} />
      </List>

      <Dialog
        opened={confirmReset}
        onBackdropClick={() => setConfirmReset(false)}
        title="Стереть все данные?"
        content="Удалятся все тренировки, шаблоны и правки справочника. Сначала сделай экспорт."
        buttons={
          <>
            <DialogButton onClick={() => setConfirmReset(false)}>Отмена</DialogButton>
            <DialogButton strong className="!bg-red-500 !text-white" onClick={() => { resetAll(); setConfirmReset(false); flash('Данные стёрты'); }}>
              Стереть
            </DialogButton>
          </>
        }
      />
      <Toast position="center" opened={!!toast}>
        <div className="shrink">{toast}</div>
      </Toast>
    </Page>
  );
}
