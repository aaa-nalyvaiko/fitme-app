import { ActionsButton } from 'konsta/react';
import { inSuperset, linkNext, runAt, unlink } from '../logic/supersets';
import { uid } from '../model/store';

/** Пункты меню упражнения: объединить в сет / разъединить */
export default function SetActions({ groups, idx, onChange }: { groups: (string | undefined)[]; idx: number; onChange: (g: (string | undefined)[]) => void }) {
  if (idx < 0) return null;
  const linked = inSuperset(groups, idx);
  const hasNext = runAt(groups, idx)[1] < groups.length - 1;
  return (
    <>
      {hasNext && (
        <ActionsButton onClick={() => onChange(linkNext(groups, idx, uid()))}>
          {linked ? 'Добавить в сет следующее' : 'Объединить в сет со следующим'}
        </ActionsButton>
      )}
      {linked && <ActionsButton onClick={() => onChange(unlink(groups, idx))}>Разъединить сет</ActionsButton>}
    </>
  );
}
