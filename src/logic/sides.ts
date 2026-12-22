import type { Exercise } from '../model/types';

export const DEFAULT_SIDE_REST = 30;

const ONE_SIDED = /болгарск|кикбек|(одн(ой|у|ою)|кажд(ой|ую))\s+(рук|ног|сторон)|по одной/i;

/** Упражнение на стороны: явная настройка важнее догадки по названию */
export const isPerSide = (ex: Pick<Exercise, 'name' | 'perSide'> | undefined): boolean => !!ex && (ex.perSide ?? ONE_SIDED.test(ex.name));

export const sideRestOf = (ex: Pick<Exercise, 'sideRestSec'> | undefined): number => ex?.sideRestSec ?? DEFAULT_SIDE_REST;
