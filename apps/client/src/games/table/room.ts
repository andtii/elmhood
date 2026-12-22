import { MeshStandardMaterial, RepeatWrapping, type WebGLRenderer, type Scene, type Camera } from 'three';
import { renderView } from '../../world/renderView.ts';
import { print } from './print.ts';

// Swap only the final town pass. Keep the existing context, pixel budget,
// frame clock, environment captures and any probe installed before play.
export function showRoom(gl: WebGLRenderer, town: Scene, room: Scene, view?: Camera, exposure?: number) {
    return renderView(gl, 'view', render => (scene, camera) => {
        if (scene !== town) return render.call(gl, scene, camera);
        if (exposure === undefined) return render.call(gl, room, view ?? camera);
        const previous = gl.toneMappingExposure;
        gl.toneMappingExposure = exposure;
        try {
            render.call(gl, room, view ?? camera);
        } finally {
            gl.toneMappingExposure = previous;
        }
    });
}

export function timber(base: string) {
    const map = print(512, 128, g => {
        g.fillStyle = base;
        g.fillRect(0, 0, 512, 128);
        for (let i = 0; i < 310; i++) {
            g.strokeStyle = i % 3 ? '#1e080314' : '#ffc77b31';
            g.beginPath();
            for (let x = 0; x <= 512; x += 4) {
                const a = x * Math.PI / 256;
                g.lineTo(x, i * .43 + 3 * Math.sin(a + i * .07) + Math.cos(4 * a + i * .27));
            }
            g.stroke();
        }
    });
    map.wrapS = map.wrapT = RepeatWrapping;
    return new MeshStandardMaterial({ map, roughness: .36 });
}
