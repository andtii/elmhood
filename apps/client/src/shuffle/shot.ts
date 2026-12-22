import { SHUF_HW, SHUF_R, SHUF_START, shufLines, shufPowerFor, shufValue, type ShufRun } from '@elmhood/protocol';

export function targetBand(len: number) {
    return [shufPowerFor(len, shufLines(len)[1]! - SHUF_R), shufPowerFor(len, 0)] as const;
}

export function guideLength(len: number, x: number, dx: number, dy: number) {
    const end = (len - SHUF_START) / dy;
    return dx ? Math.min(end, (Math.sign(dx) * SHUF_HW - x) / dx) : end;
}

export function verdict(run: ShufRun) {
    const puck = run.pucks.at(-1)!;
    const out = run.pucks.some(p => !p.on && p.side !== puck.side);
    const points = puck.on ? shufValue(run.len, puck.y) : 0;
    const cm = Math.round((run.len / 2 - puck.y - SHUF_R) * 100);
    const text = !puck.on ? puck.y > run.len / 2 ? 'Över kanten' : 'I rännan'
        : !points ? 'För kort' : points === 4 ? 'Hänger över! · 4 p'
        : `Zon ${points} · ${cm || '<1'} cm kvar`;
    return (out ? 'Utknuffad motpuck! · ' : '') + text;
}
