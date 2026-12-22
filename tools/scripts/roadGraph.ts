// A checkout's road graphs as the game server and the page build them: each town's roads with its halves of the roads
// between the towns (town/links.gen.json). For the checks that ask whether a running server drives on the same ones.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildGraph, type Graph, type RoadsJson } from '../../packages/traffic/src/graph.ts';
import { withLinks, type LinkFile } from '../../packages/traffic/src/links.ts';

/** A file of the checkout as text, by its path in it. */
type Read = (path: string) => string;
const inside = (root: string): Read => (path) => readFileSync(join(root, path), 'utf8');
const file = (area: string) => (area ? `town/areas/${area}/roads.gen.json` : 'town/roads.gen.json');
const graph = (read: Read, area: string): Graph => buildGraph(withLinks(JSON.parse(read(file(area))) as RoadsJson, area, JSON.parse(read('town/links.gen.json')) as LinkFile));

/** The graph of Älmhult ('') or of a town (its key) in the checkout at `root`. */
export const roadGraph = (root: string, area = ''): Graph => graph(inside(root), area);

/** The graphs' hashes of Älmhult and the towns `areas`, from files that `read` gives (another commit's, say). */
export const roadHashesOf = (read: Read, areas: readonly string[]): Record<string, number> =>
  Object.fromEntries(['', ...areas.toSorted()].map((a) => [a, graph(read, a).hash]));

/** Every graph's hash, by its town's key ('' for Älmhult). */
export const roadHashes = (root: string): Record<string, number> =>
  roadHashesOf(inside(root), readdirSync(join(root, 'town/areas')).filter((a) => existsSync(join(root, file(a)))));
