// A made-up town for tests, and a fixed traffic run over it. Both the node tests and the Velt
// server tests run `gridSummary` and compare it with the same numbers, which shows the server's
// compiled simulation behaves exactly like the TypeScript one.
import { buildGraph, type RoadsJson, type RoadsNode, type RoadsEdge } from './graph.ts';
import { Traffic, type Gate, type Spot, type Thing } from './sim.ts';
import { withLinks, linkNode, idFirst, idLast, beforeStep, afterStep, type Join, type LinkFile } from './links.ts';

function nid(i: number, j: number): string { return `n${i}_${j}`; }

function inside(n: number, a: number, b: number): boolean { return a >= 0 && a < n && b >= 0 && b < n; }

/** A grid town: n × n junctions `step` metres apart, two-way 50 km/h streets, with dead-end arms. */
export function gridRoads(n: number, step: number, x0: number, z0: number): RoadsJson {
  const nodes: RoadsNode[] = [];
  const edges: RoadsEdge[] = [];
  for (let i = -1; i <= n; i++) {
    for (let j = -1; j <= n; j++) {
      const corner = (i < 0 || i >= n) && (j < 0 || j >= n);
      if (!corner) nodes.push({ id: nid(i, j), x: x0 + i * step, z: z0 - j * step });
    }
  }
  for (let i = -1; i <= n; i++) {
    for (let j = -1; j <= n; j++) {
      if (i + 1 <= n && (inside(n, i, j) || inside(n, i + 1, j)) && j >= 0 && j < n) {
        edges.push({ id: `${nid(i, j)}-${nid(i + 1, j)}`, from: nid(i, j), to: nid(i + 1, j), kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[x0 + i * step, z0 - j * step], [x0 + (i + 1) * step, z0 - j * step]] });
      }
      if (j + 1 <= n && (inside(n, i, j) || inside(n, i, j + 1)) && i >= 0 && i < n) {
        edges.push({ id: `${nid(i, j)}-${nid(i, j + 1)}`, from: nid(i, j), to: nid(i, j + 1), kind: 'residential', drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[x0 + i * step, z0 - j * step], [x0 + i * step, z0 - (j + 1) * step]] });
      }
    }
  }
  return { nodes, edges };
}

/** 90 s of traffic on an 8 × 8 grid with three driveways, at 09:00 on a Friday, around two players: [graph hash, cars, segments issued, sum of path indices, sum of positions in mm]. */
export function gridSummary(): number[] {
  const roads = gridRoads(8, 110, -400, 400);
  // three driveways: cars come out of them and some trips end there
  const ways: number[][] = [[2, 3], [5, 1], [4, 6]];
  for (const w of ways) {
    const x = -400 + w[0] * 110, z = 400 - w[1] * 110;
    roads.nodes.push({ id: `g${w[0]}_${w[1]}`, x: x + 12, z: z + 12 });
    roads.edges.push({ id: `drive${w[0]}_${w[1]}`, from: nid(w[0], w[1]), to: `g${w[0]}_${w[1]}`, kind: "service", drivable: true, lanes: 1, oneway: false, maxspeed: 20, width: 4, pts: [[x, z], [x + 12, z + 12]] });
  }
  const g = buildGraph(roads);
  const tr = new Traffic(g, 99);
  const players: Spot[] = [{ id: 1, x: 0, z: 0, vx: 0, vz: 0 }, { id: 2, x: 150, z: -60, vx: 1.2, vz: 0 }];
  // player 2 stands in a street (x = 150), and a ball lies in another: cars stop for both
  const props: Thing[] = [{ x: -68.4, z: 100, r: 0.4 }];
  let now = 1800000000000;
  for (let i = 0; i < 90 * 15; i++) {
    now += 1000 / 15;
    tr.step(now, players, props);
    tr.batches(players);
  }
  let lanes = 0, mm = 0;
  for (const c of tr.cars.values()) {
    lanes += c.cur.lane;
    mm += Math.round(c.cur.s * 1000);
  }
  return [g.hash, tr.cars.size, tr.issued, lanes, mm];
}

/** Two graphs on one straight road, joined at a hand-over at x = 0 (links.ts), rush hour for 120 s with a player on
 *  either side of it: [cars handed A -> B, B -> A, refused, cars in A, in B, sum of positions in mm]. The node tests
 *  and the Velt server tests compare the same numbers. */
