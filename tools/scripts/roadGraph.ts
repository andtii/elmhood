// A checkout's road graphs as the game server and the page build them: each town's roads with its halves of the roads
// between the towns (town/links.gen.json). For the checks that ask whether a running server drives on the same ones.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildGraph, type Graph, type RoadsJson } from '../../packages/traffic/src/graph.ts';
import { withLinks, type LinkFile } from '../../packages/traffic/src/links.ts';

const json = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T;
const file = (root: string, area: string) => join(root, area ? `town/areas/${area}/roads.gen.json` : 'town/roads.gen.json');

/** The graph of Älmhult ('') or of a town (its key) in the checkout at `root`. */
export const roadGraph = (root: string, area = ''): Graph => buildGraph(withLinks(json<RoadsJson>(file(root, area)), area, json<LinkFile>(join(root, 'town/links.gen.json'))));

/** Every graph's hash, by its town's key ('' for Älmhult). */
export const roadHashes = (root: string): Record<string, number> =>
  Object.fromEntries(['', ...readdirSync(join(root, 'town/areas')).filter((a) => existsSync(file(root, a))).sort()].map((a) => [a, roadGraph(root, a).hash]));
