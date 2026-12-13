// Numbers rows of numbers: the same row gets the same number, a new one the next. What a Map with
// the row's text as key does, without making the texts: welding a car's corners goes through tens
// of thousands of them. Pure.

export class Rows {
    /** how many different ones there are */
    count = 0;
    private held: Float64Array;
    private slots: Int32Array;
    private word = new Float64Array(1);
    private bits = new Uint32Array(this.word.buffer);

    /** Rows of `width` numbers; `room` for this many to start with. */
    constructor(private width: number, room = 1024) {
        this.held = new Float64Array(room * width);
        this.slots = new Int32Array(tableFor(room)).fill(-1);
    }

    /** The number of the row in `row` (its first `width` numbers; -0 is 0). */
    of(row: ArrayLike<number>): number {
        const { width } = this, mask = this.slots.length - 1;
        let s = this.hash(row, 0) & mask;
        for (; ; s = (s + 1) & mask) {
            const id = this.slots[s]!;
            if (id < 0) break;
            let k = 0;
            while (k < width && this.held[id * width + k] === row[k]) k++;
            if (k === width) return id;
        }
        if ((this.count + 1) * width > this.held.length) { this.grow(); return this.of(row); }
        for (let k = 0; k < width; k++) this.held[this.count * width + k] = row[k]!;
        return (this.slots[s] = this.count++);
    }

    private hash(row: ArrayLike<number>, at: number): number {
        let h = 0x811c9dc5;
        for (let k = 0; k < this.width; k++) {
            this.word[0] = row[at + k]! + 0;   // (-0 + 0 is 0)
            h = Math.imul(h ^ this.bits[0]!, 0x01000193);
            h = Math.imul(h ^ this.bits[1]!, 0x01000193);
            h ^= h >>> 15;
        }
        return h;
    }

    private grow() {
        const held = new Float64Array(this.held.length * 2);
        held.set(this.held);
        this.held = held;
        this.slots = new Int32Array(tableFor(held.length / this.width)).fill(-1);
        const mask = this.slots.length - 1;
        for (let id = 0; id < this.count; id++) {
            let s = this.hash(held, id * this.width) & mask;
            while (this.slots[s]! >= 0) s = (s + 1) & mask;
            this.slots[s] = id;
        }
    }
}

/** At most half full. */
const tableFor = (room: number) => 1 << Math.ceil(Math.log2(Math.max(2, room) * 2));
