// Reads OpenStreetMap's own file format, PBF (wiki.openstreetmap.org/wiki/PBF_Format): what an extract of a
// country comes as (osm-extract.ts). Block by block, so a file of gigabytes needs little memory. Pure but for
// reading the file.
import { closeSync, openSync, readSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

export type Tags = Record<string, string>;
export type Member = { type: 'node' | 'way' | 'relation'; ref: number; role: string };
export type Seen = {
  /** is this node wanted? Only then are its tags read */
  node?: (id: number, lon: number, lat: number) => boolean;
  kept?: (id: number, lon: number, lat: number, tags: Tags | undefined) => void;
  way?: (id: number, nodes: number[], tags: () => Tags | undefined) => void;
  relation?: (id: number, members: () => Member[], tags: () => Tags | undefined) => void;
};

/** Protocol buffers, the few kinds of field the format uses. */
class Reader {
  b: Uint8Array; at: number; end: number;
  constructor(b: Uint8Array, at = 0, end = b.length) { this.b = b; this.at = at; this.end = end; }
  /** An unsigned number (exact up to 2^53: ids are far below). */
  u(): number {
    const b = this.b;
    let v = 0, f = 1;
    for (;;) { const c = b[this.at++]!; v += (c & 127) * f; if (c < 128) return v; f *= 128; }
  }
  /** A signed number, zigzag. */
  s(): number { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; }
  /** The next field: its number, or 0 at the end. `wire` says what it holds. */
  wire = 0;
  field(): number { if (this.at >= this.end) return 0; const k = this.u(); this.wire = k & 7; return Math.floor(k / 8); }
  /** The bytes of a field with a length. */
  sub(): Reader { const n = this.u(), r = new Reader(this.b, this.at, this.at + n); this.at += n; return r; }
  bytes(): Uint8Array { const n = this.u(), v = this.b.subarray(this.at, this.at + n); this.at += n; return v; }
  skip() {
    if (this.wire === 0) this.u();
    else if (this.wire === 1) this.at += 8;
    else if (this.wire === 2) { const n = this.u(); this.at += n; }
    else if (this.wire === 5) this.at += 4;
    else throw new Error(`pbf: a field of kind ${this.wire}`);
  }
  get more() { return this.at < this.end; }
}

const text = new TextDecoder();

/** A blob (a piece of the file, compressed) as it was. */
function unpack(blob: Uint8Array): Uint8Array {
  const r = new Reader(blob);
  for (let f = r.field(); f; f = r.field()) {
    if (f === 1) return r.bytes();
    if (f === 3) return inflateSync(r.bytes());
    if (f > 3) throw new Error(`pbf: a blob packed in a way this doesn't read (${f})`);
    r.skip();
  }
  throw new Error('pbf: an empty blob');
}

/** Every piece of the file: its kind, where its blob lies and how long it is. */
function* blobs(fd: number): Generator<{ type: string; at: number; size: number }> {
  const read = (at: number, n: number) => { const b = new Uint8Array(n); return readSync(fd, b, 0, n, at) === n ? b : null; };
  for (let at = 0; ;) {
    const len = read(at, 4);
    if (!len) return;
    const n = new DataView(len.buffer).getUint32(0), head = read(at + 4, n);
    if (!head) throw new Error('pbf: the file is cut short');
    const r = new Reader(head);
    let type = '', size = 0;
    for (let f = r.field(); f; f = r.field()) { if (f === 1) type = text.decode(r.bytes()); else if (f === 3) size = r.u(); else r.skip(); }
    yield { type, at: at + 4 + n, size };
    at += 4 + n + size;
  }
}

/** What kinds of things each data block holds, kept between passes so that a pass reads only the blocks it needs. */
export type Index = { nodes: boolean; ways: boolean; relations: boolean }[];

export class Pbf {
  private fd: number; private index: Index = [];
  constructor(file: string) { this.fd = openSync(file, 'r'); }
  close() { closeSync(this.fd); }

  /** When the map was as in this file (ISO, UTC), from its header. */
  stamp(): string {
    for (const b of blobs(this.fd)) {
      if (b.type !== 'OSMHeader') break;
      const r = new Reader(unpack(this.blob(b)));
      for (let f = r.field(); f; f = r.field()) { if (f === 32) return new Date(r.u() * 1000).toISOString().replace('.000Z', 'Z'); r.skip(); }
    }
    return 'unknown';
  }

  private blob(b: { at: number; size: number }): Uint8Array {
    const v = new Uint8Array(b.size);
    if (readSync(this.fd, v, 0, b.size, b.at) !== b.size) throw new Error('pbf: the file is cut short');
    return v;
  }

  /** One pass over the file: `seen` gets what it asks for, in the file's order. */
  pass(seen: Seen) {
    let k = 0;
    for (const b of blobs(this.fd)) {
      if (b.type !== 'OSMData') continue;
      const known = this.index[k];
      if (!known || (known.nodes && seen.node) || (known.ways && seen.way) || (known.relations && seen.relation)) this.index[k] = block(unpack(this.blob(b)), seen);
      k++;
    }
  }
}

/** One data block: strings, then groups of nodes, ways or relations. */
function block(bytes: Uint8Array, seen: Seen): Index[number] {
  const r = new Reader(bytes), groups: Reader[] = [], strings: Uint8Array[] = [], has = { nodes: false, ways: false, relations: false };
  let gran = 100, lat0 = 0, lon0 = 0;
  for (let f = r.field(); f; f = r.field()) {
    if (f === 1) { const t = r.sub(); for (let g = t.field(); g; g = t.field()) { if (g === 1) strings.push(t.bytes()); else t.skip(); } }
    else if (f === 2) groups.push(r.sub());
    else if (f === 17) gran = r.u();
    else if (f === 19) lat0 = r.u();
    else if (f === 20) lon0 = r.u();
    else r.skip();
  }
  const said: string[] = [], str = (i: number) => (said[i] ??= text.decode(strings[i]!));
  const deg = (v: number, off: number) => Math.round((off + gran * v) / 100) / 1e7;
  const tagged = (keys: Reader | null, vals: Reader | null): Tags | undefined => {
    if (!keys?.more) return undefined;
    const k = new Reader(keys.b, keys.at, keys.end), v = new Reader(vals!.b, vals!.at, vals!.end), t: Tags = {};
    while (k.more) t[str(k.u())] = str(v.u());
    return t;
  };
  for (const g of groups) for (let f = g.field(); f; f = g.field()) {
    if (f === 1) throw new Error('pbf: nodes one by one (only dense ones are read)');
    else if (f === 2) { has.nodes = true; if (seen.node) dense(g.sub(), seen, str, (v) => deg(v, lat0), (v) => deg(v, lon0)); else g.skip(); }
    else if (f === 3) {
      has.ways = true;
      if (!seen.way) { g.skip(); continue; }
      const w = g.sub(), nodes: number[] = [];
      let id = 0, keys: Reader | null = null, vals: Reader | null = null;
      for (let h = w.field(); h; h = w.field()) {
        if (h === 1) id = w.u(); else if (h === 2) keys = w.sub(); else if (h === 3) vals = w.sub();
        else if (h === 8) { const n = w.sub(); let at = 0; while (n.more) nodes.push((at += n.s())); } else w.skip();
      }
      seen.way(id, nodes, () => tagged(keys, vals));
    } else if (f === 4) {
      has.relations = true;
      if (!seen.relation) { g.skip(); continue; }
      const w = g.sub();
      let id = 0, keys: Reader | null = null, vals: Reader | null = null, roles: Reader | null = null, refs: Reader | null = null, types: Reader | null = null;
      for (let h = w.field(); h; h = w.field()) {
        if (h === 1) id = w.u(); else if (h === 2) keys = w.sub(); else if (h === 3) vals = w.sub();
        else if (h === 8) roles = w.sub(); else if (h === 9) refs = w.sub(); else if (h === 10) types = w.sub(); else w.skip();
      }
      seen.relation(id, () => {
        const out: Member[] = [];
        let at = 0;
        while (refs?.more) out.push({ ref: (at += refs.s()), role: str(roles!.u()), type: (['node', 'way', 'relation'] as const)[types!.u()]! });
        return out;
      }, () => tagged(keys, vals));
    } else g.skip();
  }
  return has;
}

function dense(r: Reader, seen: Seen, str: (i: number) => string, lat: (v: number) => number, lon: (v: number) => number) {
  let ids: Reader | null = null, lats: Reader | null = null, lons: Reader | null = null, kv: Reader | null = null;
  for (let f = r.field(); f; f = r.field()) { if (f === 1) ids = r.sub(); else if (f === 8) lats = r.sub(); else if (f === 9) lons = r.sub(); else if (f === 10) kv = r.sub(); else r.skip(); }
  let id = 0, y = 0, x = 0;
  while (ids?.more) {
    id += ids.s(); y += lats!.s(); x += lons!.s();
    const px = lon(x), py = lat(y);
    if (!seen.node!(id, px, py)) { while (kv?.more && kv.u()) kv.u(); continue; }
    let tags: Tags | undefined;
    while (kv?.more) { const k = kv.u(); if (!k) break; (tags ??= {})[str(k)] = str(kv.u()); }
    seen.kept?.(id, px, py, tags);
  }
}
