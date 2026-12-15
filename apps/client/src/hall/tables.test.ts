import { expect, it } from 'vitest';
import type { Board } from '@elmhood/protocol';
import { tableIn } from './tables.ts';

const board = (hall?: string): Board => ({ id: 'b', kind: 'pool', name: 'B', x: 1, z: 2, table: { x: 3, y: 140, z: 4, yaw: 0.5, length: 2.5, width: 1.4, ...(hall ? { hall } : {}) } });
const halls = [{ id: 'pub', floorY: 143 }, { id: 'cellar', floorY: 138.2 }];

it('a table that names its hall stands on that hall\'s floor, all else as written', () => {
    expect(tableIn(board('cellar'), halls)).toEqual({ ...board('cellar').table, y: 138.2 });
});

it('a written height counts without a hall, and while the hall\'s tile isn\'t here', () => {
    expect(tableIn(board(), halls).y).toBe(140);
    expect(tableIn(board('cellar'), []).y).toBe(140);
});
