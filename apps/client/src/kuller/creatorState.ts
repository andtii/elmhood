// Whether the figure creator is showing. It opens by itself the first time you play (no saved
// look yet), and again with the K key.
import { signal } from 'sigx';
import { draftLook, savedLook } from './look.ts';
import { gameKey } from '../hud/panels.ts';
import { stopGuest } from '../account/members.ts';

/** No figure saved yet, or one begun when the page started over (joining may have saved the profile's meanwhile: net/lookSync.ts). */
const first = savedLook() == null || draftLook() != null;

export const creator = signal({
    /** The creator comes before the game starts. */
    first,
    open: first,
    /** Bumped whenever the saved look changes, so figures can rebuild. */
    version: 0,
});

/** Opens the wardrobe; a guest where it is for members is shown the account panel instead. */
export function openCreator() { if (!stopGuest('look')) creator.open = true; }
export function closeCreator() {
    creator.open = false;
    creator.first = false;
    creator.version++;
}

/** K opens the creator (not while typing in a text field). */
export function listenForCreatorKey(): () => void {
    const onKey = (e: KeyboardEvent) => {
        if (e.code !== 'KeyK' || creator.open || !gameKey(e)) return;
        openCreator();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
}
