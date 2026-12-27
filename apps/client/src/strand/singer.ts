// The man who sings in Spanish somewhere along the beach: `song.mp3` beside this file (song.md says what it is made from),
// in the background, on and off for as long as one is there. Without the file nobody sings, and nothing is asked for. The
// radio and the music player wait meanwhile, as for the town's other music (radio/ownMusic.ts).
import { ambienceBus } from '../ambience/bus.ts';
import { Deck, unlockDecks } from '../radio/deck.ts';
import { takeMusic } from '../radio/ownMusic.ts';

const SONG: string | undefined = Object.values(import.meta.glob<string>('./song.mp3', { query: '?url', import: 'default', eager: true }))[0];
/** He begins so long after one has come (s), rests so long between, and is so loud. */
const FIRST = 3, REST = 14, LOUD = 0.34;

export class Singer {
    private deck: Deck | null = null;
    private readonly ends: (() => void)[] = [];
    private next = FIRST;

    constructor(private readonly src = SONG) {
        if (!src) return;
        const { ac, outdoors } = ambienceBus(), out = ac.createGain();
        out.gain.value = LOUD;
        out.connect(outdoors);
        const deck = this.deck = new Deck(ac, out);
        deck.el.addEventListener('ended', () => { if (deck.src) this.next = NaN; });
        this.ends.push(takeMusic(), unlockDecks([deck]), () => { deck.dispose(); out.disconnect(); });
    }

    /** Every frame: `t` s since one came. */
    tick(t: number): void {
        if (!this.deck || !this.src) return;
        if (Number.isNaN(this.next)) this.next = t + REST;
        if (t < this.next) return;
        this.next = Infinity;
        this.deck.load(this.src);
        this.deck.play();
    }

    dispose(): void { for (const e of this.ends.splice(0)) e(); this.deck = null; }
}
