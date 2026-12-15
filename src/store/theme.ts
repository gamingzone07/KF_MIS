/* Theme — four looks, applied as <html data-theme="…"> (tokens live in styles/common.css). */
import { useSyncExternalStore } from 'react';
import { storage } from '@/lib/util';

export type ThemeId = 'karunodaya' | 'karunodaya-dark' | 'light' | 'dark';
export const THEMES: { id: ThemeId; label: string; hint: string }[] = [
  { id: 'karunodaya', label: 'Karunodaya', hint: 'Marigold & cream — matches the website' },
  { id: 'karunodaya-dark', label: 'Karunodaya Dark', hint: 'Website marigold on charcoal' },
  { id: 'light', label: 'Light', hint: 'Clean teal on white' },
  { id: 'dark', label: 'Dark', hint: 'Teal accents on dark grey' },
];

const KEY = 'kf_theme';
/** Used until someone picks a theme (index.html applies the same default before first paint). */
export const DEFAULT_THEME: ThemeId = 'dark';
const listeners = new Set<() => void>();

export const theme = {
  get(): ThemeId {
    const t = storage.get(KEY);
    return THEMES.some((x) => x.id === t) ? (t as ThemeId) : DEFAULT_THEME;
  },
  set(t: ThemeId) {
    storage.set(KEY, t);
    this.apply();
    listeners.forEach((l) => l());
  },
  apply() { document.documentElement.setAttribute('data-theme', this.get()); },
  isDark() { const t = this.get(); return t === 'dark' || t === 'karunodaya-dark'; },
};
theme.apply();

const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Current theme id; components re-render when it changes. */
export function useTheme(): ThemeId {
  return useSyncExternalStore(subscribe, () => theme.get());
}
