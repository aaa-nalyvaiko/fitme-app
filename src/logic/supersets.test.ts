import { describe, expect, it } from 'vitest';
import { linkNext, moveInSets, packGroups, runAt, shapeOf, signature, toggleLink, unlink, withIds } from './supersets';
import type { Workout } from '../model/types';

const u = undefined;

describe('сеты', () => {
  it('объединяет соседей и расширяет до трёх', () => {
    const two = linkNext([u, u, u], 0, 's');
    expect(two).toEqual(['s', 's', u]);
    expect(linkNext(two, 0, 't')).toEqual(['t', 't', 't']);
    expect(linkNext([u, u], 1, 's')).toEqual([u, u]);
  });
  it('разъединяет сет целиком, соседний не трогает', () => {
    expect(unlink(['a', 'a', 'b', 'b'], 1)).toEqual([u, u, 'b', 'b']);
  });
  it('связка между соседями: объединяет, а в тройке режет только в этом месте', () => {
    expect(toggleLink([u, u, u], 1, 's')).toEqual([u, 's', 's']);
    const cut = toggleLink(['s', 's', 's'], 1, 'n');
    expect(signature({ exerciseIds: ['A', 'B', 'C'], supersets: packGroups(['A', 'B', 'C'], cut) })).toBe('A+B|C');
    const apart = toggleLink(['s', 's'], 0, 'n');
    expect(packGroups(['A', 'B'], apart)).toBeUndefined();
  });
  it('одиночная метка — не сет', () => {
    expect(runAt(['a', u], 0)).toEqual([0, 0]);
  });
  it('перемещение не разрывает сет', () => {
    const g = [u, 's', 's', u];
    expect(moveInSets(['X', 'A', 'B', 'Y'], g, 1, 1)).toEqual(['X', 'B', 'A', 'Y']); // внутри
    expect(moveInSets(['X', 'A', 'B', 'Y'], g, 1, -1)).toEqual(['A', 'B', 'X', 'Y']); // сет целиком вверх
    expect(moveInSets(['X', 'A', 'B', 'Y'], g, 2, 1)).toEqual(['X', 'Y', 'A', 'B']); // сет целиком вниз
    expect(moveInSets(['X', 'A', 'B', 'Y'], g, 3, -1)).toEqual(['X', 'Y', 'A', 'B']); // через сет
    expect(moveInSets(['A', 'B'], ['s', 's'], 0, -1)).toEqual(['A', 'B']);
  });
  it('шаблон: удалённое и возвращённое упражнение не попадает в старый сет', () => {
    const t = { exerciseIds: ['A', 'B', 'C'], supersets: { A: 's', B: 's' } };
    const cut = withIds(t, ['B', 'C']);
    expect(cut.supersets).toBeUndefined();
    expect(signature(withIds(cut, ['B', 'A', 'C']))).toBe('B|A|C');
  });
  it('состав тренировки с сетами', () => {
    const e = (id: string, superset?: string) => ({ id, exerciseId: id, note: '', sets: [], superset });
    const w = { entries: [e('A', 's'), e('B', 's'), e('C', 'одиночная')] } as unknown as Workout;
    expect(signature(shapeOf(w))).toBe('A+B|C');
  });
});
