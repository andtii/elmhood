// Whether the figure creator is showing. It opens by itself the first time you play (no saved
// look yet), and again with the K key.
import { signal } from 'sigx';
import { savedLook } from './look.ts';

export const creator = signal({
    /** No figure saved yet: the creator comes before the game starts. */
    first: savedLook() == null,
    open: savedLook() == null,
    /** Bumped whenever the saved look changes, so figures can rebuild. */
    version: 0,
});

export function openCreator() { creator.open = true; }
export function closeCreator() {
    creator.open = false;
    creator.first = false;
    creator.version++;
}

/** K opens the creator (not while typing in a text field). */
export function listenForCreatorKey(): () => void {
    const onKey = (e: KeyboardEvent) => {
        if (e.code !== 'KeyK' || e.repeat || creator.open) return;
        const el = e.target as HTMLElement | null;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
        openCreator();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
}
