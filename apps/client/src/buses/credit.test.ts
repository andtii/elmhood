import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { creditOf } from './credit.ts';

/** The operator of a town's timetable (`town`: '' Älmhult's, else 'areas/<key>/'). */
const op = (town: string) => (JSON.parse(readFileSync(resolve(process.cwd(), `../../town/${town}buses.json`), 'utf8')) as { op?: string }).op;

describe('the bus board', () => {
    it('credits the operator whose timetable it shows', () => {
        for (const town of ['', 'areas/dio/', 'areas/liatorp/']) expect(creditOf(op(town))).toBe('Länstrafiken Kronoberg');
        expect(creditOf('skane')).toBe('Skånetrafiken');
    });
});
