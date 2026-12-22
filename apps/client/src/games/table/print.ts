import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';
type G = CanvasRenderingContext2D;
export function print(w: number, h: number, draw: (g: G) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    draw(canvas.getContext('2d')!);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

// A studio panorama with long strip lights for readable reflections on curved metal.
export function reflections(light: string) {
    const map = print(1024, 512, g => {
        const sky = g.createLinearGradient(0, 0, 0, 512);
        ['#687ea1', '#243159', '#071024', '#253563', '#010511'].forEach((c, i) => sky.addColorStop(i / 4, c));
        g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
        for (let i = 0; i < 8; i++) {
            g.fillStyle = i % 3 ? '#ffffff' : light;
            g.fillRect(i * 128, 80 + (i % 2) * 90, 94, 29);
            g.fillRect(i * 128, 210, 8, 92);
            g.fillStyle = '#ffbf78'; g.fillRect(i * 128, 304, 70, 5);
        }
    });
    map.mapping = EquirectangularReflectionMapping;
    return map;
}

export function halo() {
    return print(128, 128, g => {
        const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        fade.addColorStop(0, '#fff'); fade.addColorStop(.15, '#ffffff94');
        fade.addColorStop(.5, '#ffffff25'); fade.addColorStop(1, '#ffffff00');
        g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
    });
}
