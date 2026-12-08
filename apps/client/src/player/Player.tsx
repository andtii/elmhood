// The local player: a capsule moved by Rapier's kinematic character controller, with
// third-person / first-person camera, pointer-lock mouse look, and a fly mode for exploring.
//
// Steering: W (stick up) walks forward, A/D (stick sideways), the mouse and touch drags turn.
// In third person S turns the player round to walk back, and the camera swings in behind, so it
// is always behind the way you are walking; in first person S steps backwards.
import { component } from 'sigx';
import { useFrame, useThree, useActionMap, usePointerLock, GamepadAxis } from '@sigx/three';
import { useRapier } from '@sigx/three-rapier';
import { Group, Vector3, type PerspectiveCamera } from 'three';
import type RAPIER from '@dimforge/rapier3d-compat';
import { hud, me, savePosition, travel } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { DEFAULT_LOOK, savedLook } from '../kuller/look.ts';
import { creator } from '../kuller/creatorState.ts';
import { sendLook } from '../net/net.ts';
import { touch } from '../touch/input.ts';

const WAVE_TIME = 1.6;     // s: G waves for this long (moving stops it)
const COLD_AFTER = 9;      // s standing still before blowing into the hands
const BLOW_TIME = 2.6;     // s
const HALF = 0.55, RADIUS = 0.3;                 // capsule: 1.7 m tall
const WALK = 3, RUN = 7, FLY = 35, JUMP = 5, GRAVITY = 20;
const EYE = 1.62, CAM_DIST = 4.5, CAM_UP = 2.0;
const TURN = 2.6;          // rad/s: A/D or the stick held fully sideways
const TURN_AROUND = 7;     // rad/s: S in third person turns the player round at this rate
const CAM_FOLLOW = 6;      // 1/s: how fast the third-person camera swings in behind
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export const Player = component((ctx) => {
    const three = useThree();
    const rapier = useRapier();
    const R = rapier.rapier!, world = rapier.world!;
    const input = useActionMap(
        { jump: ['Space', 'GamepadA'], run: ['ShiftLeft', 'ShiftRight', 'GamepadLB'], view: ['KeyV', 'GamepadY'], fly: ['KeyF'], down: ['KeyC', 'ControlLeft'], wave: ['KeyG'] },
        {
            axes: {
                forward: { neg: ['KeyS', 'ArrowDown'], pos: ['KeyW', 'ArrowUp'] }, // stick read below: `invert` would flip the keys too
                strafe: { neg: ['KeyA', 'ArrowLeft'], pos: ['KeyD', 'ArrowRight'], stick: GamepadAxis.LeftX },
            },
        },
    );
    const canvas = three.gl!.domElement as HTMLCanvasElement;
    const lock = usePointerLock({ target: canvas });
    // mouse look uses pointer lock; touches look by dragging (touch/TouchControls.tsx)
    let lastPointer = 'mouse';
    const onPointer = (e: PointerEvent) => { lastPointer = e.pointerType; };
    const onClick = () => { if (lastPointer === 'mouse' && !lock.isLocked.value) lock.lock(); };
    canvas.addEventListener('pointerdown', onPointer);
    canvas.addEventListener('click', onClick);

    const mine = () => makeKullerAvatar(savedLook() ?? DEFAULT_LOOK, undefined, 0.42);
    let avatar = mine(), lookVersion = creator.version;
    let waveLeft = 0, stillFor = 0, blowLeft = 0;
    let collider: RAPIER.Collider | null = null;
    const controller = world.createCharacterController(0.03);
    controller.enableAutostep(0.45, 0.25, true);
    controller.enableSnapToGround(0.4);
    controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    controller.setApplyImpulsesToDynamicBodies(true);

    let pitch = -0.15, vy = 0, grounded = false, flying = false, saveIn = 1, jumpHeld = false;
    let camYaw = me.yaw, turnLeft = 0, backHeld = false;
    const move = new Vector3(), fwd = new Vector3(), camTarget = new Vector3();

    const spawn = () => {
        const h = heightAt(me.position.x, me.position.z);
        if (h == null) return false;
        me.position.y = h + 1.5;
        collider = world.createCollider(R.ColliderDesc.capsule(HALF, RADIUS).setTranslation(me.position.x, me.position.y + HALF + RADIUS, me.position.z));
        return true;
    };

    useFrame((_, rawDt) => {
        const dt = Math.min(rawDt, 0.05);
        if (!collider && !spawn()) return;
        if (travel.target) { // wait for the destination tiles, then drop in on the pavement
            const t = travel.target, h = heightAt(t.x, t.z);
            me.position.x = t.x; me.position.z = t.z;
            if (h == null) return;
            collider!.setTranslation({ x: t.x, y: h + HALF + RADIUS + 0.3, z: t.z });
            me.yaw = t.yaw; camYaw = t.yaw; turnLeft = 0; pitch = -0.1; vy = 0; flying = false; hud.flying = false;
            travel.target = null; travel.arrived = true;
            me.position.set(t.x, h, t.z);
        }
        hud.locked = lock.isLocked.value;
        if (lock.isLocked.value) {
            me.yaw -= lock.movement.x * 0.0022;
            pitch = Math.max(-1.4, Math.min(1.2, pitch - lock.movement.y * 0.0022));
        }
        if (touch.lookX || touch.lookY) { // a full screen-width drag turns about 180°
            const k = 3.2 / Math.max(innerWidth, 1);
            me.yaw -= touch.lookX * k;
            pitch = Math.max(-1.4, Math.min(1.2, pitch - touch.lookY * k));
            touch.lookX = 0; touch.lookY = 0;
        }
        if (input.justPressed('view') || touch.viewPressed) hud.view = hud.view === 'first' ? 'third' : 'first';
        if (input.justPressed('fly') || touch.flyPressed) { flying = !flying; vy = 0; hud.flying = flying; }
        touch.viewPressed = false; touch.flyPressed = false;

        const keysF = input.axis('forward');
        const f = keysF !== 0 ? keysF : touch.moveY || -(input.gamepad.axes[GamepadAxis.LeftY] ?? 0);
        const s = input.axis('strafe') || touch.moveX;
        const third = hud.view === 'third';
        // sideways turns the player (and so the camera behind it)
        me.yaw -= s * TURN * dt;
        // backwards: in third person turn round once per press and walk the other way
        let ahead = f;
        if (third && f < -0.3) {
            if (!backHeld) turnLeft += Math.PI;
            ahead = -f;
        }
        backHeld = third && f < -0.3;
        if (turnLeft > 0) {
            const step = Math.min(turnLeft, TURN_AROUND * dt);
            me.yaw += step; turnLeft -= step;
            if (turnLeft > 1) ahead *= 0.2; // mostly turn on the spot first
        }
        fwd.set(-Math.sin(me.yaw), 0, -Math.cos(me.yaw));
        move.set(0, 0, 0).addScaledVector(fwd, Math.max(-1, Math.min(1, ahead)));
        const run = input.isDown('run') || touch.run;
        const speed = flying ? FLY * (run ? 3 : 1) : run ? RUN : WALK;
        move.multiplyScalar(speed * dt);

        if (flying) {
            if (input.isDown('jump') || touch.jump) move.y += speed * dt;
            if (input.isDown('down') || touch.down) move.y -= speed * dt;
            const p = collider!.translation();
            const x = p.x + move.x, z = p.z + move.z;
            // never below the ground: the capsule bottom stays on or above the terrain
            const h = heightAt(x, z);
            const y = h == null ? p.y + move.y : Math.max(p.y + move.y, h + HALF + RADIUS);
            collider!.setTranslation({ x, y, z });
            grounded = false;
        } else {
            const jump = input.justPressed('jump') || (touch.jump && !jumpHeld);
            vy = grounded && jump ? JUMP : grounded ? -1 : vy - GRAVITY * dt;
            move.y = vy * dt;
            controller.computeColliderMovement(collider!, move);
            const m = controller.computedMovement();
            grounded = controller.computedGrounded();
            const p = collider!.translation();
            collider!.setTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
            // fell through a gap at a tile seam: put back on the ground
            const h = heightAt(p.x, p.z);
            if (h != null && p.y < h - 5) collider!.setTranslation({ x: p.x, y: h + 2, z: p.z });
        }

        jumpHeld = touch.jump;
        const p = collider!.translation();
        const nx = p.x, ny = p.y - HALF - RADIUS, nz = p.z;
        me.velocity.set((nx - me.position.x) / dt, (ny - me.position.y) / dt, (nz - me.position.z) / dt);
        me.position.set(nx, ny, nz);
        saveIn -= dt;
        if (saveIn <= 0) { savePosition(); saveIn = 1; }
        const horiz = Math.hypot(me.velocity.x, me.velocity.z);
        me.anim = flying ? 'fly' : horiz > 5 ? 'run' : horiz > 0.3 ? 'walk' : 'idle';
        // gestures while standing: G waves; standing still a while, you blow into your hands
        if (input.justPressed('wave')) waveLeft = WAVE_TIME;
        if (me.anim !== 'idle') { waveLeft = 0; blowLeft = 0; stillFor = 0; } else stillFor += dt;
        waveLeft = Math.max(0, waveLeft - dt);
        if (blowLeft > 0) blowLeft = Math.max(0, blowLeft - dt);
        else if (stillFor > COLD_AFTER && waveLeft === 0) { blowLeft = BLOW_TIME; stillFor = 0; }
        if (waveLeft > 0) { me.anim = 'wave'; blowLeft = 0; } else if (blowLeft > 0) me.anim = 'blow';

        if (creator.version !== lookVersion) { // the creator closed: new figure, and tell the others
            lookVersion = creator.version;
            avatar.dispose(); avatar = mine(); avatarSlot.clear(); avatarSlot.add(avatar.group);
            sendLook();
        }

        avatar.group.position.copy(me.position);
        avatar.group.rotation.y = me.yaw;
        avatar.group.visible = hud.view === 'third';
        // direction of travel relative to facing (rotation.y sense): turns into strafes, backs up
        if (avatar.group.visible) avatar.update(dt, horiz, me.anim, horiz > 0.05 ? Math.atan2(-me.velocity.x, -me.velocity.z) - me.yaw : 0);

        const cam = three.camera as PerspectiveCamera;
        // the camera swings in behind the way the player faces (and walks)
        camYaw = third ? camYaw + wrap(me.yaw - camYaw) * Math.min(1, dt * CAM_FOLLOW) : me.yaw;
        if (hud.view === 'first') {
            cam.position.set(nx, ny + EYE, nz);
            cam.rotation.set(pitch, me.yaw, 0, 'YXZ');
        } else {
            camTarget.set(nx, ny + 1.5, nz);
            const cp = Math.cos(pitch);
            cam.position.set(
                nx + Math.sin(camYaw) * CAM_DIST * cp,
                ny + CAM_UP - Math.sin(pitch) * CAM_DIST,
                nz + Math.cos(camYaw) * CAM_DIST * cp,
            );
            const ground = heightAt(cam.position.x, cam.position.z);
            if (ground != null && cam.position.y < ground + 0.4) cam.position.y = ground + 0.4;
            cam.lookAt(camTarget);
        }
    });

    ctx.onUnmounted(() => {
        canvas.removeEventListener('click', onClick);
        canvas.removeEventListener('pointerdown', onPointer);
        if (collider) world.removeCollider(collider, false);
        world.removeCharacterController(controller);
        avatar.dispose();
    });

    const avatarSlot = new Group();
    avatarSlot.add(avatar.group);
    return () => <primitive object={avatarSlot} />;
});
