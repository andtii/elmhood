// Put into the page before anything of its own runs (programs.ts): writes down every WebGL program it makes, in `__programs`.
// Plain JavaScript: it goes to the browser as it is.
  const P = WebGL2RenderingContext.prototype, all = window.__programs = [], of = new WeakMap(), src = new WeakMap(), got = new WeakMap(), DONE = 0x91B1, now = () => performance.now(); let using = null, n = 0;
  const wrap = (k, f) => { const was = P[k]; P[k] = function (...a) { return f.call(this, (...x) => was.apply(this, x), ...a); }; };
  wrap('shaderSource', (go, s, t) => { src.set(s, t); go(s, t); });
  wrap('attachShader', (go, pr, s) => { (got.get(pr) ?? got.set(pr, []).get(pr)).push(src.get(s) ?? ''); go(pr, s); });
  wrap('linkProgram', function (go, pr) { const [v, f] = got.get(pr) ?? ['', '']; const name = (t) => /#define SHADER_NAME ([^\n]*)/.exec(t)?.[1] ?? '?', e = { n: ++n, asked: now(), ready: 0, drawn: 0, block: 0, type: /#define SHADER_TYPE ([^\n]*)/.exec(f)?.[1] ?? '?', name: name(f), v: v.length, f: f.length, defs: [...f.matchAll(/^#define ((?:USE|FLAT|DOUBLE|NO|OPAQUE|NUM|ALPHA|TOON|WX|HAS)\w*)/gm)].map((m) => m[1]).filter((d) => !/USE_FOG|USE_LOGDEPTH/.test(d)).join(' '), loops: (f.match(/\bfor\s*\(/g) ?? []).length, tex: (f.match(/\btexture\w*\s*\(/g) ?? []).length }; of.set(pr, e); all.push(e); const t = now(); go(pr); e.block += now() - t; e.gl = this; e.pr = pr; });
  const on = new WeakSet(); const poll = () => { for (const e of all) if (!e.ready && e.gl) { try { if (!on.has(e.gl)) { on.add(e.gl); e.gl.getExtension('KHR_parallel_shader_compile'); } if (P_get.call(e.gl, e.pr, DONE)) e.ready = now(); } catch { /* gone */ } } setTimeout(poll, 15); };
  const P_get = P.getProgramParameter; setTimeout(poll, 0);
  // (a question that waits for the driver: how long the page stood still)
  for (const k of ['getProgramParameter', 'getActiveUniform', 'getActiveAttrib', 'getUniformLocation', 'getProgramInfoLog']) { const was = P[k]; P[k] = function (pr, ...a) { const t = now(), r = was.call(this, pr, ...a), e = of.get(pr); if (e && a[0] !== DONE) e.block += now() - t; return r; }; }
  wrap('useProgram', (go, pr) => { using = pr ? of.get(pr) : null; go(pr); });
  for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) wrap(k, (go, ...a) => { const e = using, t = e && !e.drawn ? now() : 0; go(...a); if (t) { e.drawn = t; e.block += now() - t; } });
