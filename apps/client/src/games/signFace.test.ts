// The signs of the places to play: every one's name and note inside its plate, as large as can be, in its middle; and the plate itself.
import { describe, expect, it } from 'vitest';
import { GAME_SPOTS } from './spots.ts';
import { PLATE, faceOf, plateGeometry } from './signFace.ts';

/** How wide the letters of the game's own font are, in hundredths of their size, as Chromium measured them (rounded up): the names' weight and the notes'. */
const table = (t: string) => new Map(t.split('|').flatMap((q) => { const k = q.indexOf(':'); return [...q.slice(k + 1)].map((c) => [c, Number(q.slice(0, k))] as const); }));
const NAMES = table('21:·|22:.|23:,:|24:jI|25:i !|31:l|39:1|41:f|42:t|43:r|46:s|51:ck5|53:x69|54:ezJ7|55:S48–|56:ghopquyö|57:abdnvåäL|58:023|59:Z|60:KP|61:E|62:BFR|64:Y|65:CT|67:DH|69:NU|70:X|71:AÅÄ&|72:G|73:OVÖ|75:w|80:Q|81:m|82:M|96:W');
const NOTES = table('20:·|22:.|23:I,:|24:ij!|25: |30:l|39:1|40:ft|42:r|46:s|50:k|51:cx5|54:ezJ69|55:hyS47|56:gnoquvö8–|57:apåäL|58:bd03|59:Z2|60:KP|62:ER|63:BF|64:Y|66:CT|68:DH|70:NX|71:AUÅÄ&|72:G|73:OVÖ|76:w|81:Q|82:mM|96:W');
const wide = (t: string, note = false) => [...t].reduce((s, c) => { const w = (note ? NOTES : NAMES).get(c); if (!w) throw new Error(`how wide is ${c}?`); return s + w; }, 0);
const W = 512, H = Math.round((W * (PLATE.h - 2 * PLATE.rim)) / (PLATE.w - 2 * PLATE.rim)), PAD = 24;

describe('a play place\'s sign', () => {
    it('has all of every name and note on it, readable, the block in its middle', () => {
        for (const s of GAME_SPOTS) {
            const f = faceOf(s.name, s.note ?? 'Skidor november–mars', wide), left = f.badge.x - f.badge.d / 2, right = Math.max(...f.lines.map((l) => l.x + (wide(l.text, l.note) * l.size) / 100));
            expect(left, s.name).toBeGreaterThanOrEqual(PAD - 0.01); expect(right, s.name).toBeLessThanOrEqual(W - PAD + 0.01);
            expect(left + right, s.name).toBeCloseTo(W, 3);
            const tops = f.lines.map((l) => l.y - l.size / 2), feet = f.lines.map((l) => l.y + l.size / 2);
            expect(Math.min(...tops), s.name).toBeGreaterThan(12); expect(Math.max(...feet), s.name).toBeLessThan(H - 12);
            expect(Math.abs(Math.min(...tops) + Math.max(...feet) - H), s.name).toBeLessThan(4);
            for (const [i, l] of f.lines.entries()) { expect(l.size, `${s.name}: ${l.text}`).toBeGreaterThan(l.note ? 20 : 27); if (i) expect(tops[i]!).toBeGreaterThanOrEqual(feet[i - 1]! - 0.01); }
            expect(f.lines.filter((l) => !l.note).map((l) => l.text).join(' ')).toBe(s.name);
        }
    });
    it('is a plate with two faces and a rim, as large as it says, its picture the right way round from both sides', () => {
        const g = plateGeometry(), b = (g.computeBoundingBox(), g.boundingBox!), p = g.getAttribute('position'), t = g.getAttribute('uv'), n = g.getAttribute('normal');
        expect(b.max.x - b.min.x).toBeCloseTo(PLATE.w, 2); expect(b.max.y - b.min.y).toBeCloseTo(PLATE.h, 2); expect(b.max.z).toBeGreaterThan(PLATE.thick / 2);
        for (const side of [1, -1]) {
            const on = Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getZ(i) * side > PLATE.thick / 2 + 0.004);
            expect(on.length).toBeGreaterThan(10);
            for (const i of on) { expect(n.getZ(i) * side).toBeCloseTo(1, 5); expect(t.getX(i)).toBeCloseTo(0.5 + (p.getX(i) * side) / (PLATE.w - 2 * PLATE.rim), 4); }
        }
        expect(p.count / 3).toBeLessThan(700);
    });
});
