// What the HUD tells for a moment while a round goes on: a line when somebody's disc lies, when
// somebody drops out or comes back, the card of my own throw, and everyone's results when a hole is
// over. From the cards the server sends (rules.ts `golfEvents`) and my own disc's landing
// (DiscGolf.tsx). The sounds that go with it: sounds.ts.
import { GOLF_OUT, offLine, SEAT_HOLD_MS, type CourseHole, type GolfCard } from '@elmhood/protocol';
import { play } from '../games/state.ts';
import { me } from '../state.ts';
import type { Disc } from './flight.ts';
import { golfEvents, holeRows, metres, names, resultWord, throwReach } from './rules.ts';
import { colourFor, golfWire, holesOf, myCard, round } from './store.ts';
import { golfSounds } from './sounds.ts';

/** How long (ms) a line shows, and my throw's card and a hole's results if nobody closes them or walks off. */
const TOAST_MS = 3500, LIE_MS = 7000, HOLE_MS = 20000;
/** Walking this far (m) closes a card. */
const WALKED = 2.5;

let key = 0, toastTimer = 0;
export function toast(title: string, text = '', colour = '') {
    round.toast = { title, text, colour, key: ++key };
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { round.toast = null; }, TOAST_MS);
}

const shown = { at: 0, x: 0, z: 0 };
function showCard(r: NonNullable<typeof round.result>) {
    round.result = r;
    shown.at = performance.now(); shown.x = me.position.x; shown.z = me.position.z;
}

/** Closes a card that has been up long enough, or that I have walked away from. */
export function tidyCard() {
    const r = round.result;
    if (!r) return;
    if (performance.now() - shown.at > (r.kind === 'lie' ? LIE_MS : HOLE_MS) || Math.hypot(me.position.x - shown.x, me.position.z - shown.z) > WALKED) round.result = null;
}

/** My disc came to rest outside the basket: how far it went and how far is left. */
export function discLies(d: Disc, hole: CourseHole, flown: number, putt: boolean) {
    const left = metres(Math.hypot(d.x - hole.basket.x, d.z - hole.basket.z), true);
    if (d.phase === 'lost' || offLine(hole, d.x, d.z) > GOLF_OUT) showCard({ kind: 'lie', title: 'Utanför banan', text: 'Ett straffkast. Kasta om från samma plats.', button: 'Kasta om' });
    else if (d.phase === 'water') showCard({ kind: 'lie', title: 'I vattnet', text: `Ett straffkast, ${left} från korgen`, button: 'Gå till discen', go: 'disc' });
    else {
        const here = Math.hypot(d.x - me.position.x, d.z - me.position.z) <= throwReach(false);
        showCard({ kind: 'lie', title: putt ? 'Nära!' : metres(flown), text: `${left} från korgen`, button: here ? 'Putta igen' : 'Gå till discen', go: here ? undefined : 'disc' });
    }
}

/** Hole `k` is over for everyone. */
function holeOver(c: GolfCard, k: number) {
    const holes = holesOf(c), h = holes[k], rows = holeRows(c, k, holes.map((q) => q.par));
    if (!h || !rows.length) return;
    const next = c.over ? 'Se resultatet' : `Till hål ${holes[c.hole]?.n ?? k + 2}`;
    if (c.players.length < 2) {
        const r = rows[0]!;
        showCard({ kind: 'hole', title: r.strokes < 8 ? 'I korgen!' : `Hål ${h.n} klart`, text: `${r.strokes} kast på par ${h.par}, ${r.word.toLowerCase()}`, button: next, rows: [] });
    } else showCard({ kind: 'hole', title: `Hål ${h.n} klart`, text: '', button: next, rows: rows.map((r) => ({ ...r, name: r.id === play.myId ? 'Du' : r.name, colour: colourFor(c, r.id) })) });
}

golfWire.news = (old: GolfCard | null, c: GolfCard) => {
    if (!myCard()) return;
    const hole = old && holesOf(old)[old.hole];
    for (const e of golfEvents(old, c)) {
        if (e.kind === 'landed') {
            const mine = e.id === play.myId;
            if (mine && !e.in) continue;                                 // my own card (discLies) tells it
            if (mine) {
                round.result = null;
                golfSounds.done();
                const left = c.players.filter((p) => !p.done && p.id !== play.myId).map((p) => p.name);
                if (c.hole === old!.hole && !c.over && left.length) toast(`Du är klar, ${e.strokes} kast`, `${names(left)} är kvar`);
            } else if (e.in) {
                if (c.hole === old!.hole && !c.over) toast(`${e.name} är klar, ${e.strokes} kast`, hole ? resultWord(e.strokes, hole.par) : '', colourFor(c, e.id));
            } else if (hole) toast(`${e.name}: ${metres(Math.hypot(e.x - hole.basket.x, e.z - hole.basket.z))} kvar`, e.penalty ? 'Ett straffkast' : '', colourFor(c, e.id));
        } else if (e.kind === 'away') toast(`${e.name} är borta`, `Platsen väntar i ${Math.round(SEAT_HOLD_MS / 60000)} minuter`, colourFor(c, e.id));
        else if (e.kind === 'back') toast(`${e.name} är tillbaka`, '', colourFor(c, e.id));
        else if (e.kind === 'hole') holeOver(c, e.hole);
        else if (e.id === play.myId && c.players.length > 1) golfSounds.turn();
    }
};
