// The trains' models, each made once, in a worker of their own that ends when it has nothing more to
// do. Where there is no worker, or it fails, they are made on the spot.
import { BufferAttribute, BufferGeometry } from 'three';
import type { CarModel } from './cars/car.ts';
import type { ModelWork, Part } from './makeModel.ts';
import type { Room } from './inside/rooms.ts';
import type { CarType } from './models.ts';
import { watched } from '../version/watch.ts';

type Model = { geo: BufferGeometry; car: CarModel | null };
let worker: Worker | null = null, broken = typeof Worker === 'undefined';
const done = new Map<Part, Model>(), waiting = new Set<Part>();

export function modelOf(w: ModelWork): Model {
    const geo = new BufferGeometry();
    for (const [k, a] of Object.entries(w.attributes)) geo.setAttribute(k, new BufferAttribute(a.array, a.size, a.normalized));
    geo.setIndex(new BufferAttribute(w.index, 1));
    geo.userData.near = w.near; geo.userData.far = w.far;
    return { geo, car: w.car ? { ...w.car, geo } : null };
}

function over(part: Part) {
    waiting.delete(part);
    if (!waiting.size) { worker?.terminate(); worker = null; }
}
function take(part: Part, w: ModelWork) {
    done.set(part, modelOf(w));
    over(part);
}
const here = (part: Part) => void watched(() => import('./makeModel.ts'))().then((m) => take(part, m.makeModel(part))).catch((e: unknown) => { console.warn(`no model of a train: ${String(e)}`); over(part); });

function open(): Worker | null {
    if (worker || broken) return worker;
    try {
        worker = new Worker(new URL('./model.worker.ts', import.meta.url), { type: 'module', name: 'trains' });
    } catch { broken = true; return null; }
    worker.onmessage = ({ data: { part, work, error } }: MessageEvent<{ part: Part; work?: ModelWork; error?: string }>) => {
        if (work) take(part, work); else { console.warn(`train worker: ${error}`); here(part); }
    };
    worker.onerror = (e) => {   // it didn't start
        console.warn(`no train worker: ${e.message}`);
        broken = true; worker = null;
        for (const part of waiting) here(part);
    };
    return worker;
}

function ask(part: Part): Model | null {
    const m = done.get(part);
    if (m || waiting.has(part)) return m ?? null;
    waiting.add(part);
    const w = open();
    if (w) w.postMessage(part); else here(part);
    return null;
}

/** That inside's model; null until it is made (asked for the first time, it is begun). */
export const roomModel = (room: Room): BufferGeometry | null => ask(`room:${room}`)?.geo ?? null;
/** That car's model, likewise. */
export const carModel = (type: CarType): CarModel | null => ask(`car:${type}`)?.car ?? null;
