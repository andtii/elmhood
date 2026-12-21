import { expect, it } from 'vitest';
import { CHARGE, Ralsrusch, type Thing } from './ralsrusch.ts';
import { NO_PAD, type Pad } from './types.ts';

function encounter(game: Ralsrusch, k: Thing['k'], hit: Pad = NO_PAD) {
    game.things = [{ lane: 1, z: 1, k, len: k === 'train' ? 8 : .5 }];
    game.step(hit,hit);
}

it('switches once per press and can buffer a jump on landing', () => {
    const game = new Ralsrusch(4);
    const left = { ...NO_PAD, left: true, a: true };
    game.step(left,left);
    for (let i=0;i<38;i++) game.step(left,NO_PAD);
    expect(game.x).toBe(0);
    game.step(left,left);
    for (let i=0;i<8;i++) game.step(NO_PAD,NO_PAD);
    expect(game.vy).toBeGreaterThan(0);
});

it('can vault a barrier, but trains cost a life even at the apex', () => {
    const game = new Ralsrusch(5);
    game.step(NO_PAD,{ ...NO_PAD, up:true });
    for (let i=0;i<19;i++) game.step(NO_PAD,NO_PAD);
    encounter(game,'bar');
    expect(game.bonus).toBe(25);
    encounter(game,'train');
    expect(game.lives).toBe(2);
    encounter(game,'train');
    expect(game.lives).toBe(2);
});

it('spends a full charge to smash through trains, then returns to normal', () => {
    const game = new Ralsrusch(8);
    for (let i=0;i<CHARGE;i++) encounter(game,'lamp');
    expect(game.charge).toBe(CHARGE);
    encounter(game,'train',{ ...NO_PAD, b:true });
    expect(game.charge).toBe(0);
    expect(game.lives).toBe(3);
    for (let i=0;i<245;i++) game.step(NO_PAD,NO_PAD);
    expect(game.turbo).toBe(0);
    encounter(game,'train');
    expect(game.lives).toBe(2);
});

it('ends an unattended run after exactly three collisions', () => {
    const game = new Ralsrusch(9);
    for (let i=0;i<3600;i++) game.step(NO_PAD,NO_PAD);
    expect(game.over).toBe(true);
    expect(game.lives).toBe(0);
});

it('requires a jump to recover a missing life and caps repairs at three', () => {
    const game = new Ralsrusch(17);
    game.lives = 2;
    encounter(game,'heart');
    expect(game.lives).toBe(2);
    game.step(NO_PAD,{ ...NO_PAD, a:true });
    for (let i=0;i<19;i++) game.step(NO_PAD,NO_PAD);
    encounter(game,'heart');
    expect(game.lives).toBe(3);
    encounter(game,'heart');
    expect(game.lives).toBe(3);
});
