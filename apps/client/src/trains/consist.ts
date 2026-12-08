// Which cars a train is made of (head first). Trafikverket's announcements carry no lengths,
// so these are typical formations; `cars` from the timetable picks single / double units and
// the number of freight wagons.
import type { TrainCall } from '@elmhood/protocol';
import { carModels, type CarType } from './models.ts';

export type Car = { type: CarType; len: number; offset: number; bogie: number; flip: boolean };

const GAP = 0.6;

function hash(s: string) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; }

export function consist(c: TrainCall): Car[] {
    const list: { type: CarType; flip: boolean }[] = [];
    const unit = (end: CarType, mid: CarType, mids: number) => {
        list.push({ type: end, flip: false });
        for (let i = 0; i < mids; i++) list.push({ type: mid, flip: false });
        list.push({ type: end, flip: true });
    };
    const units = (c.cars ?? 3) >= 6 ? 2 : 1;
    switch (c.kind) {
        case 'oresund': for (let i = 0; i < units; i++) unit('x31End', 'x31Mid', 1); break;
        // two-car units, the pantograph on the first car
        case 'pagatag': for (let i = 0; i < units; i++) list.push({ type: 'pagaEndP', flip: false }, { type: 'pagaEnd', flip: true }); break;
        case 'krosatag': case 'regional': for (let i = 0; i < units; i++) list.push({ type: 'krosaEndP', flip: false }, { type: 'krosaEnd', flip: true }); break;
        case 'sj': {
            // X2000: the power car is at the north end
            const set: { type: CarType; flip: boolean }[] = [{ type: 'x2kPower', flip: false }];
            for (let i = 0; i < 5; i++) set.push({ type: 'x2kCoach', flip: false });
            set.push({ type: 'x2kDvt', flip: true });
            if (c.dir === 'S') { set.reverse(); for (const s of set) s.flip = !s.flip; }
            list.push(...set);
            break;
        }
        case 'freight': default: {
            const h = hash(c.ident);
            list.push({ type: h % 3 === 0 ? 'locoGC' : 'locoTraxx', flip: false });
            const n = Math.max(6, Math.min(26, c.cars ?? 16));
            // container wagons in the palette colours
            const kinds: CarType[] = ['wagonContainer', 'wagonContainer2'];
            // trains carry blocks of the same wagon type
            let k = h % kinds.length, run = 0;
            for (let i = 0; i < n; i++) {
                if (run <= 0) { k = (k + 1 + ((h >> (i % 24)) & 1)) % kinds.length; run = 3 + ((h >> (i % 20)) & 3); }
                list.push({ type: kinds[k], flip: (h >> (i % 30)) & 1 ? true : false });
                run--;
            }
        }
    }
    const models = carModels();
    const out: Car[] = [];
    let off = 0;
    for (const l of list) {
        const info = models.get(l.type)!.info;
        out.push({ type: l.type, len: info.len, offset: off, bogie: info.bogie, flip: l.flip });
        off += info.len + GAP;
    }
    return out;
}
