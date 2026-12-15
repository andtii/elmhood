// Does playwright-core's headless Chromium start here, draw WebGL and write text? Exit 0 when it does. CI asks
// before it installs anything (ci-browser.sh): a missing system library shows as a browser that won't start.
import { chromium } from 'playwright-core';

try {
    const b = await chromium.launch({ timeout: 20_000, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
    const page = await b.newPage();
    const got = await page.evaluate(() => {
        const c = document.createElement('canvas').getContext('2d')!;
        return { webgl: !!document.createElement('canvas').getContext('webgl2'), text: c.measureText('Älmhult').width };
    });
    await b.close();
    if (!got.webgl || !(got.text > 0)) throw new Error(`it starts, but WebGL 2 is ${got.webgl ? 'there' : 'missing'} and "Älmhult" is ${got.text} px wide`);
    console.log(`headless Chromium ${b.version()} starts`);
} catch (e) {
    console.log(`headless Chromium does not start: ${(e as Error).message.split('\n').slice(0, 12).join('\n')}`);
    process.exit(1);
}
