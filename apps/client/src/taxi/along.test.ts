// Riding along in somebody's taxi, as this page has it: whose one may get into or ask to, the question and the answer, in at the server's word, along with it, out.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RideMsg } from '@elmhood/protocol';
import { bikes, onBikes, resetBikes } from '../bikes/store.ts';
import { friends } from '../friends/store.ts';
import { remotes } from '../net/net.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { ridden } from '../vehicles/rider.ts';
import { rideView } from '../rideview/state.ts';
import { alongStep, askIn, askOut, answerAsks, atTheWheel, drivenTaxi, fareSeatTaken, lettingOut, onSeat, promptBy, ridesTaxi, takeNobody } from './along.ts';
import { BAYS } from './rank.ts';
import { alongTaxi, carIn, mine } from './taxis.ts';
import { me } from '../state.ts';
import { rideWire, taxiPress, taxiUi } from './ui.ts';

vi.mock('../world/terrain.ts', async (real) => ({ ...(await real<object>()), heightAt: () => 100, standAt: () => 100 }));
vi.mock('../bikes/wheelGround.ts', async (real) => ({ ...(await real<object>()), underOnPath: () => 100 }));

const ME = 7, ANN = 8, BO = 9, CAR = BAYS[1]!.id, turn = { set: NaN, add: 0 };
let sent: RideMsg[] = [], at = { x: 0, y: 0, z: 0 };
const body = { reset() {}, moveTo(x: number, y: number, z: number) { at = { x, y, z }; }, place(x: number, y: number, z: number) { at = { x, y, z }; }, clearAt: () => true } as unknown as PlayerBody;
/** Ann, at the wheel at (x, z). */
function drives(x: number, z: number, anim = 'drive') {
    const e = { kind: 'player', x, y: 100, z, yaw: 0, vx: 0, vy: 0, vz: 0, anim }, t = performance.now();
    remotes.set(ANN, { kind: 'player', name: 'Ann', pid: 'p_ann', look: '', samples: [{ t: t - 1000, e }, { t, e }] } as never);
}
const car = (more: object = {}) => ({ id: CAR, rider: ANN, slot: 0, x: 0, y: 100, z: 0, yaw: 0, ...more });
const step = (can = true) => { turn.set = NaN; turn.add = 0; return alongStep(body, can, 1 / 60, turn); };
const actions = () => sent.map((m) => m.action);
const befriend = (...pids: string[]) => { friends.list = { friends: pids.map((pid) => ({ pid })), incoming: [], pass: '' } as never; };

beforeEach(() => {
    bikes.me = () => ME; bikes.send = (m) => { if (m.type === 'ride') sent.push(m); }; bikes.putOff = () => {};
    resetBikes(); step();
    remotes.clear(); sent = []; befriend('p_ann');
    drives(500, -500); onBikes([car()]);
});
const getIn = () => { askIn(CAR); onBikes([car({ along: [ME, 0, 0] })]); expect(step()).toBe(true); };

