import { useEffect, useState } from 'react';
import { App as KApp } from 'konsta/react';
import { TabBar } from './ui/ios';
import { NavContext, type Route, type Tab } from './nav';
import WorkoutsScreen from './screens/WorkoutsScreen';
import WorkoutScreen from './screens/WorkoutScreen';
import PlanScreen from './screens/PlanScreen';
import SessionScreen from './screens/SessionScreen';
import SummaryScreen from './screens/SummaryScreen';
import ExercisesScreen from './screens/ExercisesScreen';
import ExerciseScreen from './screens/ExerciseScreen';
import DataScreen from './screens/DataScreen';
import StatsScreen from './screens/StatsScreen';
import TemplateScreen from './screens/TemplateScreen';
import TemplatesScreen from './screens/TemplatesScreen';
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
  { id: 'stats', label: 'Статистика', icon: 'chart_bar', iconActive: 'chart_bar_fill' },
  { id: 'data', label: 'Данные', icon: 'tray_full', iconActive: 'tray_full_fill' },
];

export default function App() {
  const dark = useDarkMode();
  const [tab, setTab] = useState<Tab>('workouts');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({
    workouts: [{ name: 'workouts' }],
    stats: [{ name: 'stats' }],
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
          {route.name === 'templates' && <TemplatesScreen />}
          {route.name === 'template' && <TemplateScreen id={route.id} />}
          {route.name === 'exercise' && <ExerciseScreen id={route.id} />}
          {route.name === 'stats' && <StatsScreen />}
          {route.name === 'data' && <DataScreen />}
        </div>
        {isRoot && <TabBar tabs={TABS} active={tab} onChange={setTab} />}
      </NavContext.Provider>
    </KApp>
  );
}
