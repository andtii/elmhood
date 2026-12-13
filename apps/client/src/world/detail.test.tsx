import { describe, expect, it } from 'vitest';
import { component, render } from 'sigx';
import { AsIs, type BuildingDetailProps, type Made } from './detail.ts';

describe('AsIs', () => {
    it('gives a hand-made component its very props, and its hooks', async () => {
        const gen = { id: 'w1', footprint: [[0, 0], [1, 0], [1, 1]] } as unknown as BuildingDetailProps['gen'], heightAt = () => 7;
        const got: unknown[] = [];
        let gone = 0;
        const C = component<BuildingDetailProps>((ctx) => {
            got.push(ctx.props.gen, ctx.props.gen.footprint, ctx.props.heightAt);
            ctx.onUnmounted(() => { gone++; });
            return () => <p>{ctx.props.gen.id}</p>;
        });
        const made: Made = { C: C as never, props: { gen, heightAt } };
        const root = document.createElement('div');
        render(<AsIs of={() => made} />, root);
        expect(got[0]).toBe(gen);
        expect(got[1]).toBe(gen.footprint);
        expect(got[2]).toBe(heightAt);
        expect(root.textContent).toBe('w1');
        render(null as never, root);
        expect(gone).toBe(1);
    });
});
