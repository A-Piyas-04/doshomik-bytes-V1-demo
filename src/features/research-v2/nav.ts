import { router } from 'expo-router';

/** V2's pushed screens. They live in the Research tab's stack (`app/(tabs)/(research)/rx/`). */
export const rxGo = {
  paper: (key: string) => router.push({ pathname: '/rx/paper/[key]', params: { key } }),
  trail: (id: string) => router.push({ pathname: '/rx/trail/[id]', params: { id } }),
  collection: (id: string) => router.push({ pathname: '/rx/collection/[id]', params: { id } }),
};
