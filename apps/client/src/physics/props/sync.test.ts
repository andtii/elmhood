// Shared props between two clients (two Rapier worlds), with the server's answers routed by hand:
// claims, streaming, following someone else's ball, release at rest, hand-over, refusal,
// late comers and disconnects. The server side itself is tested in server/tests/bodies.test.velt.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import type { BodyOut, ClientMessage, Body } from '@elmhood/protocol';
import { propId } from '@elmhood/protocol';
import { PropSync, sampleAt, sendInterval, BODY_INTERP, type Pose } from './sync.ts';
import { createProp, addProp, removeProp, props, afterStep, type Prop } from './registry.ts';

const DT = 1 / 60;
const ID = propId(0, 0, 1);
beforeAll(async () => { await RAPIER.init(); });

const out = (b: Body, owner: number): BodyOut => ({ ...b, owner });

/** One client: its world, its copy of the ball, its sync, and what it sent. */
function client(me: number) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    world.timestep = DT;
    world.createCollider(RAPIER.ColliderDesc.cuboid(100, 1, 100).setTranslation(0, -1, 0));
    world.step();
    const ball = createProp(RAPIER, world, { id: ID, kind: 'ball', x: 0, z: 0, yaw: 0 }, 0, '+0_+0');
    ball.fresh = 0; // settled long ago
    const sent: ClientMessage[] = [];
    let now = 1000;
    const io = { send: (m: ClientMessage) => sent.push(m), me: () => me, online: () => true, now: () => now, nearestOther: () => 10 };
    const sync = new PropSync(RAPIER, io);
    // each client has its own registry view: swap the shared `props` map in and out around calls
    const mine = new Map<number, Prop>([[ID, ball]]);
    const use = <T>(f: () => T): T => {
        const saved = new Map(props);
        props.clear();
        for (const [k, v] of mine) props.set(k, v);
        try { return f(); } finally { props.clear(); for (const [k, v] of saved) props.set(k, v); }
    };
    const tick = (n = 1) => {
        for (let i = 0; i < n; i++) {
            use(() => sync.beforeStep());
            world.step();
            now += DT * 1000;
            afterStep(ball, DT);
            use(() => sync.afterStep());
        }
    };
    const take = <T extends ClientMessage['type']>(type: T) => {
        const i = sent.findIndex((m) => m.type === type);
        return i < 0 ? null : (sent.splice(i, 1)[0] as Extract<ClientMessage, { type: T }>);
    };
    return { world, ball, sync, sent, tick, take, use, advance: (ms: number) => { now += ms; } };
}

describe('sampleAt and sendInterval', () => {
    const s = (t: number, x: number, vx = 0, sleep = 0) => ({ t, b: { id: 1, seq: t, owner: 2, x, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleep } });
    const o: Pose = { x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 };

    it('interpolates between samples and extrapolates (capped) when late', () => {
        const list = [s(0, 0), s(100, 1, 10)];
        expect(sampleAt([], 0, o)).toBe(false);
        sampleAt(list, 50, o); expect(o.x).toBeCloseTo(0.5);
        sampleAt(list, 150, o); expect(o.x).toBeCloseTo(1.5);
        sampleAt(list, 2000, o); expect(o.x).toBeCloseTo(1 + 10 * 0.25);  // capped at 250 ms
        sampleAt([s(0, 0), s(100, 1, 10, 1)], 400, o); expect(o.x).toBe(1); // asleep: no drift
    });

    it('sends nearer bodies more often', () => {
        expect(sendInterval(5)).toBeLessThan(sendInterval(50));
        expect(sendInterval(50)).toBeLessThan(sendInterval(200));
        expect(sendInterval(Infinity)).toBe(1000);
    });
});

