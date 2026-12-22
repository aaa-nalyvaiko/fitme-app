import { useEffect, useState } from 'react';
import { BlockFooter, Checkbox, List, ListInput, ListItem, Navbar, Page, Popup } from 'konsta/react';
import { uid, upsertExercise } from '../model/store';
import type { Equipment, Exercise, Zone } from '../model/types';
import { DEFAULT_SIDE_REST, isPerSide } from '../logic/sides';
import { EQUIPMENT, MUSCLES } from '../data/exercises';
import { IOSSwitch, NavIconButton, SectionHeader } from '../ui/ios';

const empty = (): Exercise => ({
  id: uid(), name: '', zone: 'Верх', muscles: [], equipment: 'Гантели', twoDumbbells: false,
  repMin: 10, repMax: 12, step: 2.5, technique: '', archived: false,
});

type Ev = React.ChangeEvent<HTMLInputElement>;
const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));

export default function ExerciseEditor({
  opened, onClose, exercise,
}: {
  opened: boolean;
  onClose: () => void;
  exercise?: Exercise;
}) {
  const [e, setE] = useState<Exercise>(exercise ?? empty());
  useEffect(() => {
    if (opened) setE(exercise ?? empty());
  }, [opened, exercise]);
  const set = (p: Partial<Exercise>) => setE((x) => ({ ...x, ...p }));
  const valid = e.name.trim().length > 0;

  return (
    <Popup opened={opened} onBackdropClick={onClose}>
      <Page className="pb-10">
        <Navbar
          title={exercise ? 'Изменить' : 'Новое упражнение'}
          left={<NavIconButton kind="close" label="Отмена" onClick={onClose} />}
          right={
            <NavIconButton
              kind="check"
              label="Сохранить"
              disabled={!valid}
              onClick={() => {
                upsertExercise({ ...e, name: e.name.trim() });
                onClose();
              }}
            />
          }
        />
        <List strong inset>
          <ListInput label="Название" type="text" value={e.name} placeholder="Например, жим гантелей" onChange={(x: Ev) => set({ name: x.target.value })} />
          <ListInput label="Зона" type="select" dropdown value={e.zone} onChange={(x: Ev) => set({ zone: x.target.value as Zone })}>
            {['Верх', 'Низ', 'Пресс'].map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </ListInput>
          <ListInput label="Оборудование" type="select" dropdown value={e.equipment} onChange={(x: Ev) => set({ equipment: x.target.value as Equipment })}>
            {EQUIPMENT.map((z) => (
              <option key={z} value={z}>{z}</option>
            ))}
          </ListInput>
          <ListItem
            title="Две гантели"
            footer="Вводишь вес одной, в расчётах удваивается"
            after={<IOSSwitch label="Две гантели" checked={e.twoDumbbells} onChange={(v) => set({ twoDumbbells: v })} />}
          />
          <ListItem
            title="На каждую сторону"
            footer="Подход из двух частей с паузой между ними. Повторы вводишь на одну сторону"
            after={<IOSSwitch label="На каждую сторону" checked={isPerSide(e)} onChange={(v) => set({ perSide: v })} />}
          />
          {isPerSide(e) && (
            <ListInput label="Пауза между сторонами, сек" type="text" inputMode="numeric" placeholder={String(DEFAULT_SIDE_REST)} value={e.sideRestSec ?? ''} onChange={(x: Ev) => set({ sideRestSec: num(x.target.value) ?? undefined })} />
          )}
        </List>

        <SectionHeader title="Прогрессия" />
        <List strong inset>
          <ListInput label="Повторы: от" type="text" inputMode="numeric" value={e.repMin ?? ''} onChange={(x: Ev) => set({ repMin: num(x.target.value) })} />
          <ListInput label="Повторы: до" type="text" inputMode="numeric" value={e.repMax ?? ''} onChange={(x: Ev) => set({ repMax: num(x.target.value) })} />
          <ListInput label="Шаг веса, кг" type="text" inputMode="decimal" value={e.step ?? ''} onChange={(x: Ev) => set({ step: num(x.target.value) })} />
          <ListInput label="Отдых между подходами, сек" type="text" inputMode="numeric" placeholder="90" value={e.restSec ?? ''} onChange={(x: Ev) => set({ restSec: num(x.target.value) ?? undefined })} />
        </List>

        <SectionHeader title="Группы мышц" />
        <List strong inset>
          {MUSCLES.map((m) => (
            <ListItem
              key={m}
              label
              title={m}
              media={
                <Checkbox
                  component="div"
                  checked={e.muscles.includes(m)}
                  onChange={() => set({ muscles: e.muscles.includes(m) ? e.muscles.filter((x) => x !== m) : [...e.muscles, m] })}
                />
              }
            />
          ))}
        </List>
        <BlockFooter>{e.muscles.length ? `Основная — ${e.muscles[0]}: по ней упражнение попадает в группу. ` : ''}Основной считается та, что отмечена первой.</BlockFooter>

        <SectionHeader title="Техника" />
        <List strong inset>
          <ListInput type="textarea" placeholder="Заметки по технике" value={e.technique} inputClassName="!h-24 resize-none" onChange={(x: Ev) => set({ technique: x.target.value })} />
        </List>

        {exercise && (
          <List strong inset>
            <ListItem title="В архиве" footer="Скрыто из выбора, история сохраняется" after={<IOSSwitch label="В архиве" checked={e.archived} onChange={(v) => set({ archived: v })} />} />
          </List>
        )}
      </Page>
    </Popup>
  );
}
