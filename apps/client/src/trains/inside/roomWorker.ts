// The insides' models, each made once, in a worker of their own that ends when it has nothing more
// to do. Where there is no worker, or it fails, they are made on the spot.
import { BufferAttribute, BufferGeometry } from 'three';
import type { RoomWork } from './makeRoom.ts';
import type { Room } from './rooms.ts';

let worker: Worker | null = null, broken = typeof Worker === 'undefined';
const done = new Map<Room, BufferGeometry>(), waiting = new Set<Room>();

export function geometryOf(w: RoomWork): BufferGeometry {
    const g = new BufferGeometry();
    for (const [k, a] of Object.entries(w.attributes)) g.setAttribute(k, new BufferAttribute(a.array, a.size, a.normalized));
    g.setIndex(new BufferAttribute(w.index, 1));
    g.userData.near = g.userData.far = [0, w.count];
    return g;
}

function take(room: Room, w: RoomWork) {
    waiting.delete(room);
    done.set(room, geometryOf(w));
    if (!waiting.size) { worker?.terminate(); worker = null; }
}
const here = (room: Room) => void import('./makeRoom.ts').then((m) => take(room, m.makeRoom(room))).catch((e: unknown) => console.warn(`no inside of a train: ${String(e)}`));

function open(): Worker | null {
    if (worker || broken) return worker;
    try {
        worker = new Worker(new URL('./room.worker.ts', import.meta.url), { type: 'module', name: 'trains' });
    } catch { broken = true; return null; }
    worker.onmessage = ({ data: { room, work, error } }: MessageEvent<{ room: Room; work?: RoomWork; error?: string }>) => {
        if (work) take(room, work); else { console.warn(`train worker: ${error}`); here(room); }
    };
    worker.onerror = (e) => {   // it didn't start
        console.warn(`no train worker: ${e.message}`);
        broken = true; worker = null;
        for (const room of waiting) here(room);
    };
    return worker;
}

/** That inside's model; null until it is made (asked for the first time, it is begun). */
export function roomModel(room: Room): BufferGeometry | null {
    const g = done.get(room);
    if (g || waiting.has(room)) return g ?? null;
    waiting.add(room);
    const w = open();
    if (w) w.postMessage(room); else here(room);
    return null;
}
