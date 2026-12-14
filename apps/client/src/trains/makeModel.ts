// Makes a car's model, its outside or its inside: the vertices as plain arrays, so that a worker can do
// it (model.worker.ts).
import type { BufferGeometry } from 'three';
import { carModel } from './cars/all.ts';
import type { CarModel } from './cars/car.ts';
import { krosatagRoom } from './inside/krosatagRoom.ts';
import { oresundRoom } from './inside/oresundRoom.ts';
import { pagatagRoom } from './inside/pagatagRoom.ts';
import type { Room } from './inside/rooms.ts';
import type { CarType } from './models.ts';

/** A model there is: a car's outside, or an inside. */
export type Part = `car:${CarType}` | `room:${Room}`;

const ROOMS: Record<Room, () => BufferGeometry> = { krosatag: krosatagRoom, pagaEnd: pagatagRoom.end, pagaMid: pagatagRoom.mid, pagaLow: pagatagRoom.low, oresundEnd: oresundRoom.end, oresundMid: oresundRoom.mid };

type Numbers = Float32Array | Uint32Array | Uint16Array | Uint8Array | Int8Array;
/** `near`, `far`: which part of the index is which model. `car`: what an outside says of itself. */
export type ModelWork = { attributes: Record<string, { array: Numbers; size: number; normalized: boolean }>; index: Numbers; near: [number, number]; far: [number, number]; car?: Omit<CarModel, 'geo'> };

function workOf(g: BufferGeometry): ModelWork {
    const attributes: ModelWork['attributes'] = {}, all: [number, number] = [0, g.index!.count];
    for (const [k, a] of Object.entries(g.attributes)) attributes[k] = { array: a.array as Numbers, size: a.itemSize, normalized: a.normalized };
    return { attributes, index: g.index!.array as Numbers, near: g.userData.near ?? all, far: g.userData.far ?? all };
}

export function makeModel(part: Part): ModelWork {
    const [kind, name] = part.split(':') as ['car' | 'room', string];
    if (kind === 'room') { const w = workOf(ROOMS[name as Room]()); return { ...w, near: [0, w.index.length], far: [0, w.index.length] }; }
    const { geo, ...car } = carModel(name as CarType);
    return { ...workOf(geo), car };
}
export const buffersOf = (w: ModelWork) => [...Object.values(w.attributes).map((a) => a.array.buffer), w.index.buffer] as ArrayBuffer[];