describe('along in somebody\'s taxi', () => {
    it('is offered by one somebody drives, with a seat free and a driver who takes people', () => {
        expect(drivenTaxi(501.5, 100, -500)?.id).toBe(CAR);
        expect(drivenTaxi(510, 100, -500)).toBeNull();
        onBikes([car({ along: [1, 2, 0] })]); expect(drivenTaxi(501.5, 100, -500)).not.toBeNull();
        drives(500, -500, 'taxi'); expect(drivenTaxi(501.5, 100, -500)).toBeNull();   // (a townsperson has the last seat)
        drives(500, -500);
        onBikes([car({ along: [1, 2, 3] })]); expect(drivenTaxi(501.5, 100, -500)).toBeNull();
        onBikes([car({ shut: true })]); expect(drivenTaxi(501.5, 100, -500)).toBeNull();
        onBikes([car({ rider: 0 })]); expect(drivenTaxi(501.5, 100, -500)).toBeNull();
    });
    it('one is in when the server says so, not before, and goes where it goes', () => {
        askIn(CAR);
        expect(step()).toBe(false); expect(ridesTaxi()).toBe(false); expect(actions()).toEqual(['in']);
        onBikes([car({ along: [ME, 0, 0] })]);
        expect(step()).toBe(true);
        expect(ridden()?.kind).toBe('taxi'); expect(carIn.id).toBe(CAR); expect(rideView.on).toBe(true);
        expect(Math.hypot(at.x - 500, at.z + 500)).toBeLessThan(1);
        drives(520, -500); step();
        expect(Math.hypot(at.x - 520, at.z + 500)).toBeLessThan(1);
        const feet = { x: 0, y: 0, z: 0 }; onSeat(feet); expect(feet.x).toBeCloseTo(520.36, 1);
    });
    it('standing one is out at once; under way the car is told, and one is out after a while all the same', () => {
        getIn(); askOut();
        expect(step()).toBe(false); expect(actions()).toEqual(['in', 'stop', 'out']);
        expect(ridesTaxi()).toBe(false); expect(at.x).toBeGreaterThan(501);   // by one's own door
        // the server hasn't heard yet: not in again, and it is told
        expect(step()).toBe(false); expect(ridesTaxi()).toBe(false);
        onBikes([car()]); getIn();
        const now = vi.spyOn(performance, 'now'); let t = 1e7, n = 0;
        const roll = () => { t += 1000 / 60; now.mockReturnValue(t); drives(500, -500 - n++ * 0.2); return step(); };
        while (n < 120) expect(roll()).toBe(true);
        askOut();
        while (roll() && n < 2000);
        now.mockRestore();
        expect(n / 60 - 2).toBeGreaterThan(4); expect(n / 60 - 2).toBeLessThan(7);
    });
    it('out when the driver gets out, puts one out, or a game begins', () => {
        getIn(); onBikes([car({ rider: 0 })]); expect(step()).toBe(false); expect(ridesTaxi()).toBe(false);
        onBikes([car()]); getIn(); onBikes([car({ along: [ME, 0, 0], leaving: [ME] })]); expect(step()).toBe(false);
        onBikes([car()]); getIn(); expect(step(false)).toBe(false); expect(actions().at(-1)).toBe('out');
        onBikes([car()]); getIn(); resetBikes(); expect(step()).toBe(false); expect(carIn.id).toBe(0);
    });
    it('the others along are drawn on their seats, in the car as it is drawn', () => {
        onBikes([car({ along: [0, 0, BO] })]);
        const p = { x: 0, y: 0, z: 0, yaw: 1 };
        expect(alongTaxi(BO, performance.now(), p)).toBe(true);
        expect(p.x).toBeCloseTo(500.36, 2); expect(p.z).toBeCloseTo(-499.2, 2);
        expect(alongTaxi(ANN, performance.now(), p)).toBe(false);
    });
    it('a driver knows who is to be let out, and says so when they take nobody', () => {
        bikes.mine = CAR;
        onBikes([car({ rider: ME, along: [0, 0, BO], leaving: [BO] })]);
        expect(lettingOut()).toBe(true); expect(fareSeatTaken()).toBe(true);
        onBikes([car({ rider: ME, along: [BO, 0, 0] })]);
        expect(lettingOut()).toBe(false); expect(fareSeatTaken()).toBe(false);
        atTheWheel(); takeNobody(true); atTheWheel(); takeNobody(false);
        expect(actions()).toEqual(['shut']);
        bikes.mine = 0;
    });
    it('a friend just gets in; anybody else asks, waits, and is in with a yes', () => {
        expect(promptBy(CAR)).toEqual({ prompt: 'with', who: 'Ann' });
        befriend('p_bo');
        expect(promptBy(CAR).prompt).toBe('ask');
        askIn(CAR); expect(actions()).toEqual(['in']);
        rideWire.onMsg({ type: 'ride', what: 'asked', who: ANN, name: 'Ann' });
        expect(promptBy(CAR).prompt).toBe('asked');
        askIn(CAR); expect(actions()).toEqual(['in']);          // (once is enough)
        me.position.set(501.5, 100, -500);
        rideWire.onMsg({ type: 'ride', what: 'yes', who: ANN, name: 'Ann' });
        expect(actions()).toEqual(['in', 'in']);                // at once, standing by it
        onBikes([car({ along: [ME, 0, 0] })]); expect(step()).toBe(true);
        askOut(); step(); onBikes([car()]);
        expect(promptBy(CAR).prompt).toBe('ask');               // every time anew
        rideWire.onMsg({ type: 'ride', what: 'no', who: ANN, name: 'Ann' });
        expect(drivenTaxi(501.5, 100, -500)).toBeNull();        // not again for a while
    });
    it('a driver answers those who ask one at a time, and a question nobody answers goes', () => {
        bikes.mine = CAR; mine.on = true; remotes.set(BO, { name: 'Bo', samples: [] } as never);
        taxiPress.take = true;                                  // (pressed for something else, before)
        rideWire.onMsg({ type: 'ride', what: 'ask', who: ANN, name: 'Ann' });
        rideWire.onMsg({ type: 'ride', what: 'ask', who: BO, name: 'Bo' });
        answerAsks(); expect(sent).toEqual([]); expect(taxiUi.asks.map((a) => a.name)).toEqual(['Ann', 'Bo']);
        taxiPress.pass = true; answerAsks(); answerAsks();
        expect(sent.map((m) => [m.action, m.who])).toEqual([['no', ANN]]); expect(taxiUi.asks.map((a) => a.name)).toEqual(['Bo']);
        taxiPress.take = true; answerAsks(); expect(sent.at(-1)).toMatchObject({ action: 'yes', who: BO }); expect(taxiUi.asks).toEqual([]);
        rideWire.onMsg({ type: 'ride', what: 'ask', who: BO, name: 'Bo' });
        answerAsks(performance.now() + 21000); expect(taxiUi.asks).toEqual([]);
        bikes.mine = 0; mine.on = false;
    });
});
