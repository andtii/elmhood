// The HUD's one panel slot (zone D in the design): the train board, the bus board, the games, the
// chat, the radio, the music player, the account, the menu and the help all open in the same place, under the toolbar on a desktop and as a sheet on a
// touch screen, and opening one closes the one that was open.
import { signal } from 'sigx';
import { typingIn } from './typing.ts';

export type PanelId = '' | 'trains' | 'buses' | 'lekar' | 'chat' | 'radio' | 'music' | 'menu' | 'help' | 'account' | 'friends' | 'report' | 'board' | 'aventyr' | 'graffiti';

export const panels = signal({ open: '' as PanelId });

export const isOpen = (p: PanelId) => panels.open === p;
export function openPanel(p: PanelId) { panels.open = p; if (p) document.exitPointerLock?.(); }
export function togglePanel(p: PanelId) { openPanel(panels.open === p ? '' : p); }
export function closePanel(p?: PanelId) { if (!p || panels.open === p) panels.open = ''; }

/** A key press for the game, not typing in a field. */
export function gameKey(e: KeyboardEvent) {
    return !e.repeat && !typingIn(e.target);
}
