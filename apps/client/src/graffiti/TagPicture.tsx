// A tag as a small picture of its own, for the lists: the wall's panel and the admin page (which has
// none of the game's modules). On the wall itself it is painted: stencils.ts `paintTag`.
import { TAG_COLOURS, TAG_TURNS, tagWords, type TagPart } from '@elmhood/protocol';
import { OUTLINES, placed } from './stencils.ts';

/** `colour`: one for all of it (a blocked player's). */
export function TagPicture(p: { parts: readonly TagPart[]; colour?: string; cls?: string }) {
    return (
        <svg class={p.cls} viewBox="0 0 100 100" role="img" aria-label={tagWords(p.parts)}>
            {p.parts.map((q) => { const at = placed(q); return <path fill-rule="evenodd" fill={p.colour ?? TAG_COLOURS[q.c]} d={OUTLINES[q.s]} transform={`translate(${at.x * 100} ${at.y * 100}) rotate(${TAG_TURNS[q.t]}) scale(${at.size})`} />; })}
        </svg>
    );
}
