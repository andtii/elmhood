import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

it('no shader asks a shadow map with textureLod: Direct3D cannot in a vertex shader, and on Windows the whole picture went white', () => {
    const src = resolve(process.cwd(), 'src'), files = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !f.includes('.test.'));
    expect(files.length).toBeGreaterThan(500);
    expect(files.filter((f) => /textureLod\w*\(\s*\w*[sS]hadowMap/.test(readFileSync(resolve(src, f), 'utf8')))).toEqual([]);
});
