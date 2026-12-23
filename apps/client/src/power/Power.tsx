// The power lines (lines.ts) round the camera: those near in full and solid, those farther off as a few boxes with their wires, to where the haze takes them. Three
// draw calls however many there are, none where there are none; put together anew when the player has gone a bit.
import { component } from 'sigx';
import { useRapier } from '@sigx/three-rapier';
import { BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { solidMesh } from '../physics/solidMesh.ts';
import { VIEW } from '../config.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { dropCollider } from '../physics/dropCollider.ts';
import { me } from '../state.ts';
import { onRedraw } from '../world/redraw.ts';
import { PIECES, type Piece } from './lines.ts';
import { drawStand, wires } from './shapes.ts';

/** In full, and with a shadow, within so far (m); solid within; wires within: farther off one is less than a pixel. Put together anew every so far. */
const FULL = 240, SOLID = 120, WIRES = 900, AGAIN = 40;

/** A line is a pixel wide however far off it is, and a wire is not: it is let through the more the farther off it hangs. */
function thin() {
    const m = new LineBasicMaterial({ color: '#30302e', transparent: true, depthWrite: false });
    m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `gl_FragColor.a *= min( 1.0, 70.0 / vFogDepth ) * ( 1.0 - smoothstep( ${(WIRES * 0.6).toFixed(1)}, ${WIRES.toFixed(1)}, vFogDepth ) );\n#include <fog_fragment>`); };
    m.customProgramCacheKey = () => 'power wire';
    return m;
}

export const Power = component((ctx) => {
    const root = new Group(), steel = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), wire = thin(), rapier = useRapier();
    root.name = 'power lines';
    const near = new Mesh(new BufferGeometry(), steel), far = new Mesh(new BufferGeometry(), steel), lines = new LineSegments(new BufferGeometry(), wire);
    near.castShadow = near.receiveShadow = true;
    root.add(near, far, lines);
    let x = Infinity, z = Infinity, solid = '', collider = -1;
    const show = (m: Mesh | LineSegments, g: BufferGeometry | null) => { m.geometry.dispose(); m.geometry = g ?? new BufferGeometry(); m.visible = !!g; };
    const mesh = (list: readonly Piece[], full: boolean) => { if (!list.length) return null; const m = new MeshBuilder(); for (const p of list) if (!p.again) drawStand(m, p, full); return m.geometry(); };
    const make = () => {
        const off = (p: Piece) => Math.hypot(p.x - x, p.z - z), seen = PIECES.filter((p) => off(p) < VIEW + AGAIN);
        show(near, mesh(seen.filter((p) => off(p) < FULL), true));
        show(far, mesh(seen.filter((p) => off(p) >= FULL), false));
        const at: number[] = [];
        // (a wire goes from a mast far off to one near by)
        for (const p of seen) if (off(p) < WIRES) wires(p, off(p) < FULL * 1.5, at);
        show(lines, at.length ? new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)) : null);
    };
    /** Solid as the far picture has them: whoever walks into one meets its legs. */
    const makeSolid = () => {
        const by = PIECES.filter((p) => Math.abs(p.x - x) < SOLID && Math.abs(p.z - z) < SOLID), key = by.map((p) => `${p.x},${p.z}`).join(' ');
        if (key === solid) return;
        solid = key;
        dropCollider(rapier.world, collider); collider = -1;
        const m = new MeshBuilder();
        for (const p of by) if (!p.again) drawStand(m, p, false);
        const t = by.length ? m.trimesh() : null;
        if (t) collider = solidMesh(rapier.world!, rapier.rapier!, t);
    };
    // (a frame asks only how far one has gone, and once more while the physics isn't there)
    let waits = true;
    useTimedFrame('kraftledningar', () => {
        if (Math.hypot(me.position.x - x, me.position.z - z) > AGAIN) { x = me.position.x; z = me.position.z; make(); waits = true; }
        if (waits && rapier.world && rapier.rapier) { waits = false; makeSolid(); }
    });
    const stop = onRedraw(async () => { x = Infinity; });
    ctx.onUnmounted(() => { stop(); dropCollider(rapier.world, collider); for (const m of [near, far, lines]) m.geometry.dispose(); steel.dispose(); wire.dispose(); });
    return () => <primitive object={root} />;
});
