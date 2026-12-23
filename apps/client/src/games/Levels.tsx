// Alone at a table or a lane: by oneself, or against the computer at a strength (pool, shuffleboard, basket, bowling, boule).
// Its look is pool's (pool/pool.css); each game's sheet has its colours and its place.
import { component } from 'sigx';
import '../pool/pool.css';

const STRENGTHS = ['Nybörjare', 'Lätt', 'Medel', 'Svår'];

/** `level` 0: by oneself, which the game calls `alone`; else the computer's strength from 1. */
export const Levels = component<{ level: number; alone: string; set: (level: number) => void }>(({ props }) => () => (
    <div class="pl-level" onPointerDown={(e: Event) => e.stopPropagation()}>
        <button class={props.level === 0 ? 'on' : ''} onClick={() => props.set(0)}>{props.alone}</button>
        <span>Mot datorn:</span>
        {STRENGTHS.map((w, i) => <button class={props.level === i + 1 ? 'on' : ''} onClick={() => props.set(i + 1)}>{w}</button>)}
    </div>
));
