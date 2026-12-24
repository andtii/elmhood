import { orPad } from '../words.ts';
import { synth } from '../../ambience/synth.ts';
import { TOUCH } from '../../device.ts';
import { CHARGE, RALSRUSCH, Ralsrusch, STAGE, type Cue } from '../games/ralsrusch.ts';
import type { Game } from '../games/types.ts';
import type { GameView } from '../games/cabinets.ts';
import { world } from './world.ts';
import './view.css';

export const definition = () => RALSRUSCH;
export function begin(game: Game) {
    if (game instanceof Ralsrusch) game.cue = cue => sound(cue, game.charge);
}

const { tone, hiss } = synth({ tone: .006, hiss: .003 });
function sound(cue: Cue, charge: number) {
    switch (cue) {
        case 'lamp':
            tone([440,554,659,830,988][Math.max(0,charge-1)]!, .35,.12);
            if (charge === CHARGE) tone(1318,.4,.09,'sine',.09);
            break;
        case 'heart':
            [523,659,784,1047].forEach((hz,i) => tone(hz,.45,.095,'sine',i*.06));
            break;
        case 'turbo':
            hiss(1.3,.22,820);
            [220,330,440,660].forEach((hz,i) => tone(hz,.57,.11,'triangle',i*.09,1.5));
            break;
        case 'hit':
        case 'smash': hiss(.38,.34,430); tone(162,.48,.21,'triangle',0,.19); break;
        case 'switch': hiss(.12,.14,1300); break;
        case 'jump': tone(155,.32,.11,'triangle',0,3.8); break;
        case 'clear': tone(880,.2,.08); break;
        case 'land': tone(106,.23,.17,'triangle',0,.5); hiss(.11,.14,610); break;
    }
}

export function view(_game: Game, canvas: HTMLCanvasElement, start: () => void): GameView {
    const element = document.createElement('div');
    element.className = 'rail-run';
    element.innerHTML = `
      <section>
        <small>ÄLMHULT &nbsp; / &nbsp; MÖCKELN &nbsp; • &nbsp; 01</small>
        <h1>RÄLS<span>RUSCH</span></h1>
        <p></p><button></button><aside></aside>
      </section>
      <header><div><small>POÄNG</small><strong></strong><b></b></div>
        <div><small></small><strong></strong><em></em></div></header>
      <output></output><footer></footer>`;
    element.prepend(canvas);
    const scene = world(canvas);
    const panel = element.querySelector('section')!, button = element.querySelector('button')!;
    const hud = element.querySelector('header')!, [score, speed] = hud.querySelectorAll('strong');
    const lives = hud.querySelector('b')!, charge = hud.querySelector('em')!;
    const stage = hud.querySelectorAll('small')[1]!, popup = element.querySelector('output')!;
    const hint = element.querySelector('footer')!;
    button.onclick = () => { button.blur(); start(); };
    let shown = '';
    let last = 0, messageUntil = 0, previous: Game | undefined, previousStage = -1, joint = 0;
    function message(text: string, duration = .62) {
        popup.textContent = text;
        messageUntil = last + duration;
    }
    return {
        element,
        draw(game, t, phase, record) {
            if (!(game instanceof Ralsrusch)) return;
            const ready = phase === 'ready', playing = phase === 'play';
            const dt = Math.min(.1,t-last);
            last = t;
            if (previous !== game) {
                previous = game;
                previousStage = -1;
                messageUntil = joint = 0;
                const playSound = game.cue;
                if (playing) game.cue = cue => {
                    scene.effect(cue);
                    playSound?.(cue);
                    if (cue === 'lamp') message(game.charge === CHARGE && !game.turbo ? 'TURBO KLAR  •  ' + orPad(TOUCH ? 'B' : 'SHIFT', (k) => k.b) : '+' + 10*Math.min(4,game.chain));
                    if (cue === 'heart') message('♥  +50');
                    if (cue === 'hit') message('−1  ♥');
                    if (cue === 'clear') message('SNYGGT HOPP  +25');
                    if (cue === 'smash') message('KROSS  +20');
                };
            }
            panel.hidden = playing;
            hud.hidden = !playing;
            hint.hidden = !playing || TOUCH;
            if (playing) {
                shown = '';
                if (Math.floor(game.dist/6) !== joint && !game.jump) {
                    joint = Math.floor(game.dist/6);
                    tone(95,.078,.056,'triangle',0,.48);
                    hiss(.057,.048,760);
                }
                if (previousStage !== game.stage) {
                    previousStage = game.stage;
                    message(game.stage % 2 ? 'GRANSKOGEN' : 'MÖCKELN',1.25);
                }
                score!.textContent = String(game.score).padStart(6,'0');
                lives.textContent = '♥ '.repeat(game.lives);
                stage.textContent = 'ETAPP ' + (game.stage+1) + '   /   ' + Math.floor(game.dist%STAGE) + ' M';
                speed!.textContent = Math.round(game.speed*3.6) + ' km/h';
                charge.textContent = game.turbo ? 'TURBO  ' + game.turbo.toFixed(1) : '◆'.repeat(game.charge) + '◇'.repeat(CHARGE-game.charge) + '  TURBO';
                const heart = game.things.some(th => th.k === 'heart' && th.z > 0 && th.z < game.speed*1.35);
                if (heart && t > messageUntil) message('HOPPA FÖR ♥',.18);
                popup.hidden = t > messageUntil;
                hint.textContent = orPad('← →  Byt spår      MELLANSLAG  Hoppa      SHIFT  Turbo', (k) => `${k.go}  Byt spår      ${k.a}  Hoppa      ${k.b}  Turbo`);
            } else if (shown !== phase + record) {
                popup.hidden = true;
                shown = phase + record;
                panel.querySelector('small')!.textContent = ready ? 'ÄLMHULT   /   MÖCKELN     •     01' : 'SLUTSTATION    /    ' + Math.floor(game.dist) + ' M    •    ' + game.lamps + ' LYKTOR';
                panel.querySelector('h1')!.innerHTML = ready ? 'RÄLS<span>RUSCH</span>' : game.score + '<span> POÄNG</span>';
                panel.querySelector('p')!.textContent = ready ? orPad(TOUCH ? RALSRUSCH.howto : '← →  Byt spår   •   Mellanslag  Hoppa\nSamla fem lyktor för turbo med Shift', RALSRUSCH.padHow) : record;
                button.textContent = (ready ? 'Kör' : 'Kör igen') + orPad(TOUCH ? '   ▶' : '   /   Mellanslag   ▶', (k) => `   /   ${k.a}   ▶`);
                panel.querySelector('aside')!.textContent = ready ? record : '';
            }
            scene.draw(game,dt,ready);
        },
        dispose: scene.dispose,
    };
}
