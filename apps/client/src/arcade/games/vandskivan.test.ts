import { expect, it } from 'vitest';
import { NO_PAD, pressed, type Pad } from './types.ts';
import { Vandskivan } from './vandskivan.ts';
import { stallAng } from './depotCard.ts';

function run(game: Vandskivan, frames: number, pad: Pad = NO_PAD) {
    for (let i=0; i<frames; i++) game.step(pad, i===0 ? pad : NO_PAD);
}

it('queues a send during arrival and waits for rail alignment', () => {
    const game = new Vandskivan(3);
    game.eng.col = 0;
    run(game,1,{...NO_PAD,left:true});
    run(game,1);
    run(game,1,{...NO_PAD,left:true,a:true});
    run(game,47);
    expect(game.score).toBe(0);
    run(game,15);
    expect(game.ang).toBe(stallAng(0));
    expect(game.sent).toBe(1);
    expect(game.award).toBeGreaterThan(200);
    run(game,55);
    expect(game.ang).toBe(stallAng(2));
    expect(game.queued).toBe(false);
});

it('changing tracks cancels a queued dispatch and a wrong send costs just one lamp',()=>{
    const game = new Vandskivan(3);
    game.eng.col = 0;
    run(game,1,{...NO_PAD,a:true});
    run(game,1,{...NO_PAD,right:true});
    run(game,80);
    expect(game.queued).toBe(false);
    expect(game.lamps).toBe(3);
    run(game,60,{...NO_PAD,a:true});
    expect(game.lamps).toBe(2);
    expect(game.score).toBe(0);
});

it('the brake buys time, runs dry and cannot prevent three timeouts',()=>{
    const game = new Vandskivan(7);
    run(game,170,{...NO_PAD,b:true});
    expect(game.brake).toBe(0);
    expect(game.remaining).toBeGreaterThan(.85);
    run(game,1500,{...NO_PAD,b:true});
    expect(game.over).toBe(true);
    expect(game.lamps).toBe(0);
});

it('runs through express trains and changing bay assignments without impossible routes',()=>{
    const game = new Vandskivan(31);
    let prev = NO_PAD, express = 0;
    for(let i=0;i<6000;i++){
        const pad=game.bot();
        if (game.express && game.eng.phase==='wait' && pad.a && !prev.a) express++;
        game.step(pad,pressed(pad,prev));
        prev=pad;
    }
    expect(game.sent).toBeGreaterThan(30);
    expect(express).toBeGreaterThan(5);
    expect(game.lamps).toBe(3);
    expect(game.order.toSorted()).toEqual([0,1,2,3,4]);
    expect(game.order).not.toEqual([0,1,2,3,4]);
});
