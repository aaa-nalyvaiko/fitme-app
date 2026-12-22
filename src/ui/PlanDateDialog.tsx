import { useState } from 'react';
import { Dialog, DialogButton } from 'konsta/react';
import { today } from '../model/store';

/** Выбор дня для тренировки из шаблона */
export default function PlanDateDialog({ opened, onClose, onPick }: { opened: boolean; onClose: () => void; onPick: (date: string) => void }) {
  const [day, setDay] = useState(today());
  return (
    <Dialog
      opened={opened}
      onBackdropClick={onClose}
      title="На какой день?"
      content={
        <input
          type="date"
          aria-label="Дата тренировки"
          value={day}
          onChange={(e) => e.target.value && setDay(e.target.value)}
          className="w-full h-11 px-3 mt-1 rounded-xl bg-black/5 dark:bg-white/10 text-[17px] text-black dark:text-white outline-none"
        />
      }
      buttons={
        <>
          <DialogButton onClick={onClose}>Отмена</DialogButton>
          <DialogButton strong onClick={() => onPick(day)}>Готово</DialogButton>
        </>
      }
    />
  );
}
