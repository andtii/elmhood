import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { buildFigure } from './figure.ts';
import { COSTUMES, costumeOf } from './costume.ts';
import { DEFAULT_LOOK } from './look.ts';
import { playerCostume } from '@elmhood/protocol';

describe('costumes', () => {
    const plain = buildFigure(DEFAULT_LOOK).mesh.geometry.attributes.position!.count;
    it('every costume builds one mesh with its parts on top', () => {
        for (const [id, c] of Object.entries(COSTUMES)) {
            const fig = buildFigure(DEFAULT_LOOK, false, c);
            expect(fig.mesh.geometry.attributes.position!.count, id).toBeGreaterThan(plain);
            fig.mesh.geometry.dispose();
        }
    });
    it('the suit takes the jacket’s colour', () => {
        const red = buildFigure(DEFAULT_LOOK, false, COSTUMES.rustning).mesh.geometry.attributes.color!;
        const want = new Color(COSTUMES.rustning.suit);
        let reds = 0;
        for (let i = 0; i < red.count; i++) if (Math.abs(red.getX(i) - want.r) < 1e-3 && Math.abs(red.getY(i) - want.g) < 1e-3) reds++;
        expect(reds).toBeGreaterThan(100);
    });
    it('only known names, and the one a player may wear is one the server lets through', () => {
        expect(costumeOf('rustning')).toBe(COSTUMES.rustning);
        expect(costumeOf('toString')).toBeUndefined();
        expect(costumeOf('')).toBeUndefined();
        expect(playerCostume('rustning')).toBe('rustning');
        expect(playerCostume('tyrann')).toBe('');
    });
});
