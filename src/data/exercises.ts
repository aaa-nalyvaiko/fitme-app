import type { Exercise } from '../model/types';

// Справочник упражнений, перенесён из Notion «Gym Tracker / Упражнения» (29.11.2026).
// id = id страницы в Notion, чтобы импорт истории сопоставлялся без ошибок.

type Seed = Omit<Exercise, 'archived' | 'technique'> & { technique?: string };

const seed: Seed[] = [
  // ── Верх
  { id: '42173e82909d81458113d8a211f537f7', name: 'Австралийские подтягивания с согнутыми ногами', zone: 'Верх', muscles: ['Середина спины', 'Широчайшие'], equipment: 'Свой вес', twoDumbbells: false, repMin: null, repMax: null, step: null, technique: 'Цель прогрессии. Нагрузку можно поднимать, опуская перекладину ниже.' },
  { id: '42173e82909d816ab8f9e028d4ff2387', name: 'Жим лёжа в Смите', zone: 'Верх', muscles: ['Грудь', 'Трицепс', 'Передняя дельта'], equipment: 'Смит', twoDumbbells: false, repMin: 8, repMax: 12, step: 5, technique: 'В «Вес» вписывается добавленный на гриф вес, без веса грифа.' },
  { id: '42573e82909d8184b7fbe2513bd6be07', name: 'Жим над головой в Смите', zone: 'Верх', muscles: ['Передняя дельта', 'Средняя дельта', 'Трицепс'], equipment: 'Смит', twoDumbbells: false, repMin: 8, repMax: 12, step: 5, technique: 'В «Вес» вписывается добавленный на гриф вес, без веса грифа. Суперсет на плечи.' },
  { id: '42173e82909d81c783a6f8007c221c8b', name: 'Махи в наклоне на заднюю дельту', zone: 'Верх', muscles: ['Задняя дельта'], equipment: 'Гантели', twoDumbbells: true, repMin: 10, repMax: 12, step: 5, technique: 'Сидя в наклоне.' },
  { id: '42173e82909d81febd22dc106bd26cb5', name: 'Махи на среднюю дельту', zone: 'Верх', muscles: ['Средняя дельта'], equipment: 'Гантели', twoDumbbells: true, repMin: 10, repMax: 12, step: 5 },
  { id: '42173e82909d81139811df67bffda9ac', name: 'Негативные подтягивания', zone: 'Верх', muscles: ['Широчайшие'], equipment: 'Свой вес', twoDumbbells: false, repMin: null, repMax: null, step: null, technique: 'Цель прогрессии. В заметке можно записывать время опускания в секундах.' },
  { id: '42173e82909d81c58576c99efa2eb74b', name: 'Обратные отжимания', zone: 'Верх', muscles: ['Трицепс'], equipment: 'Свой вес', twoDumbbells: false, repMin: null, repMax: null, step: null, technique: 'В отказ. Суперсет с тягой на бицепс в кроссовере.' },
  { id: '42173e82909d81bf9194da81e7a76214', name: 'Отжимания от колен', zone: 'Верх', muscles: ['Грудь', 'Трицепс'], equipment: 'Свой вес', twoDumbbells: false, repMin: null, repMax: null, step: null, technique: 'В конце тренировки, в отказ.' },
  { id: '42173e82909d815d90f8e6957a302876', name: 'Подъёмы гантелей перед собой', zone: 'Верх', muscles: ['Передняя дельта'], equipment: 'Гантели', twoDumbbells: false, repMin: 12, repMax: 15, step: 2.5, technique: 'Одна гантель в двух руках перед собой. До 28.11 делала с двумя гантелями.' },
  { id: '42173e82909d81e7932df9b911306d98', name: 'Полуподтягивания спиной', zone: 'Верх', muscles: ['Широчайшие'], equipment: 'Свой вес', twoDumbbells: false, repMin: null, repMax: null, step: null, technique: 'Цель прогрессии. Движение только спиной, без полного подъёма.' },
  { id: '42173e82909d81129f01d35f2edc3daf', name: 'Пуловер в кроссовере', zone: 'Верх', muscles: ['Широчайшие'], equipment: 'Кроссовер', twoDumbbells: false, repMin: 10, repMax: 15, step: 5 },
  { id: '42173e82909d81b9ab64f3289f98ba64', name: 'Ротаторная манжета с резинкой', zone: 'Верх', muscles: ['Ротаторы'], equipment: 'Резинка', twoDumbbells: false, repMin: null, repMax: null, step: null },
  { id: '42173e82909d81fe942bdb1a8db51bff', name: 'Тяга вертикального блока', zone: 'Верх', muscles: ['Широчайшие'], equipment: 'Блок', twoDumbbells: false, repMin: 10, repMax: 12, step: 5, technique: 'Хват чуть шире плеч. Предел сейчас — руки, а не спина.' },
  { id: '42173e82909d8134b856f5e8746f2828', name: 'Тяга гантели в наклоне', zone: 'Верх', muscles: ['Широчайшие', 'Середина спины'], equipment: 'Гантели', twoDumbbells: false, repMin: 10, repMax: 12, step: 2.5, technique: 'Повторы указаны на каждую руку.' },
  { id: '42173e82909d812181fed1d9efeb4cfd', name: 'Тяга горизонтального блока узким хватом', zone: 'Верх', muscles: ['Середина спины', 'Широчайшие'], equipment: 'Блок', twoDumbbells: false, repMin: 8, repMax: 10, step: 5 },
  { id: '42173e82909d81abbbfaf31059b0995c', name: 'Тяга к лицу на заднюю дельту (лопатки зафиксированы)', zone: 'Верх', muscles: ['Задняя дельта'], equipment: 'Кроссовер', twoDumbbells: false, repMin: 10, repMax: 15, step: 5, technique: 'Стоя, с небольшим наклоном назад.' },
  { id: '42573e82909d81308ea0de2bab02f104', name: 'Тяга к лицу на ромбовидные (лопатки двигаются)', zone: 'Верх', muscles: ['Середина спины', 'Нижняя трапеция'], equipment: 'Кроссовер', twoDumbbells: false, repMin: 12, repMax: 15, step: 5, technique: 'Блок на уровне груди. Старт: лопатки разведены вперёд. Сначала свести и опустить лопатки, потом тянуть локтями ниже плеч. Пауза 1–2 с в сжатии.' },
  { id: '42173e82909d8149a49dec2ce12af0ae', name: 'Тяга на бицепс в кроссовере', zone: 'Верх', muscles: ['Бицепс'], equipment: 'Кроссовер', twoDumbbells: false, repMin: 8, repMax: 12, step: 5, technique: 'Суперсет с обратными отжиманиями.' },
  // ── Низ
  { id: '42173e82909d819685ced37e602f0269', name: 'Боковые кикбеки в кроссовере', zone: 'Низ', muscles: ['Ягодицы: средняя'], equipment: 'Кроссовер', twoDumbbells: false, repMin: 12, repMax: 15, step: 5 },
  { id: '42173e82909d811ab0f3f23d60b0a73b', name: 'Боковые кикбеки с резинкой', zone: 'Низ', muscles: ['Ягодицы: средняя'], equipment: 'Резинка', twoDumbbells: false, repMin: 8, repMax: 12, step: null, technique: 'С опорой, в наклоне, колени согнуты.' },
  { id: '42173e82909d81a4bbdac946e6b6cfbc', name: 'Болгарские выпады', zone: 'Низ', muscles: ['Ягодицы: большая', 'Квадрицепс'], equipment: 'Гантели', twoDumbbells: false, repMin: 8, repMax: 12, step: 2.5, technique: 'Одна гантель. Ротация корпуса в нижнем положении.' },
  { id: '42173e82909d811da799e0c7b336ce40', name: 'Кикбеки в кроссовере', zone: 'Низ', muscles: ['Ягодицы: большая', 'Ягодицы: средняя'], equipment: 'Кроссовер', twoDumbbells: false, repMin: 12, repMax: 15, step: 5, technique: 'Ручка на уровне пояса, отведение немного по диагонали, нога почти прямая, корпус наклонён несильно.' },
  { id: '42173e82909d81b08c43c68245213a52', name: 'Румынская тяга', zone: 'Низ', muscles: ['Бицепс бедра', 'Ягодицы: большая'], equipment: 'Штанга', twoDumbbells: false, repMin: 12, repMax: 15, step: 5, technique: 'Предел сейчас — хват, а не мышцы.' },
  { id: '42173e82909d817995ecef6a70ebf7f9', name: 'Румынская тяга на одну ногу', zone: 'Низ', muscles: ['Бицепс бедра', 'Ягодицы: большая'], equipment: 'Гантели', twoDumbbells: false, repMin: 8, repMax: 12, step: 2.5, technique: 'Вторая нога лежит на лавке. Ротация корпуса внизу. Не ниже уровня сгиба в тазу.' },
  { id: '42173e82909d81739d4de719220adf99', name: 'Ягодичный мост в Смите', zone: 'Низ', muscles: ['Ягодицы: большая'], equipment: 'Смит', twoDumbbells: false, repMin: 8, repMax: 12, step: 5, technique: 'Разминка: 1×15 с 20 кг. Вес указан на штанге.' },
];

export const SEED_EXERCISES: Exercise[] = seed.map((e) => ({
  ...e,
  technique: e.technique ?? '',
  archived: false,
}));

export const MUSCLES = [
  'Ягодицы: большая', 'Ягодицы: средняя', 'Бицепс бедра', 'Квадрицепс', 'Приводящие', 'Икры',
  'Широчайшие', 'Середина спины', 'Нижняя трапеция', 'Разгибатели спины', 'Грудь', 'Передняя дельта', 'Средняя дельта',
  'Задняя дельта', 'Ротаторы', 'Бицепс', 'Трицепс', 'Пресс',
];

export const EQUIPMENT = ['Штанга', 'Смит', 'Гантели', 'Тренажёр', 'Блок', 'Кроссовер', 'Свой вес', 'Резинка'] as const;
