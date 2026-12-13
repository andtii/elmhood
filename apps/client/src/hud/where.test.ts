import { describe, expect, it } from 'vitest';
import { whereAt, type Named } from './where.ts';
import type { GameSpot } from '../games/spots.ts';

const streets: Named[] = [{ x: 0, z: 0, name: 'Storgatan' }, { x: 200, z: 0, name: 'Järnvägsgatan' }];
const places: Named[] = [{ x: 5, z: 5, name: 'Konditoriet' }];
const games = [{ id: 'g', kind: 'arcade', name: 'Arkaden', icon: '🕹️', bg: '', ink: '', x: 100, z: 100, yaw: 0 }] as GameSpot[];

describe('where am I', () => {
    it('says the game first, then the street and the place by it', () => {
        expect(whereAt(105, 98, streets, places, games)).toBe('Vid Arkaden');
        expect(whereAt(3, 3, streets, places, games)).toBe('Storgatan · vid Konditoriet');
        expect(whereAt(40, 0, streets, places, games)).toBe('Storgatan');
        expect(whereAt(190, 10, streets, places, games)).toBe('Järnvägsgatan');
    });
    it('says the nearest street a way off, and outside the town when there is none', () => {
        expect(whereAt(100, -150, streets, places, games)).toBe('Nära Storgatan');
        expect(whereAt(3000, 3000, streets, places, games)).toBe('Utanför stan');
    });
});
