// Bangolf in the HUD: the bar in zone B (hole, its name, par, whose turn, strokes, against par,
// Lämna), zone E's prompt (the stairs, Spela bangolf) or the meter (and Slå on a touch screen), a
// line under the bar ("Birdie!", "Plask!"), the stairs' dark and the round's card after the 18th
// (every player's strokes; also in the Lekar panel while a round is played).
import { component } from 'sigx';
import { PromptButton } from '../hud/PromptButton.tsx';
import { MINI_CELLAR, MINI_PARS, miniPars, miniToPar, type MiniCard } from '@elmhood/protocol';
import { MINIGOLF, padLine } from '../input/games.ts';
import { told } from '../input/playing.ts';
import { sendGame } from '../net/net.ts';
import { play } from '../games/state.ts';
import { HOLES } from './holes.ts';
import { ballColour, courseName, courseOf, mini, miniCard, controls, miniPress, miniSummer, overPar, parText, played, totalPar } from './store.ts';
import { rows } from './putting.ts';
import { carry } from './sim.ts';
import { gameScreen } from '../games/gameScreen.ts';
import { playAgain } from '../games/Leave.tsx';
import { myTurn } from '../hud/xTurn.ts';
import '../skateboard/board.css';
import './minigolf.css';

const TEXT = { down: 'Källaren, 18 hål', up: 'Gå upp', start: 'Spela bangolf', quit: '' } as const;
const press = () => {
    miniPress.pressed = true;
};
const stop = (e: Event) => e.stopPropagation();
// (the round's card comes up after it, so it isn't put away)
gameScreen({ kind: 'minigolf', on: () => mini.playing, full: true, leave: () => sendGame('leave') });

/** The round's card: a row per player, the hole being played marked; the totals against par. */
export function MiniTable(props: { card: MiniCard }) {
    const c = props.card,
        holes = miniPars(courseOf(c)).map((par, i) => ({ n: i + 1, par }));
    const row = (from: number) => holes.slice(from, from + 9);
    const cell = (n: number | undefined, par: number, k: number) => {
        const v = n ?? 0,
            now = !c.over && k === c.hole;
        return (
            <td class={`${v === 1 ? 'ace' : v > 0 && v < par ? 'under' : v > par ? 'over' : ''}${now ? ' now' : ''}`}>
                {v > 0 ? v : v < 0 ? '·' : '–'}
            </td>
        );
    };
    return (
        <>
            {(holes.length > 9 ? [0, 9] : [0]).map((from) => (
                <table class="mg-table">
                    <tr>
                        <th>Hål</th>
                        {row(from).map((h) => (
                            <td>{h.n}</td>
                        ))}
                    </tr>
                    <tr>
                        <th>Par</th>
                        {row(from).map((h) => (
                            <td>{h.par}</td>
                        ))}
                    </tr>
                    {c.players.map((p) => (
                        <tr class={p.id === play.myId ? 'mg-me' : ''}>
                            <th>
                                <i class="mg-dot" style={{ background: ballColour(c, p.id) }} />
                                {p.id === play.myId ? 'Du' : p.name}
                                {p.away ? ' (borta)' : ''}
                            </th>
                            {row(from).map((h, i) => cell(p.strokes[from + i], h.par, from + i))}
                        </tr>
                    ))}
                </table>
            ))}
            {c.players.map((p) => {
                const tot = played(p.strokes),
                    o = overPar(p.strokes, c.hole, c.over, courseOf(c));
                return (
                    <div class="mg-sum">
                        {c.players.length > 1 && c.winners.includes(p.id) ? '🏆 ' : ''}
                        <i class="mg-dot" style={{ background: ballColour(c, p.id) }} />
                        {p.id === play.myId ? 'Du' : p.name}: <b>{tot}</b> slag · <b>{parText(o)}</b>
                    </div>
                );
            })}
        </>
    );
}

function Card() {
    const c = miniCard.card,
        won = !!c && c.winners.includes(play.myId);
    if (!c) return null;
    const course = courseOf(c),
        title = `Protokoll · ${courseName(course)}`,
        alone = c.players.length < 2,
        aces = (c.players.find((p) => p.id === play.myId)?.strokes ?? []).filter((n) => n === 1).length;
    return (
        <div class="mg-card" onPointerDown={stop}>
            <div class="mg-card-head">
                <b>{!alone && won ? '🏆 Du vann!' : title}</b>
                <button
                    class="mg-x"
                    onClick={() => {
                        mini.card = false;
                    }}
                >
                    ✕
                </button>
            </div>
            {alone && (
                <div class="mg-result">
                    {c.players[0]?.done && c.hole === miniPars(course).length - 1
                        ? `${played(c.players[0].strokes)} slag · ${parText(overPar(c.players[0].strokes, c.hole, true, course))}`
                        : 'Rundan avbröts'}
                </div>
            )}
            <MiniTable card={c} />
            {alone && course === MINI_CELLAR && (
                <div class="mg-rows">
                    {rows(c.players[0]!.strokes, MINI_PARS).map((n, i) => (
                        <span>
                            Hål {6 * i + 1}–{6 * i + 6} <b>{n === null ? '–' : parText(n)}</b>
                        </span>
                    ))}
                </div>
            )}
            <div class="mg-sum small">
                {aces ? `${aces} hole in one! ` : ''}Par {totalPar(course)}. {alone && mini.best > 0 ? `Personbästa: ${mini.best} slag` : ''}
            </div>
            <button
                class="mg-hit"
                onClick={() => {
                    mini.card = false;
                    playAgain(c.board, c.game, course);
                }}
            >
                Spela igen
            </button>
        </div>
    );
}

