// Emotes: what the wheel (E) offers, and the one the player picked, until Player starts it.
// An emote is a gesture animation (kuller/animate.ts) sent to the others like any other `anim`.
import { signal } from 'sigx';
import { heroDayAt } from '../heroes/day.ts';
import { serverNow } from '../net/clock.ts';

export type EmoteId = 'wave' | 'dance' | 'fart' | 'beer' | 'iron';
type Emote = { id: EmoteId; label: string; icon: string; seconds: number };

export const EMOTES: Emote[] = [
    { id: 'wave', label: 'Vinka', icon: '👋', seconds: 1.6 },
    { id: 'dance', label: 'Dansa', icon: '💃', seconds: 6 },
    { id: 'fart', label: 'Fisa', icon: '💨', seconds: 2.2 },
    { id: 'beer', label: 'Dricka en öl', icon: '🍺', seconds: 5.5 },
];

/** Hjältedagen only (heroes/day.ts): a raised hand, a voice and a riff (heroes/ironSound.ts). */
export const HERO_EMOTE: Emote = { id: 'iron', label: 'Jag är järnmannen', icon: '🦾', seconds: 4.2 };
const ALL = [...EMOTES, HERO_EMOTE];

/** What the wheel shows now: the hero emote is added while the day lasts. */
export const wheelEmotes = (now = serverNow()): Emote[] => (heroDayAt(now) ? ALL : EMOTES);
export const emoteSeconds = (id: EmoteId) => ALL.find((e) => e.id === id)!.seconds;
export const isEmote = (anim: string): anim is EmoteId => ALL.some((e) => e.id === anim);

export const emotes = signal({ open: false, picked: null as EmoteId | null });

export function toggleWheel(open = !emotes.open) {
    emotes.open = open;
    if (open && document.pointerLockElement) document.exitPointerLock();
}

/** Pick an emote: the wheel closes and Player plays it on its next frame. */
export function pick(id: EmoteId) {
    emotes.picked = id;
    emotes.open = false;
}

/** Player takes the picked emote (once). */
export function takePicked(): EmoteId | null {
    const id = emotes.picked;
    if (id) emotes.picked = null;
    return id;
}
