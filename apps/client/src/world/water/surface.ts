import { environment } from '../../sky/environment.ts';
import { windVector } from '../../sky/weather.ts';
import areas from './areas.gen.json';
import { passingWash } from './wash.ts';
import { waveAt } from './waves.ts';

// The wind in environment is already eased (including the shortest turn).
// Keep directions fixed in space. Rotate their weights instead of rotating
// world coordinates about the origin when the wind changes.
const wind = { x: 0, z: 0 };
export function lakeRoom(level: number): number {
    const area = (areas as Record<number, number>)[Math.round(level * 100)] ?? 0;
    return 0.1 + 0.9 * Math.min(1, Math.sqrt(area) / 1600);
}

export function windSurfaceAt(x: number, z: number, seconds: number, depth: number, level: number, out?: { dx: number; dz: number }): number {
    windVector(1, environment.windDirection, wind);
    const scale = lakeRoom(level);
    const h = waveAt(x, z, seconds, environment.wind, depth, out, wind);
    if (out) { out.dx *= scale; out.dz *= scale; }
    return h * scale;
}

export function surfaceAt(x: number, z: number, seconds: number, depth: number, level: number, out?: { dx: number; dz: number }): number {
    const h = windSurfaceAt(x, z, seconds, depth, level, out);
    if (out) {
        const step = 0.05;
        out.dx += (passingWash(x + step, z, depth, level) - passingWash(x - step, z, depth, level)) / (2 * step);
        out.dz += (passingWash(x, z + step, depth, level) - passingWash(x, z - step, depth, level)) / (2 * step);
    }
    return h + passingWash(x, z, depth, level);
}
