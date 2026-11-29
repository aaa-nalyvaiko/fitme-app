import { useEffect, useState } from 'react';
import { App as KApp, Tabbar, TabbarLink } from 'konsta/react';
import { Icon } from './ui/common';
import { NavContext, type Route, type Tab } from './nav';
import WorkoutsScreen from './screens/WorkoutsScreen';
import WorkoutScreen from './screens/WorkoutScreen';
import PlanScreen from './screens/PlanScreen';
import SessionScreen from './screens/SessionScreen';
import SummaryScreen from './screens/SummaryScreen';
import ExercisesScreen from './screens/ExercisesScreen';
import ExerciseScreen from './screens/ExerciseScreen';
import DataScreen from './screens/DataScreen';
import { requestPersist } from './model/store';

function useDarkMode() {
  const q = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const [dark, setDark] = useState(!!q?.matches);
  useEffect(() => {
    if (!q) return;
    const on = () => setDark(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, [q]);
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);
  return dark;
}

const TABS: { id: Tab; label: string; icon: string; iconActive: string }[] = [
  { id: 'workouts', label: 'Тренировки', icon: 'flame', iconActive: 'flame_fill' },
  { id: 'exercises', label: 'Упражнения', icon: 'list_bullet', iconActive: 'list_bullet' },
  { id: 'data', label: 'Данные', icon: 'tray_full', iconActive: 'tray_full_fill' },
];

export default function App() {
  const dark = useDarkMode();
  const [tab, setTab] = useState<Tab>('workouts');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({
    workouts: [{ name: 'workouts' }],
    exercises: [{ name: 'exercises' }],
    data: [{ name: 'data' }],
  });

  useEffect(() => {
    requestPersist();
  }, []);

  const stack = stacks[tab];
  const route = stack[stack.length - 1];

  const nav = {
    push: (r: Route) => setStacks((s) => ({ ...s, [tab]: [...s[tab], r] })),
    replace: (r: Route) => setStacks((s) => ({ ...s, [tab]: [...s[tab].slice(0, -1), r] })),
    back: () => setStacks((s) => ({ ...s, [tab]: s[tab].length > 1 ? s[tab].slice(0, -1) : s[tab] })),
    reset: () => setStacks((s) => ({ ...s, [tab]: s[tab].slice(0, 1) })),
    route,
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route]);

  const isRoot = stack.length === 1;

  return (
    <KApp theme="ios" dark={dark} safeAreas>
      <NavContext.Provider value={nav}>
        <div key={tab + stack.length + route.name} className="k-screen">
          {route.name === 'workouts' && <WorkoutsScreen />}
          {route.name === 'workout' && <WorkoutScreen id={route.id} />}
          {route.name === 'plan' && <PlanScreen id={route.id} />}
          {route.name === 'session' && <SessionScreen id={route.id} />}
          {route.name === 'summary' && <SummaryScreen id={route.id} />}
          {route.name === 'exercises' && <ExercisesScreen />}
          {route.name === 'exercise' && <ExerciseScreen id={route.id} />}
          {route.name === 'data' && <DataScreen />}
        </div>
        {isRoot && (
          <Tabbar labels icons className="left-0 bottom-0 fixed">
            {TABS.map((t) => (
              <TabbarLink
                key={t.id}
                active={tab === t.id}
                onClick={() => setTab(t.id)}
                icon={<Icon name={tab === t.id ? t.iconActive : t.icon} className="!text-[26px]" />}
                label={t.label}
              />
            ))}
          </Tabbar>
        )}
      </NavContext.Provider>
    </KApp>
  );
}
