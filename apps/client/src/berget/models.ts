// The mountain's models (models/*.glb, made with Sculta from models/src), fetched when one goes in.
import type { Group } from 'three';
import type { Landmark } from '../world/landmark.ts';
import { loadModel } from '../portalgame/models.ts';

const URLS = {
    rider: new URL('./models/rider.glb', import.meta.url).href, gear: new URL('./models/gear.glb', import.meta.url).href,
    trees: new URL('./models/trees.glb', import.meta.url).href, rocks: new URL('./models/rocks.glb', import.meta.url).href, things: new URL('./models/things.glb', import.meta.url).href,
    beasts: new URL('./models/beasts.glb', import.meta.url).href, alp: new URL('./models/alp.glb', import.meta.url).href,
};
export type Models = Record<keyof typeof URLS, Group> & { /** Vattentornet, as it stands in the town's own tile */ tower: Landmark };

export async function loadModels(say: (part: number) => void): Promise<Models> {
    const names = Object.keys(URLS) as (keyof typeof URLS)[]; let n = 0;
    const tower = import('../../../../town/tiles/+2_-1/landmark.ts');
    const all = await Promise.all(names.map(async (k) => { const g = await loadModel(URLS[k]); say(++n / names.length); return [k, g] as const; }));
    const got = Object.fromEntries(all) as Record<keyof typeof URLS, Group>;
    return { ...got, tower: (await tower).landmark } as Models;
}
