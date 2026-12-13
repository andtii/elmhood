import { describe, expect, it } from 'vitest';
import { BAD_KEYS, readPad, __keysForTest } from './session.ts';

describe('the keys of a badminton game', () => {
    it('every key the pad reads is one the game takes from the town', () => {
        for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyJ', 'KeyE', 'KeyK']) {
            __keysForTest.clear(); __keysForTest.add(code);
            const p = readPad();
            const moved = p.mx !== 0 || p.my !== 0 || p.a || p.b;
            expect(moved, code).toBe(true);
            expect(BAD_KEYS.has(code), code).toBe(true);
        }
        __keysForTest.clear();
    });
});
