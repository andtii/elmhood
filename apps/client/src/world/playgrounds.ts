// The playgrounds' swings, slides and spring animals in the tile where each stands (town/play.gen.json, made by
// tools/pipeline/src/build-play.ts): drawn in the buildings' mesh and solid, their benches among the tile's own (tileBenches.ts); what
// of them moves is drawn by swings/. Pure.
import { playThing, type MeshBuilder, type PlayKind } from '@elmhood/town-kit';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import type { Clearing } from './nature/clearings.ts';
import type { TileBench } from './props/tileBenches.ts';
import file from '../../../../town/play.gen.json' with { type: 'json' };

type Placed = [kind: PlayKind | 'bench', x: number, z: number, angle: number];
type PlayGround = { id: string; things: Placed[] };
const grounds = (file as unknown as { grounds: PlayGround[] }).grounds;
export const allPlay = grounds.flatMap((g) => g.things), byTile = new Map<string, Placed[]>();
for (const p of allPlay) {
    const { tx, ty } = tileOfWorld(p[1], p[2]), id = tileId(tx, ty), l = byTile.get(id);
    if (l) l.push(p); else byTile.set(id, [p]);
}

/** None of the wood's scattered trees stands over them. */
export const PLAY_CLEARINGS: Clearing[] = allPlay.map(([, x, z]) => ({ pts: [[x, z]], r: 4.5 }));

/** The playgrounds in a tile (by where their first thing stands), each with what of it stands there. */
export const groundsOf = (id: string): PlayGround[] => grounds.flatMap((g) => { const here = g.things.filter((p) => { const { tx, ty } = tileOfWorld(p[1], p[2]); return tileId(tx, ty) === id; }); return here.length && here[0] === g.things[0] ? [{ id: g.id, things: here }] : []; });

export const playOf = (id: string): readonly Placed[] => byTile.get(id) ?? [];

export const playBenches = (id: string): TileBench[] => playOf(id).flatMap(([k, x, z, a], i) => (k === 'bench' ? [{ id: `play${i}`, p: [x, z] as [number, number], a }] : []));

/** Draws a tile's, and what is solid of it. */
export function drawPlay(id: string, m: MeshBuilder, solid: MeshBuilder, y: (x: number, z: number) => number) {
    const b = { m, solid, y, month: 6 };
    for (const [k, x, z, a] of playOf(id)) if (k !== 'bench') playThing(b, k, x, z, a, false);
}
