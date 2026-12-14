// Lantmäteriet's buildings (Byggnad Nedladdning, vektor) into data/raw/lm/byggnad (git-ignored), a GeoPackage for
// each kommun the region's towns lie in: a few MB each, made anew every week.
//   pnpm run fetch lm-houses [--fresh]
// The login is the ground's (fetch-lm.ts). Their files hold more than we may publish: they stay in data/raw on the
// machine that works on them, and only build-lm-houses.ts reads them.
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAW } from './paths.ts';
import { basicAuth } from './lm.ts';
import { unzip } from '../../scripts/busgtfs.ts';
import { login } from './fetch-lm.ts';

/** The kommuner asked for: Älmhult's. */
export const KOMMUNER = ['0765'];
export const HOUSES_DIR = join(RAW, 'lm/byggnad');
export const housesFile = (k: string) => join(HOUSES_DIR, `byggnad_kn${k}.gpkg`);
const ITEMS = 'https://api.lantmateriet.se/stac-vektor/v1/collections/byggnader/items';
const UA = 'elmhood-pipeline/0.1';

export async function fetchLmHouses(args: string[]) {
    mkdirSync(HOUSES_DIR, { recursive: true });
    for (const k of KOMMUNER) {
        if (existsSync(housesFile(k)) && !args.includes('--fresh')) { console.log(`lm-houses: ${k} is there`); continue; }
        const item = await fetch(`${ITEMS}/${k}`, { headers: { 'User-Agent': UA } });
        if (!item.ok) throw new Error(`lm-houses: their list answers ${item.status} for ${k}`);
        const j = (await item.json()) as { properties: { updated: string }; assets: { data: { href: string } } };
        const url = new URL(j.assets.data.href);
        if (url.protocol !== 'https:' || url.host !== 'dl1.lantmateriet.se') throw new Error(`lm-houses: a file somewhere else (${url.host}): the login goes nowhere but dl1.lantmateriet.se`);
        const res = await fetch(url, { headers: { 'User-Agent': UA, Authorization: basicAuth(login('Byggnad Nedladdning, vektor')) }, redirect: 'error' });
        if (res.status === 401 || res.status === 403) throw new Error(`lm-houses: the login isn't good for it (${res.status}): has the account ordered Byggnad Nedladdning, vektor?`);
        if (!res.ok) throw new Error(`lm-houses: ${k} answers ${res.status}`);
        const gpkg = [...unzip(Buffer.from(await res.arrayBuffer()), (n) => n.endsWith('.gpkg')).values()][0];
        if (!gpkg) throw new Error(`lm-houses: no GeoPackage in ${k}`);
        writeFileSync(`${housesFile(k)}.part`, gpkg); renameSync(`${housesFile(k)}.part`, housesFile(k));
        console.log(`lm-houses: ${k}, ${(gpkg.length / 1e6).toFixed(1)} MB, of ${j.properties.updated.slice(0, 10)}`);
    }
}
