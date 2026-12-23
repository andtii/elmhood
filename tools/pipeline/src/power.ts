// The power lines the map has (OpenStreetMap's power=line and minor_line) with the masts and poles it has on them, for apps/client/src/power/. Nothing is
// made up: a line that is not mapped is not there, and where a line has no mast mapped its wires hang on to the next one. Pure, tested.
type Tags = Record<string, string>;
export type PowerNode = { x: number; z: number; tags?: Tags };
export type PowerWay = { id: number; nodes: PowerNode[]; tags?: Tags };
/** What stands there: a mast of steel, a wooden pole, two of them with a beam across. */
export type Support = 'mast' | 'pole' | 'frame';
/** One line: where it stands from end to end, each `[x, z, y (the ground), what]`; `three`: its wires hang side by side in one plane (three phases), else it is a small one. */
export type PowerLine = { id: string; three: boolean; at: [x: number, z: number, y: number, Support][] };

const r1 = (v: number) => Math.round(v * 10) / 10;
/** A mast or a pole by its tags; undefined for a point with none (a bend in the line as it was drawn). */
export function supportOf(t: Tags | undefined, big: boolean): Support | undefined {
  if (!t || !/^(tower|pole|portal)$/.test(t.power ?? '')) return undefined;
  if (/h-frame|guyed_h|portal/.test(t.design ?? '') || t.power === 'portal') return /metal|steel/.test(t.material ?? '') ? 'mast' : 'frame';
  if (t.power === 'tower') return /wood/.test(t.material ?? '') ? 'frame' : 'mast';
  return big && /two|2/.test(t.poles ?? '') ? 'frame' : 'pole';
}

/** The lines, each joined from its ways end to end (a way ends where its tags change), cut where `keep` says no. Those with fewer than two masts or poles have nothing to hang on. */
export function powerLines(ways: readonly PowerWay[], keep: (x: number, z: number) => boolean, ground: (x: number, z: number) => number): PowerLine[] {
  const out: PowerLine[] = [], seen = new Set<string>();
  for (const w of [...ways].sort((a, b) => a.id - b.id)) {
    const kind = w.tags?.power;
    if (kind !== 'line' && kind !== 'minor_line') continue;
    if (/underground|underwater/.test(w.tags?.location ?? '')) continue;
    const big = kind === 'line';
    let run: PowerLine['at'] = [], n = 0;
    const end = () => { if (run.length > 1) out.push({ id: `w${w.id}${n ? `-${n}` : ''}`, three: big, at: run }); if (run.length) n++; run = []; };
    for (const p of w.nodes) {
      const what = supportOf(p.tags, big);
      if (!keep(p.x, p.z)) { end(); continue; }
      if (what) run.push([r1(p.x), r1(p.z), r1(ground(p.x, p.z)), what]);
    }
    end();
  }
  // (two lines on the same masts, a circuit each: one is enough)
  return out.filter((l) => { const k = l.at.map((a) => `${a[0]},${a[1]}`), key = [k.join(' '), [...k].reverse().join(' ')].sort()[0]!; return !seen.has(key) && !!seen.add(key); });
}