const tips = [
    'Vänta tills bommarna går upp',
    'Ta fart uppför rampen mot dörren',
    'Höger om hyllan, sedan vänster',
    'Följ bryggan förbi ankan',
    'Vänta ut målvakten',
    'Undvik sanden vid flaggan',
    'Ta i uppför bron',
    'Sikta mellan benen',
    'Grönt ljus visar rätt rör',
    'Slå mellan vingarna',
    'Ta rejäl fart in i loopen',
    'På isen rullar bollen långt',
    'Se var kaninerna dyker upp',
    'Passera bakom bussen',
    'Pilarna ger fart åt sidan',
    'Runda fontänen nära kanten',
    'Ta hjälp av sargen i spiralen',
    'Ta höjd för backen under skylten',
];
const metres = (m: number) => m.toFixed(1).replace('.', ',') + ' m';
export const MinigolfHud = component(() => {
    let drag: { x: number; aim: number; id: number } | null = null;
    return () => {
        const m = mini,
            p = m.prompt,
            h = HOLES[m.hole];
        const from = m.hole - (m.hole % 6);

        const solo = miniCard.card?.players.length === 1;
        return (
            <>
                {m.black > 0.001 && <div class="glide-dark" data-hud-free style={{ opacity: String(m.black) }} />}
                {m.playing && h && (
                    <div class="mg-game" data-game data-hud-free onPointerDown={stop}>
                        <div
                            class="mg-drag"
                            onPointerDown={(e: PointerEvent) => {
                                if (!m.ready) return;
                                (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                                drag = { x: e.clientX, aim: controls.aim, id: e.pointerId };
                            }}
                            onPointerMove={(e: PointerEvent) => {
                                if (m.ready && drag?.id === e.pointerId) controls.aim = drag.aim + (e.clientX - drag.x) * 0.004;
                            }}
                            onLostPointerCapture={() => {
                                drag = null;
                            }}
                        />
                        <div class="mg-bar">
                            <b class="mg-hole">{h.n} / 18</b>
                            <strong>{h.name}</strong>
                            <span>Par {h.par}</span>
                            <span>Slag {m.turnStroke}</span>
                            <button
                                onClick={() => {
                                    m.survey = !m.survey;
                                }}
                            >
                                {m.survey ? 'Följ' : 'Överblick'}
                            </button>
                        </div>
                        <div class="mg-tip">{m.note || (HOLES[m.hole]?.tip ?? tips[m.hole])}</div>
                        <div class="mg-score">
                            {solo
                                ? `Hål ${from + 1}–${from + 6} · ${parText(overPar() - miniToPar(m.strokes, from))}`
                                : m.turnName
                                  ? m.turnName + 's tur'
                                  : 'Din tur'}{' '}
                            · Totalt {parText(overPar())}
                            {m.best > 0 && solo ? ` · Bäst ${m.best}` : ''}
                        </div>
                        {m.ready && (
                            <div class="mg-meter">
                                <div class="mg-how">
                                    {told({ keys: 'Dra eller ← → · ↑ ↓ styrka · Slå med mellanslag', touch: 'Dra för att sikta', pad: padLine(MINIGOLF) })} · Till hål {metres(m.distance)}
                                </div>
                                <label>
                                    Styrka <b>{Math.round(m.power * 100)} %</b>
                                </label>
                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.002"
                                    aria-label="Styrka"
                                    value={String(m.power)}
                                    onInput={(e: Event) => {
                                        m.power = Number((e.target as HTMLInputElement).value);
                                    }}
                                />
                                <button
                                    class="mg-hit"
                                    onClick={() => {
                                        controls.strike = true;
                                    }}
                                >
                                    Slå
                                </button>
                                <small>
                                    På plan filt ≈ {metres(carry(m.power))}
                                    {m.previous > 0 ? ` · Förra slaget ${Math.round(m.previous * 100)} %` : ''}
                                </small>
                            </div>
                        )}
                    </div>
                )}
                {!m.playing && m.note && (
                    <div class="mg-note">
                        <b>{m.note}</b>
                    </div>
                )}
                {p === 'down' && !m.playing && myTurn('minigolf') && (
                    <div class="board-prompts mg-door" onPointerDown={stop}>
                        <PromptButton cls="board-btn" text={`⛳ ${TEXT[p]}`} k="X" press={press} />
                        <PromptButton cls="board-btn" text="🌴 Sommarbanan, 9 hål" k="R" press={() => { miniSummer.pressed = true; }} />
                    </div>
                )}
                {p && p !== 'down' && !m.playing && myTurn('minigolf') && <PromptButton cls="mg-prompt" text={`⛳ ${TEXT[p]}`} k="X" press={press} />}
                {m.card && <Card />}
            </>
        );
    };
});