describe('PropSync between two clients', () => {
    it('the toucher claims, streams, the other follows; at rest it is released everywhere', () => {
        const a = client(1), b = client(2);
        a.use(() => a.sync.touched(a.ball));
        expect(a.take('claim')).toEqual({ type: 'claim', id: ID });
        a.use(() => a.sync.receive({ type: 'own', id: ID, owner: 1 }));
        a.ball.body.applyImpulse({ x: 2, y: 0, z: 0 }, true);       // the kick
        a.tick(20);
        const upd = a.take('bodies');
        expect(upd?.list.length).toBe(1);
        expect(upd!.list[0].sleep).toBe(0);
        // the server relays it to b, owned by a
        b.use(() => b.sync.receive({ type: 'bodies', list: [out(upd!.list[0], 1)] }));
        expect(b.ball.body.isKinematic()).toBe(true);
        b.advance(BODY_INTERP + 50);
        b.tick(2);
        expect(b.ball.body.translation().x).toBeGreaterThan(0.1);  // following a's ball
        // a's ball rolls to rest: one last update with sleep = 1, and a lets go
        let last: Body | null = null;
        for (let i = 0; i < 1200 && !last; i++) {
            a.tick();
            const m = a.take('bodies');
            const s = m?.list.find((x) => x.sleep === 1);
            if (s) last = s;
        }
        expect(last).not.toBeNull();
        expect(a.ball.net.owner).toBe(0);
        b.use(() => b.sync.receive({ type: 'bodies', list: [out(last!, 0)] }));
        expect(b.ball.body.isDynamic()).toBe(true);
        expect(b.ball.body.isSleeping()).toBe(true);
        expect(b.ball.body.translation().x).toBeCloseTo(last!.x, 3);
    });

    it('a refused claim follows the owner again', () => {
        const b = client(2);
        b.use(() => b.sync.receive({ type: 'bodies', list: [out({ id: ID, seq: 5, x: 1, y: 0.11, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 3, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleep: 0 }, 1)] }));
        b.use(() => b.sync.touched(b.ball));
        expect(b.ball.body.isDynamic()).toBe(true);                 // simulated at once
        expect(b.take('claim')).not.toBeNull();
        // states naming the old owner are ignored while the claim waits
        b.use(() => b.sync.receive({ type: 'bodies', list: [out({ id: ID, seq: 6, x: 1.1, y: 0.11, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 3, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleep: 0 }, 1)] }));
        expect(b.ball.body.isDynamic()).toBe(true);
        b.use(() => b.sync.receive({ type: 'deny', id: ID, owner: 1 }));
        expect(b.ball.body.isKinematic()).toBe(true);
        expect(b.ball.net.owner).toBe(1);
    });

    it('a body handed over carries on from its last state, with newer sequence numbers', () => {
        const b = client(2);
        const state = { id: ID, seq: 77, x: 2, y: 0.11, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 4, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleep: 0 };
        b.use(() => b.sync.receive({ type: 'bodies', list: [out(state, 1)] }));
        b.use(() => b.sync.receive({ type: 'bodies', list: [out({ ...state, seq: 78 }, 2)] }));  // owner 1 left
        expect(b.ball.net.owner).toBe(2);
        expect(b.ball.body.isDynamic()).toBe(true);
        expect(b.ball.body.linvel().x).toBeCloseTo(4);
        b.tick(10);
        const m = b.take('bodies');
        expect(m!.list[0].seq).toBeGreaterThan(78);
        expect(m!.list[0].x).toBeGreaterThan(2);
    });

    it('a hand-over carrying the same seq as the last relayed state is still taken', () => {
        const a = client(1);
        const st = { id: ID, seq: 2050, x: 3, y: 0.11, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 2, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleep: 0 };
        a.use(() => a.sync.receive({ type: 'bodies', list: [out(st, 4)] }));    // owner 4 streams it
        a.use(() => a.sync.receive({ type: 'bodies', list: [out(st, 1)] }));    // 4 left: the server hands it to us as it was
        expect(a.ball.net.owner).toBe(1);
        expect(a.ball.body.isDynamic()).toBe(true);
    });

    it('a grant moves our sequence past states still in flight', () => {
        const a = client(1);
        a.use(() => a.sync.receive({ type: 'bodies', list: [out({ id: ID, seq: 10, x: 0, y: 0.11, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 1, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleep: 0 }, 3)] }));
        a.use(() => a.sync.touched(a.ball));
        a.use(() => a.sync.receive({ type: 'own', id: ID, owner: 1 }));
        a.tick(5);
        expect(a.take('bodies')!.list[0].seq).toBeGreaterThan(1000);
    });

    it('our own updates coming back change nothing; states for unloaded bodies wait for the spawn', () => {
        const a = client(1);
        a.use(() => a.sync.touched(a.ball));
        a.use(() => a.sync.receive({ type: 'own', id: ID, owner: 1 }));
        a.ball.body.applyImpulse({ x: 1, y: 0, z: 0 }, true);
        a.tick(5);
        const m = a.take('bodies')!;
        const x = a.ball.body.translation().x;
        a.use(() => a.sync.receive({ type: 'bodies', list: [out({ ...m.list[0], x: -50 }, 1)] }));
        expect(a.ball.body.translation().x).toBe(x);
        // a late comer: the state arrives before the tile (and the prop) exists
        const c = client(3);
        const ball = c.ball;
        c.use(() => { props.delete(ID); c.sync.receive({ type: 'bodies', list: [out({ ...m.list[0], x: 5, sleep: 1, seq: 99 }, 0)] }); });
        c.use(() => c.sync.spawned(ball));
        expect(ball.body.translation().x).toBeCloseTo(5);
        expect(ball.body.isSleeping()).toBe(true);
    });

    it('unloading a moving body we own hands it back; going offline frees everything', () => {
        const a = client(1);
        a.use(() => a.sync.touched(a.ball));
        a.use(() => a.sync.receive({ type: 'own', id: ID, owner: 1 }));
        a.ball.body.applyImpulse({ x: 1, y: 0, z: 0 }, true);
        a.tick(2);
        a.use(() => a.sync.removing(a.ball));
        expect(a.take('release')!.list[0].sleep).toBe(0);
        const b = client(2);
        b.use(() => b.sync.receive({ type: 'bodies', list: [out({ id: ID, seq: 5, x: 1, y: 0.11, z: 0, qx: 0, qy: 0, qz: 0, qw: 1, vx: 3, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, sleep: 0 }, 1)] }));
        b.use(() => b.sync.receive(null));
        expect(b.ball.net.owner).toBe(0);
        expect(b.ball.body.isDynamic()).toBe(true);
    });
});

// keep the registry clean for other test files
void addProp; void removeProp;
