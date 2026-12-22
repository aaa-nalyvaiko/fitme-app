import { createContext, useContext } from 'react';

export type Tab = 'workouts' | 'stats' | 'data';

export type Route =
  | { name: 'workouts' }
  | { name: 'workout'; id: string }
  | { name: 'plan'; id: string }
  | { name: 'session'; id: string }
  | { name: 'summary'; id: string }
  | { name: 'exercises' }
  | { name: 'templates' }
  | { name: 'template'; id: string }
  | { name: 'stats' }
  | { name: 'exercise'; id: string }
  | { name: 'data' };

export interface Nav {
  push: (r: Route) => void;
  replace: (r: Route) => void;
  back: () => void;
  reset: () => void;
  route: Route;
}

export const NavContext = createContext<Nav>(null as unknown as Nav);
export const useNav = () => useContext(NavContext);
