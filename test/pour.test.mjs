// The pour and what follows it (src/sim/pour.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./helpers/sim.mjs";

function poured(hz, cfg = {}){
  const s = loadSim({ seed: 4 });
  s.set(cfg);
  s.layoutEmpty();
  s.run("poured = false");
  let peak = 0, flow = 0, t = 0;
  while (!s.run("poured") && t < 10){
    s.frame(1 / hz); t += 1 / hz;
    peak = Math.max(peak, s.run("headNow")); flow = Math.max(flow, s.run("pourFlow"));
  }
  return { s, t, peak, flow };
}

test("the head builds past its depth in the pour and settles back", () => {
  const { s, peak, flow } = poured(60);
  assert.ok(flow > 0.9, `the stream reached ${flow}`);
  assert.ok(peak > 1.02, `the head peaked at ${peak}`);
  s.frames(8, 60);
  assert.equal(s.run("pourFlow"), 0, "the stream must stop");
  assert.equal(s.run("cloud"), 0, "the beer must clear");
  const head = s.run("headNow");
  assert.ok(head > 0.9 && head < 1.01, `the head settled at ${head}`);
  const st = s.state();
  assert.ok(st.finite && Math.abs(st.level - st.target) < 0.002, `level ${st.level}, target ${st.target}`);
});

test("the pour runs the same at 60 and 144 Hz", () => {
  const a = poured(60), b = poured(144);
  assert.ok(Math.abs(a.t - b.t) < 0.1, `${a.t} s against ${b.t} s`);
  assert.ok(Math.abs(a.peak - b.peak) < 0.02, `${a.peak} against ${b.peak}`);
  for (const r of [a, b]) r.s.frames(2, r === a ? 60 : 144);
  assert.ok(Math.abs(a.s.run("cloudClear") - b.s.run("cloudClear")) < 0.03);
});

test("a nitro beer takes longer to clear than another", () => {
  const clear = cascade => { const { s } = poured(60, { cascade }); s.frames(2, 60); return s.run("cloudClear"); };
  assert.ok(clear(80) < clear(0) * 0.5);
});

test("an old head sinks, and a new beer brings it back without a jump", () => {
  const s = loadSim({ seed: 4 });
  s.layout();
  s.run("headSecs = 200");
  s.frames(12, 60);
  const old = s.run("headNow");
  assert.ok(old < 0.9 && old > 0.8, `an old head stands at ${old}`);
  s.run("freshBeer({})");
  s.frame(1 / 60);
  assert.ok(Math.abs(s.run("headNow") - old) < 0.01, "it must not jump");
  s.frames(12, 60);
  assert.ok(s.run("headNow") > 0.94);
});

test("bubbles that cling to the wall stay put until they let go", () => {
  const s = loadSim({ seed: 4 });
  s.layout();
  s.frames(4, 60);
  s.run("var __b = bubbles.find(b => b.hold > 0.5), __y = __b.y");
  s.frames(0.4, 60);
  assert.equal(s.run("__b.y - __y"), 0);
  s.run("__b.hold = 0.01");
  s.frames(0.5, 60);
  assert.ok(s.run("__b.y - __y") < -5, "it must rise once it lets go");
});