export function linkSummary(): number[] {
  const L = 900;
  const file: LinkFile = {
    links: [{ a: "", b: "b", node: "link", x: 0, z: 0, length: 2 * L }],
    graphs: [
      { key: "", nodes: [{ id: "link", x: 0, z: 0, control: "link" }], edges: [{ id: "la", from: "A1", to: "link", kind: "tertiary", drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[-L / 2, 0], [0, 0]] }], cut: [] },
      { key: "b", nodes: [{ id: "link", x: 0, z: 0, control: "link" }], edges: [{ id: "lb", from: "link", to: "B1", kind: "tertiary", drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[0, 0], [L / 2, 0]] }], cut: [] },
    ],
  };
  const ra: RoadsJson = { nodes: [{ id: "A0", x: -L, z: 0 }, { id: "A1", x: -L / 2, z: 0 }], edges: [{ id: "ea", from: "A0", to: "A1", kind: "tertiary", drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[-L, 0], [-L / 2, 0]] }] };
  const rb: RoadsJson = { nodes: [{ id: "B0", x: L, z: 0 }, { id: "B1", x: L / 2, z: 0 }], edges: [{ id: "eb", from: "B0", to: "B1", kind: "tertiary", drivable: true, lanes: 2, oneway: false, maxspeed: 80, width: 6.5, pts: [[L, 0], [L / 2, 0]] }] };
  const ga = buildGraph(withLinks(ra, "", file)), gb = buildGraph(withLinks(rb, "b", file));
  const a = new Traffic(ga, 7), b = new Traffic(gb, 8);
  a.ids(idFirst(0), idLast(0));
  b.ids(idFirst(1), idLast(1));
  a.fixedBusy = 1;
  b.fixedBusy = 1;
  const joins: Join[] = [{ a, b, na: linkNode(ga, 0, 0), nb: linkNode(gb, 0, 0) }];
  const players: Spot[] = [{ id: 1, x: -600, z: 40, vx: 0, vz: 0 }, { id: 2, x: 600, z: 40, vx: 0, vz: 0 }];
  let now = 1800000000000;
  for (let i = 0; i < 120 * 15; i++) {
    now += 1000 / 15;
    beforeStep(joins);
    a.step(now, players);
    b.step(now, players);
    afterStep(joins, now);
    a.batches(players);
    b.batches(players);
  }
  let mm = 0;
  for (const c of a.cars.values()) mm += Math.round(c.cur.s * 1000);
  for (const c of b.cars.values()) mm += Math.round(c.cur.s * 1000);
  return [b.adopted, a.adopted, a.refused + b.refused, a.cars.size, b.cars.size, mm];
}

/** A street 900 m long over a level crossing at x = 0 that closes for 60 s of every 150, rush hour for 8 minutes: [cars
 *  that went over, cars on the graph, segments issued, ticks a car was on the track from 25 s into a closing, longest
 *  queue, sum of positions in mm]. The node tests and the Velt server tests compare the same numbers. */
export function crossingRun(): number[] {
  const L = 450;
  const roads: RoadsJson = {
    nodes: [{ id: "a", x: -L, z: 0 }, { id: "m", x: -150, z: 0 }, { id: "n", x: 150, z: 0 }, { id: "b", x: L, z: 0 }],
    edges: [
      { id: "e1", from: "a", to: "m", kind: "tertiary", drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[-L, 0], [-150, 0]] },
      { id: "e2", from: "m", to: "n", kind: "tertiary", drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[-150, 0], [150, 0]] },
      { id: "e3", from: "n", to: "b", kind: "tertiary", drivable: true, lanes: 2, oneway: false, maxspeed: 50, width: 6.5, pts: [[150, 0], [L, 0]] },
    ],
  };
  const tr = new Traffic(buildGraph(roads), 21);
  tr.fixedBusy = 1;
  const gate: Gate = { id: "x", x: 0, z: 0, line: 8, shut: false };
  tr.setGates([gate]);
  const players: Spot[] = [{ id: 1, x: 0, z: 60, vx: 0, vz: 0 }];
  let now = 1800000000000, over = 0, under = 0, longest = 0;
  const side: Map<number, boolean> = new Map<number, boolean>();
  for (let i = 0; i < 480 * 15; i++) {
    now += 1000 / 15;
    const at = (i / 15) % 150;
    gate.shut = at >= 90;
    tr.step(now, players);
    tr.batches(players);
    let queue = 0;
    for (const c of tr.cars.values()) {
      const east = c.x > 0, was = side.get(c.id);
      if (was !== undefined && was != east) over++;
      side.set(c.id, east);
      if (at >= 115 && Math.abs(c.x) < 6 + c.len / 2) under++;
      if (c.v < 0.1 && c.trainAt >= now - 1000) queue++;
    }
    if (queue > longest) longest = queue;
  }
  let mm = 0;
  for (const c of tr.cars.values()) mm += Math.round(c.cur.s * 1000);
  return [over, tr.cars.size, tr.issued, under, longest, mm];
}
