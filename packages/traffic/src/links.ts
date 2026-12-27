// Roads between two towns' road graphs (town/links.gen.json, tools/pipeline/src/build-links.ts): each graph gets its
// half of the road, ending at a hand-over node (control 'link'). A car reaching it is taken off its graph and put on
// the other's in the same tick, at the same place and speed, with its id (each town's cars have a range of their own,
// so the look the id decides is kept); a car coming to it sees what is just past it on the other graph as the car in
// front. Shared by the server (world.velt) and the client (which adds the same edges, so both build the same graphs).
// Pure.
import type { Graph, RoadsEdge, RoadsJson, RoadsNode } from './graph.ts';
import type { Traffic } from './sim.ts';
import { TOWN_FIRST } from './townCars.ts';

/** A link: the two graphs ('' Älmhult's, else a town's key) and the hand-over node, where it is and how long the road is. */
export type LinkEnd = { a: string; b: string; node: string; x: number; z: number; length: number };
/** What a graph gets of the links: its halves' nodes and edges, and the ids of its own edges that a link cuts off
 *  (where two graphs share a road, each keeps its town's side of the hand-over). */
export type LinkGraph = { key: string; nodes: RoadsNode[]; edges: RoadsEdge[]; cut: string[] };
export type LinkFile = { links: LinkEnd[]; graphs: LinkGraph[] };

/** The graph `key` with its halves of the links added (the file's order, so both sides build the same graph). */
export function withLinks(roads: RoadsJson, key: string, file: LinkFile | null): RoadsJson {
  if (file === null) return roads;
  for (const g of file.graphs) {
    if (g.key != key) continue;
    const nodes: RoadsNode[] = [], edges: RoadsEdge[] = [];
    for (const n of roads.nodes) nodes.push(n);
    for (const n of g.nodes) nodes.push(n);
    for (const e of roads.edges) {
      let off = false;
      for (const c of g.cut) if (c == e.id) { off = true; break; }
      if (!off) edges.push(e);
    }
    for (const e of g.edges) edges.push(e);
    return { nodes, edges };
  }
  return roads;
}

/** The link node of graph `g` at (x, z) (within a metre), or -1. */
export function linkNode(g: Graph, x: number, z: number): number {
  for (let i = 0; i < g.nodeX.length; i++) {
    if (!g.nodeLink[i]) continue;
    const dx = g.nodeX[i] - x, dz = g.nodeZ[i] - z;
    if (dx * dx + dz * dz < 1) return i;
  }
  return -1;
}

/** Each graph's car ids: Älmhult's (index 0, but for its own cars': townCars.ts) and each town's in the order loaded, ID_SPAN apiece. */
export const ID_SPAN = 2097152;
export function idFirst(index: number): number { return index == 0 ? 1 : index * ID_SPAN; }
export function idLast(index: number): number { return index == 0 ? TOWN_FIRST - 1 : (index + 1) * ID_SPAN - 1; }

/** Two graphs' traffic joined at a link: `na` its node in `a`, `nb` in `b`. */
export type Join = { a: Traffic; b: Traffic; na: number; nb: number };

/** Before the graphs step: each sees, at its link node, what lies just past it on the other graph. */
export function beforeStep(joins: Join[]) {
  for (const j of joins) {
    // only a graph with cars on it asks
    if (j.a.cars.size > 0) j.a.beyond.set(j.na, j.b.front(j.nb));
    if (j.b.cars.size > 0) j.b.beyond.set(j.nb, j.a.front(j.na));
  }
}

/** After the graphs stepped to `t`: the cars each handed over at a link go on in the other graph. */
export function afterStep(joins: Join[], t: number) {
  for (const j of joins) {
    for (const h of j.a.handed) if (h.node == j.na) j.b.adopt(j.nb, h, t);
    for (const h of j.b.handed) if (h.node == j.nb) j.a.adopt(j.na, h, t);
  }
}
