// Every site between the towns (sites.ts): town/sites/<name>/site.ts, plain data, found by its path, so
// adding one touches no shared file. Apart from sites.ts because import.meta.glob is Vite's: the pipeline's
// tests import lightWork.ts, and with it sites.ts, under plain node.
import type { Site } from './sites.ts';

const files = import.meta.glob<Site>('../../../../../town/sites/*/site.ts', { eager: true, import: 'site' });
/** Every site, by name (its folder's). */
export const SITES: Map<string, Site> = new Map(Object.entries(files).map(([p, s]) => [/sites\/([^/]+)\/site\.ts$/.exec(p)![1]!, s]));
