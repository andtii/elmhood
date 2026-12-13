// Which tiles there are, when the list of a town's tiles is fetched only when it is wanted
// (vite.config.ts, `tileLists`): Älmhult's list comes with the page, a town of the region's
// (town/region.json) when one of its tiles is first asked about. Until it has come, a tile of that
// town is neither there nor missing: whoever asks waits (the streaming, a jump, a ?pos= link). Pure
// but for the loaders it is given.

/** A tile's loaders: its tile.gen.json and its streets.gen.json (null: it has none). */
export type TileFiles<T, S> = [() => Promise<T>, (() => Promise<S>) | null];
export type TileList<T, S> = Record<string, TileFiles<T, S>>;

export class TileLists<T, S> {
    /** every tile listed so far: Älmhult's, and those of the towns whose lists have come */
    readonly files = new Map<string, TileFiles<T, S>>();
    /** towns whose lists are on their way or have come */
    private readonly asked = new Set<string>();
    private readonly come = new Set<string>();
    /** called when a town's list has come */
    onList: (key: string) => void = () => {};

    /**
     * `home`: Älmhult's tiles; `towns`: each town's list by its key, fetched on demand;
     * `townOf(id)`: the key of the town whose box the tile lies in, '' for none.
     */
    constructor(home: TileList<T, S>, private readonly towns: Record<string, () => Promise<{ default: TileList<T, S> }>>,
        private readonly townOf: (id: string) => string) {
        for (const [id, f] of Object.entries(home)) this.files.set(id, f);
    }

    /** Whether tile `id` is there: true, false, or undefined while its town's list is on its way
     *  (asking starts fetching it). */
    has(id: string): boolean | undefined {
        if (this.files.has(id)) return true;
        const key = this.townOf(id);
        if (!key || !this.towns[key] || this.come.has(key)) return false;
        this.fetch(key);
        return undefined;
    }

    /** Fetch town `key`'s list, once (again 5 s after a failure). */
    fetch(key: string): void {
        if (this.asked.has(key) || !this.towns[key]) return;
        this.asked.add(key);
        this.towns[key]!().then((m) => {
            for (const [id, f] of Object.entries(m.default)) this.files.set(id, f);
            this.come.add(key);
            this.onList(key);
        }, (e) => {
            setTimeout(() => this.asked.delete(key), 5000);
            console.warn(`tile list of ${key}:`, e);
        });
    }
}
