// A site's building (town/sites/<name>/building.ts, sites.ts): fetched when the cell its `where` lies in is
// made, never before (nothing of it is in the first download), and drawn and made solid with that cell.
import type { Object3D } from 'three';
import { siteCell, type Site } from './sites.ts';
import { SITES } from './siteData.ts';

/** What a site's building.ts is handed: its site, the ground's height at its `where` (its pad's level when it
 *  stands on one) and the cell's ground. */
export type SiteContext = { site: Site; y: number; heightAt(x: number, z: number): number };
/** What it makes: drawn in the cell's group; `collider` (MeshBuilder.trimesh()) is solid while the cell is. */
export type SiteMade = { object: Object3D; collider?: { vertices: Float32Array; indices: Uint32Array }; dispose(): void };
export type SiteModule = { build(c: SiteContext): SiteMade };

const files = import.meta.glob<SiteModule>('../../../../../town/sites/*/building.ts');

/** The sites cell (tx, ty) draws, with their buildings' modules (a site without a building.ts is left out). */
export async function siteBuilds(tx: number, ty: number): Promise<{ name: string; site: Site; mod: SiteModule }[]> {
    const out: Promise<{ name: string; site: Site; mod: SiteModule } | null>[] = [];
    for (const [name, site] of SITES) {
        const c = siteCell(site), load = files[`../../../../../town/sites/${name}/building.ts`];
        if (c.tx !== tx || c.ty !== ty || !load) continue;
        out.push(load().then((mod) => ({ name, site, mod }), (e: unknown) => { console.error(`site ${name}:`, e); return null; }));
    }
    return (await Promise.all(out)).filter((x) => x !== null);
}
