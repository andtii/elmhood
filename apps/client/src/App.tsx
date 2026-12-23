// The page: the title screen (title/), and the game (Game.tsx) once the player walks in. The game
// is a file of its own (start/load.ts): a phone draws the title screen without first fetching and
// running the whole town.
import { component } from 'sigx';
import { hud } from './hudState.ts';
import { Gate } from './title/Gate.tsx';
import type { Joined } from './net/join.ts';
import { Trouble } from './mobile/Trouble.tsx';
import { LITE } from './device.ts';
import { view } from './hud/view.ts';
import { Stopped } from './start/Stopped.tsx';
import { before, TRIES } from './start/trace.ts';
import { game, gameModule, walkInWith } from './start/load.ts';
import { reached } from './start/times.ts';
import './title/gate.css';

/** Walk in: the game's file first (at once when it is here already), then the game itself. */
function join(name: string, j: Joined) {
    reached('press');   // (an account; a guest's was the button: title/Title.tsx)
    walkInWith((m) => m.walkIn(name, j));
}

/** The game's file didn't come: a new version replaced it, or the network went. */
const Failed = component(() => () => (
    <div class="join over">
        <div class="card" role="alertdialog" aria-label="Spelet gick inte att ladda">
            <h1>Älmhult</h1>
            <p class="muted">Spelet gick inte att ladda. Kontrollera nätet och försök igen.</p>
            <button onClick={() => location.reload()}>Försök igen</button>
        </div>
    </div>
));

export const App = component(() => () => {
    if (before.tries >= TRIES) return <div class="app"><Stopped /></div>;
    const Game = game.ready && hud.joined ? gameModule()!.Game : null;
    return (
        <div class={view.photo ? 'app photo' : 'app'}>
            {Game ? <Game />
                : game.failed ? <Failed />
                : game.waiting ? <div class="gate" role="status"><p>Kliver på…</p></div>
                : <Gate onJoin={join} />}
            {LITE && <Trouble />}
        </div>
    );
});
