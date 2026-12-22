// Pictures fetched to be painted on a canvas in the town (a poster wall, the news in Historiken). Each time it is painted
// anew the whole canvas goes to the graphics card, some 25 ms for a wall on a slow page: so it is told once when all that
// was asked for has come, not once a picture.

/** While some are still on their way those that have come are told of after this long (ms). */
export const PATIENCE = 3000;

export class Pictures {
    private had = new Map<string, HTMLImageElement | null>();
    private coming = 0;
    private news = false;
    private timer: ReturnType<typeof setTimeout> | undefined;

    /** `changed`: more of them can be painted. */
    constructor(private readonly changed: () => void) {}

    /** The picture there, once it has come; null while it is on its way (asked for the first time) or when it failed. */
    get(url: string): HTMLImageElement | null {
        const had = this.had.get(url);
        if (had !== undefined) return had?.complete && had.naturalWidth ? had : null;
        const img = new Image();
        img.decoding = 'async';
        this.had.set(url, img);
        this.coming++;
        img.onload = () => { if (this.had.get(url) === img) { this.news = true; this.done(); } };
        img.onerror = () => { if (this.had.get(url) === img) { this.had.set(url, null); this.done(); } };
        img.src = url;
        return null;
    }

    private done() {
        this.coming--;
        if (!this.coming) this.tell();
        else if (this.news) this.timer ??= setTimeout(() => this.tell(), PATIENCE);
    }

    private tell() {
        clearTimeout(this.timer); this.timer = undefined;
        if (!this.news) return;
        this.news = false;
        this.changed();
    }

    /** Some are still on their way. */
    get waiting(): boolean { return this.coming > 0; }

    /** Lets go of them all; those on their way are not told of. */
    clear() { clearTimeout(this.timer); this.timer = undefined; this.had.clear(); this.coming = 0; this.news = false; }
}
