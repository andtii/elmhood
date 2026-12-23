// Makes one day of the refuse truck (plan.ts) while the game goes on; asked by state.ts, which then ends it.
import { planOf, type Ask } from './plan.ts';

const scope = self as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(m: unknown): void };
scope.onmessage = ({ data }) => scope.postMessage(planOf(data));
