// A made-up game, a tug of war, that shows how little a game has to say (docs/design/game-engine.md):
// the tests take it through dropping out, coming back, joining under way, a restart and the network.
// It knows of none of that, and the engine nothing of it. The Velt tests play it too.
import { type GameDef, type Happening, type Pad, type Play } from './types.ts';

/** The rope is won this far (m) to one side. */
export const ROPE = 4;

class Tug implements Play {
  x: number = 0;
  /** where each of the four stands, along the rope's side: their own to walk */
  y: number[] = [0, 0, 0, 0];

  step(pads: (Pad | null)[], dt: number): Happening[] {
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      // the computer pulls steadily, a person as hard as the stick says
      const pull = p == null ? 0.5 : Math.abs(p.mx);
      this.x += (i % 2 == 0 ? -1 : 1) * pull * dt;
      if (p != null) {
        this.lead(i, p, dt);
      }
    }
    return this.over() ? [{ k: 1, side: this.x < 0 ? 0 : 1, who: -1 }] : [];
  }

  lead(seat: number, pad: Pad, dt: number) {
    this.y[seat] += pad.my * 5 * dt;
  }

  pack(): number[] {
    return [this.x, this.y[0], this.y[1], this.y[2], this.y[3]];
  }

  unpack(n: number[]): boolean {
    if (n.length != 5) {
      return false;
    }
    this.x = n[0];
    this.y = [n[1], n[2], n[3], n[4]];
    return true;
  }

  score(): number[] {
    return [this.x < 0 ? 1 : 0, this.x > 0 ? 1 : 0];
  }

  over(): boolean {
    return Math.abs(this.x) >= ROPE;
  }
}

export const TUG: GameDef = { kind: 'tug', seats: 4, sides: 2, hz: 60, frames: 30, longest: 600000, make: (opts: number[], seed: number) => new Tug() };
