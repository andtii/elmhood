// The mushroom stall on Stortorget (stall.ts): a counter under a striped awning with crates of
// mushrooms and a board saying "SVAMP KÖPES", and Ulla behind it, who turns to the player and waves
// while they trade. Built when the player first comes near the square; solid through the feeds.
import { component } from 'sigx';
import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { lookFromSeed } from '../kuller/look.ts';
import type { Avatar } from '../player/avatar.ts';
import { feed, feedPush, FEED_RANGE } from '../physics/feeds.ts';
import { RADIUS, HEIGHT } from '../physics/playerBody.ts';
import { isOpen } from '../hud/panels.ts';
import { FRONT, REACH, SELLER, STALL } from './stall.ts';
import { shroomMat, stallGeo } from './models.ts';
import { svamp } from './store.ts';

/** Built within (m) of the stall, taken down past (m). */
const BUILD = 220, DROP = 300;

function boardTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const g = c.getContext('2d')!;
    g.fillStyle = '#F6EFE4'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#2E3A5C'; g.textAlign = 'center';
    g.font = '700 54px Fredoka, Nunito, sans-serif'; g.fillText('SVAMP', 128, 66);
    g.fillStyle = '#C9503A'; g.font = '700 40px Fredoka, Nunito, sans-serif'; g.fillText('KÖPES', 128, 118);
    g.fillStyle = '#6FA36B'; g.font = '600 20px Nunito, sans-serif'; g.fillText('kantarell · trattis · Karl Johan', 128, 148);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return t;
}

export const SvampStall = component((ctx) => {
    const root = new Group();
    root.name = 'svamp-stall';
    let built: { g: Group; a: Avatar; grounded: boolean; dispose: () => void } | null = null;
    const solid = feed('svamp');

    function build() {
        const g = new Group();
        g.position.set(STALL.x, 0, STALL.z);
        // the counter's front is +z in its own frame; a yaw faces −z
        g.rotation.y = STALL.yaw + Math.PI;
        const geo = stallGeo(), stall = new Mesh(geo, shroomMat);
        stall.castShadow = true; stall.receiveShadow = true;
        const tex = boardTexture(), pGeo = new PlaneGeometry(0.6, 0.38), pMat = new MeshBasicMaterial({ map: tex });
        const board = new Mesh(pGeo, pMat);
        board.position.set(STALL.w / 2 + 0.5, 1.4, 0.532);
        g.add(stall, board);
        const a = makeKullerAvatar({ ...lookFromSeed(SELLER.seed), jacket: SELLER.jacket }, SELLER.name, 0.37);
        a.group.position.set(SELLER.x, 0, SELLER.z);
        g.visible = a.group.visible = false;
        a.group.rotation.y = STALL.yaw;
        root.add(g, a.group);
        built = { g, a, grounded: false, dispose: () => { root.remove(g, a.group); geo.dispose(); tex.dispose(); pGeo.dispose(); pMat.dispose(); a.dispose(); } };
    }

    useTimedFrame('svamp', (_, rawDt) => {
        const dt = Math.min(rawDt, 0.3);
        const px = me.position.x, pz = me.position.z, d = Math.hypot(px - STALL.x, pz - STALL.z);
        solid.n = 0; solid.t = performance.now();
        if (!built && d < BUILD) build();
        else if (built && d > DROP) { built.dispose(); built = null; }
        const near = Math.hypot(px - FRONT.x, pz - FRONT.z) < REACH;
        if (svamp.near !== near) svamp.near = near;
        if (!built) return;
        // on the ground once the ground is there (the terrain comes after the first frames)
        if (!built.grounded) {
            const y = heightAt(STALL.x, STALL.z), ys = heightAt(SELLER.x, SELLER.z);
            if (y == null || ys == null) return;
            built.g.position.y = y; built.a.group.position.y = ys;
            built.g.visible = built.a.group.visible = built.grounded = true;
        }
        const a = built.a, ds = Math.hypot(px - SELLER.x, pz - SELLER.z);
        // turned to the player when they come close, back to the footway otherwise (slowly)
        const want = ds < 9 ? Math.atan2(-(px - SELLER.x), -(pz - SELLER.z)) : STALL.yaw;
        let turn = want - a.group.rotation.y;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        a.group.rotation.y += turn * Math.min(1, dt * 3);
        a.update(dt, 0, isOpen('svamp') ? 'wave' : 'idle');
        if (d < FEED_RANGE) {
            const y = built.g.position.y;
            // the counter as three posts of capsules along it, and the seller
            for (const dx of [-0.8, 0, 0.8]) feedPush(solid, `svamp-${dx}`, STALL.x + dx, y, STALL.z, 0.5, 1.1);
            feedPush(solid, 'svamp-ulla', SELLER.x, a.group.position.y, SELLER.z, RADIUS, HEIGHT);
        }
    });

    if (import.meta.env.DEV) Object.assign(window, { __svampStall: () => ({ built: !!built, at: built && [built.g.position.x, built.g.position.y, built.g.position.z], me: [me.position.x, me.position.y, me.position.z] }) });
    ctx.onUnmounted(() => { solid.n = 0; built?.dispose(); built = null; });
    return () => <primitive object={root} />;
});
