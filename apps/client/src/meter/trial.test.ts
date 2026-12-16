import { BoxGeometry, Group, Mesh, MeshBasicMaterial, Scene, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import { labelOf } from './labels.ts';
import { blockOf, groupOf, labelled, median, middleHalf, PARTS, type Stage } from './parts.ts';
import { runOf, trialText } from './trial.ts';

/** A town of one tile: generated ground and trees, a hand-made house, a car. */
function town() {
    const scene = new Scene(), geo = new BoxGeometry(), mat = new MeshBasicMaterial();
    const named = (name: string, parent: Group | Scene) => { const g = new Group(); g.name = name; parent.add(g); return g; };
    const mesh = (name: string, parent: Group | Scene) => { const m = new Mesh(geo, mat); m.name = name; parent.add(m); return m; };
    const tile = named('tile-+0_+0', named('tiles', scene)), generated = named('tile +0_+0', tile);
    const terrain = mesh('terrain', generated), trees = mesh('trees', generated);
    const house = mesh('signs', named('hand-made', tile)), car = mesh('cars', named('traffic', scene));
    return { scene, terrain, trees, house, car };
}

describe('labels', () => {
    it('tells hand-made content from generated, and what stands outside the tiles', () => {
        const t = town();
        expect([t.terrain, t.trees, t.house, t.car].map((o) => labelOf(o))).toEqual(['tile: terrain', 'tile: trees', 'hand-made', 'traffic: cars']);
        expect([t.terrain, t.trees, t.house, t.car].map((o) => groupOf(labelOf(o)))).toEqual(['terräng', 'träd', 'handgjort', 'fordon']);
        expect(groupOf('something new')).toBe('annat');
    });
});

describe('parts', () => {
    const stage = (scene: Scene) => {
        let ratio = 1.25, cut = false;
        return { scene, camera: null!, gl: { getPixelRatio: () => ratio, setPixelRatio: (r: number) => { ratio = r; }, setScissorTest: (on: boolean) => { cut = on; }, setScissor: () => {}, isCut: () => cut } as unknown as WebGLRenderer } as Stage;
    };
    it('leaves out one group, and puts it back as it was', () => {
        const t = town(), s = stage(t.scene), all = [t.terrain, t.trees, t.house, t.car];
        t.house.layers.disable(0);     // hidden by the game itself: stays so
        const back = PARTS.find((p) => p.name === 'träd')!.off(s);
        expect(all.map((o) => o.layers.isEnabled(0))).toEqual([true, false, false, true]);
        back();
        expect(all.map((o) => o.layers.isEnabled(0))).toEqual([true, true, false, true]);
        labelled('traffic: cars').off(s)();
        expect(t.car.layers.isEnabled(0)).toBe(true);
    });
    it('every part puts back what it changed', () => {
        const t = town(), s = stage(t.scene);
        for (const p of PARTS) p.off(s)();
        expect([t.terrain, t.trees, t.house, t.car].every((o) => o.layers.isEnabled(0))).toBe(true);
        expect(s.gl.getPixelRatio()).toBe(1.25);
        expect((s.gl as unknown as { isCut(): boolean }).isCut()).toBe(false);
        expect(t.scene.overrideMaterial).toBeNull();
    });
    it('takes the middle, and blocks of about an eighth of a second', () => {
        expect(median([9, 1, 2])).toBe(2);
        expect(median([4, 1, 2, 9])).toBe(3);
        expect(median([])).toBeNaN();
        expect(middleHalf([9, 1, 2, 3, -40])).toEqual([1, 3]);   // one round gone wrong at either end doesn't count
        expect(middleHalf([2, 1])).toEqual([1, 2]);
        expect(middleHalf([])).toEqual([NaN, NaN]);
        expect([blockOf(26), blockOf(4), blockOf(0), blockOf(400)]).toEqual([5, 33, 40, 3]);
    });
});

describe('the test in the report', () => {
    it('counts the frames that missed the beat', () => {
        const r = runOf('som det är', [16.7, 33.3, 16.7, 33.3]);
        expect(r.avg).toBeCloseTo(25, 5);
        expect(r.late).toBe(0.5);
        expect(runOf('', []).avg).toBeNaN();
    });
    it('tells what costs most first', () => {
        const text = trialText([{ name: 'som det är', frames: 80, avg: 26.1, late: 0.56 }], { frame: 21, wall: 22.5, js: 4, shadows: 3.2, parts: [{ name: 'träd', saved: 1.5, low: 1.25, high: 2 }, { name: 'gator', saved: 4.25, low: 4, high: 5.5 }, { name: 'folk', saved: -0.1, low: -0.5, high: 0.3 }, { name: 'hus', saved: -0.3, low: -0.4, high: -0.1 }, { name: 'kontroll', pair: true, saved: -0.04, low: -0.11, high: 0.12 }, { name: 'sliprarna', pair: true, saved: 0.8, low: 0.25, high: 1.1 }] });
        expect(text.split('\n')).toEqual([
            'test, bilder i spelet (ms per bild, andel över 20 ms):',
            '  som det är: 26,1 ms, 56 %',
            'test, ritat i ett sträck: 21,0 ms per bild (på klockan 22,5, varav sidan 4,0), skuggkartan +3,2 ms',
            '  utan gator: -4,3 ms (-5,5 till -4,0)',
            '  utan träd: -1,5 ms (-2,0 till -1,3)',
            '  märks inte säkert: folk (-0,3 till 0,5), hus (0,1 till 0,4)',
            'test, på prov mot som det är nu (ms per bild, mittersta hälften av varven):',
            '  kontroll: +0,04 ms (-0,12 till +0,11)',
            '  sliprarna: -0,80 ms (-1,10 till -0,25)',
        ]);
    });
});
