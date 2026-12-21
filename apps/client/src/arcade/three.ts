// One drawing-buffer budget for full-screen arcade games. CSS sizes the canvas.
// Keep the camera and overlay in CSS pixels even on high-density or very large displays.
import { PCFShadowMap, WebGLRenderer } from 'three';
import { DPR } from '../device.ts';

export function arcadeRenderer(canvas: HTMLCanvasElement) {
    const renderer = new WebGLRenderer({ canvas, antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    return renderer;
}

export function fitRenderer(renderer: WebGLRenderer, element: HTMLElement) {
    const w = element.clientWidth, h = element.clientHeight;
    if (!w || !h) return null;
    const scale = Math.min(devicePixelRatio, DPR[1], Math.sqrt(2_700_000 / (w * h)));
    const width = Math.max(1, Math.floor(w * scale)), height = Math.max(1, Math.floor(h * scale));
    const canvas = renderer.domElement;
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
    return { w, h };
}
