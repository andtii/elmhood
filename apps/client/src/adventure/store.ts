// Liatorp Adventures on this page: whether the player is in it, what they have done (kept on this
// device, `elmhood:liatorp`), the person they talk to, and the notes on screen. What the others
// see: the level (EntityState.adv) and the armour (EntityState.costume), from net.ts.
import { signal } from 'sigx';
import { load, loadJson, save as keep } from '../storage.ts';
import { levelOf, readSave, type Save } from './progress.ts';
import { armoursAt, worn } from './shop.ts';
import { levelSound } from './sound.ts';
import type { NpcId } from './places.ts';
import { me } from '../state.ts';
import { inLiatorp } from './zone.ts';

const KEY = 'elmhood:liatorp';

export const adv = signal({
    /** in the adventure now */
    on: false,
    save: readSave(loadJson(KEY)),
    /** said "Inte nu" this time in Liatorp */
    declined: false,
    /** the person near enough to talk to, and the one talked to (the panel) */
    near: '' as NpcId | '',
    talk: '' as NpcId | '',
    /** a note at the top (banner): a new level, a quest done; until when (performance.now()) */
    note: '',
    noteUntil: 0,
    /** a short line at the bottom: "Gurka 3/8" */
    line: '',
    lineUntil: 0,
    /** a quest's cells or spots changed: the world redraws what is left */
    version: 0,
    /** what someone said when asked for help with a snag (twists.ts), shown in their panel */
    said: { npc: '' as NpcId | '', text: '' },
    /** the quest whose timing game (a snag's step) the player stands at, or '' */
    timing: '',
    /** going in or out: the screen fades over ('in', 'hold') and back ('out') */
    fade: '' as '' | 'in' | 'hold' | 'out',
    fadeText: '',
    /** where the player stood when they went in, to go back to when they hop out */
    back: null as { x: number; z: number; yaw: number } | null,
    /** the player is in Liatorp (kept by AdventureHud's timer) */
    inside: false,
});

/** Has this player ever been in it (a returning player is greeted by level). */
export const beenBefore = () => load(KEY) != null;

/** Keeps a new save; tells of a new level (and an armour it gives). */
export function commit(next: Save) {
    const from = levelOf(adv.save.xp).level, to = levelOf(next.xp).level;
    adv.save = next;
    adv.version++;
    keep(KEY, JSON.stringify(next));
    if (to > from) {
        const got = armoursAt(to).map((a) => a.name);
        note(`Nivå ${to}!${got.length ? ` Du fick ${got.join(' och ')}.` : ''}`, 5000);
        levelSound();
    }
}

export function note(text: string, ms = 3500) { adv.note = text; adv.noteUntil = performance.now() + ms; }
export function line(text: string, ms = 2200) { adv.line = text; adv.lineUntil = performance.now() + ms; }

export function enter() {
    adv.on = true;
    adv.declined = false;
    const lvl = levelOf(adv.save.xp).level;
    note(lvl > 1 || adv.save.xp > 0 ? `Välkommen tillbaka till Liatorp Adventures! Nivå ${lvl}.` : 'Välkommen till Liatorp Adventures! Leta efter Greta med det gula utropstecknet.', 5000);
}

export function leave(why = 'Du lämnade Liatorp Adventures. Allt du gjort är sparat.') {
    if (!adv.on) return;
    adv.on = false;
    adv.near = ''; adv.talk = ''; adv.timing = '';
    note(why, 4000);
}

/** The level the others see: 0 when not in the adventure. */
export const myAdvLevel = () => (adv.on ? levelOf(adv.save.xp).level : 0);
/** The armour worn in the adventure, or ''. */
export const myAdvArmour = () => (adv.on ? worn(adv.save) : '');

/** The question whether to go in is up: in Liatorp, not in it, not said no to this time. */
export const offerUp = () => !adv.on && !adv.declined && inLiatorp(me.position.x, me.position.z, 20);
/** One of the adventure's prompts has the bottom of the screen (hud/promptFree.ts). */
export const advPromptShown = () => (adv.on ? (!!adv.near && !adv.talk) || !!adv.timing : offerUp());
