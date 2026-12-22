// Light or dark: what the device goes by, unless this device's user chose one of them. The colours are
// admin.css's, by <html data-theme>.
import { signal } from 'sigx';
import { load, save } from '../storage.ts';
import type { IconName } from './icons.tsx';

export type Theme = 'system' | 'light' | 'dark';
export const THEMES: [Theme, string, IconName][] = [['system', 'System', 'screen'], ['light', 'Ljust', 'sun'], ['dark', 'Mörkt', 'moon']];
const KEY = 'elmhood:admin-theme';
const dark = matchMedia('(prefers-color-scheme: dark)');

const kept = load(KEY);
export const theme = signal({ pick: (kept === 'light' || kept === 'dark' ? kept : 'system') as Theme });

function show() {
    const now = theme.pick === 'system' ? (dark.matches ? 'dark' : 'light') : theme.pick;
    document.documentElement.dataset.theme = now;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', now === 'dark' ? '#1D253B' : '#FFFFFF');
}
dark.addEventListener('change', show);
show();

export function pickTheme(t: Theme) {
    theme.pick = t;
    save(KEY, t === 'system' ? null : t);
    show();
}
/** the next of the three, for where there is room for one button only */
export const nextTheme = () => pickTheme(THEMES[(THEMES.findIndex(([t]) => t === theme.pick) + 1) % THEMES.length]![0]);
