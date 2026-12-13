// Makes a car's inside: its vertices as plain arrays, so that a worker can do it (room.worker.ts).
import type { BufferGeometry } from 'three';
import { krosatagRoom } from './krosatagRoom.ts';
import { oresundRoom } from './oresundRoom.ts';
import { pagatagRoom } from './pagatagRoom.ts';
import type { Room } from './rooms.ts';

const MAKE: Record<Room, () => BufferGeometry> = { krosatag: krosatagRoom, pagaEnd: pagatagRoom.end, pagaMid: pagatagRoom.mid, pagaLow: pagatagRoom.low, oresundEnd: oresundRoom.end, oresundMid: oresundRoom.mid };

type Numbers = Float32Array | Uint32Array | Uint16Array | Uint8Array | Int8Array;
export type RoomWork = { attributes: Record<string, { array: Numbers; size: number; normalized: boolean }>; index: Numbers; count: number };

export function makeRoom(room: Room): RoomWork {
    const g = MAKE[room](), attributes: RoomWork['attributes'] = {};
    for (const [k, a] of Object.entries(g.attributes)) attributes[k] = { array: a.array as Numbers, size: a.itemSize, normalized: a.normalized };
    return { attributes, index: g.index!.array as Numbers, count: g.index!.count };
}
export const buffersOf = (w: RoomWork) => [...Object.values(w.attributes).map((a) => a.array.buffer), w.index.buffer] as ArrayBuffer[];
