// A player's figure, small, for the HUD: the Kuller figure's colours (skin, hair or hat, top and
// trousers) as a little drawing, cheap enough for a lobby's four seats without a 3D view.
import { decodeLook, lookFromSeed, type CharacterLook } from '@elmhood/protocol';
import { savedLook } from '../kuller/look.ts';
import { peers } from '../net/net.ts';
import { play } from './state.ts';

/** The look of player `id` (my own from this device), or the one their name always gave. */
export function lookOf(id: number, name: string): CharacterLook {
    if (id === play.myId) return savedLook() ?? lookFromSeed(name);
    return decodeLook(peers.get(id)?.look) ?? lookFromSeed(name);
}

/** The figure, `size` px high. */
export function Figure(props: { look: CharacterLook; size?: number }) {
    const l = props.look, s = props.size ?? 56;
    const hat = l.hat !== 'none';
    return (
        <svg class="figure" width={s * 0.8} height={s} viewBox="0 0 40 50" aria-hidden="true">
            {/* trousers, top, scarf */}
            <rect x="12" y="38" width="16" height="11" rx="4" fill={l.trousers} />
            <path d="M8 44 Q8 26 20 26 Q32 26 32 44 Z" fill={l.jacket} />
            {hat && <rect x="13" y="25" width="14" height="4" rx="2" fill={l.knit} />}
            {/* head */}
            <circle cx="20" cy="16" r="11" fill={l.skin} />
            {hat
                ? <path d={l.hat === 'cap' ? 'M9 15 Q9 4 20 4 Q31 4 31 15 Z M27 13 L36 15 L27 15 Z' : l.hat === 'sunhat' ? 'M11 12 Q11 4 20 4 Q29 4 29 12 Z M5 13 Q20 9 35 13 L35 14.5 Q20 11 5 14.5 Z' : 'M9 15 Q9 3 20 3 Q31 3 31 15 Z'} fill={l.knit} />
                : <path d={l.style === 'buzz' ? 'M10 13 Q11 5 20 5 Q29 5 30 13 Q20 9 10 13 Z' : l.style === 'bob' ? 'M8 22 Q7 4 20 4 Q33 4 32 22 L29 22 Q29 11 20 11 Q11 11 11 22 Z' : l.style === 'bun' ? 'M9 14 Q10 5 20 5 Q30 5 31 14 Q20 9 9 14 Z M16 2 A4 4 0 1 0 24 2 A4 4 0 1 0 16 2 Z' : l.style === 'curls' ? 'M8 15 Q6 4 14 5 Q17 1 22 4 Q28 1 31 7 Q35 11 32 16 Q20 8 8 15 Z' : 'M9 14 Q10 4 20 4 Q30 4 31 14 Q24 8 9 14 Z'} fill={l.hair} />}
            {/* eyes */}
            <circle cx="16" cy="17" r="1.4" fill="#2a2320" />
            <circle cx="24" cy="17" r="1.4" fill="#2a2320" />
        </svg>
    );
}
