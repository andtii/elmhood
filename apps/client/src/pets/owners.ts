// Whose animal is along, and what the owner does as the animal sees it.
import { atWheel, decodeLook, type GameInfo } from '@elmhood/protocol';
import { isEmote } from '../emotes/state.ts';
import { isHide } from '../games/state.ts';
import { RIDE_ANIM } from '../trains/ride.ts';
import { petTint, type Pet } from './models.ts';
import type { Color } from 'three';

/** The animal in a look code and its colour, or null. */
export function petOf(code: string): { kind: Pet; tint: Color } | null {
    if (!code.startsWith('k3')) return null;   // (only a code with an animal is a k3)
    const l = decodeLook(code);
    return l?.pet && l.pet !== 'none' ? { kind: l.pet, tint: petTint(l.pet, l.hair) } : null;
}

/** What an owner on wheels, in the air or in a vehicle does (`anim`); a bicycle it runs along with. */
export function waits(anim: string, speed: number): boolean {
    return anim === RIDE_ANIM || atWheel(anim) || anim === 'fly' || anim === 'chute' || anim === 'wings' || anim === 'fall' || anim === 'sled'
        || anim.startsWith('sb') || anim.startsWith('tramp') || (anim === 'sit' && speed > 0.5);
}

export const emoteOf = (anim: string) => (isEmote(anim) ? anim : '');

/** Who plays now: their animals wait; in kurragömma they aren't there at all, as they would give their owners away. */
export function playersIn(games: readonly GameInfo[], playing: Set<number>, hiding: Set<number>) {
    playing.clear(); hiding.clear();
    for (const g of games) {
        if (isHide(g)) { if (g.phase === 'counting' || g.phase === 'seeking') for (const p of g.players) hiding.add(p); }
        else if (g.phase === 'playing') for (const p of g.players) playing.add(p);
    }
}
