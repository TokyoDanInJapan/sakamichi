// What spilt beer does (src/sim/spills.js)
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSim } from "./helpers/sim.mjs";

function slosh(hz = 60, seed = 3, cfg = {}){
  const s = loadSim({ seed });
  s.layout(1440, 900, { fill: 100, refill: 0, ...cfg });
  let strands = 0, live = 0;
  const gap = Math.round(hz * 0.4);
  s.frames(3, hz, (t, i) => {
    if (i % gap === 0) s.run(`driveFlow(${700 * ((i / gap) % 2 ? -1 : 1)}); splash(G.cx, 5, G.topHalf * 0.6);`);
    strands = Math.max(strands, s.run("strands.length"));
    live = Math.max(live, s.run("runs.filter(q => !q.done).length"));
  });
  return { s, strands, live };
}
const FINITE = `[...runs.flatMap(q => [q.th, q.h, q.r]), ...drops.flatMap(d => [d.x, d.y, d.r]),
  ...puddles.flatMap(p => [p.x, p.y, p.r]), ...footWet, ...lipWet].every(Number.isFinite)`;

test("a hard slosh throws strands, runs down the glass and gathers at the foot", () => {
  for (const hz of [60, 144]){
    const { s, strands, live } = slosh(hz);
    assert.ok(strands > 0, `${hz} Hz: no strand`);
    assert.ok(live > 2 && live <= s.run("RUN_MAX"), `${hz} Hz: ${live} running`);
    s.frames(6, hz);
    assert.equal(s.run("strands.length"), 0, "every strand must break up");
    assert.ok(s.run("Math.max(...footWet)") > 1, `${hz} Hz: nothing reached the foot`);
    assert.ok(s.run(FINITE));
  }
});

test("no trickle stops just short of the foot", () => {
  let reached = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]){
    const { s } = slosh(60, seed);
    s.frames(8, 60, () => {
      const gaps = JSON.parse(s.run("JSON.stringify(runs.filter(q => q.done).map(q => (G.bottom - filmEnd(q)) / G.scale))"));
      for (const g of gaps) assert.ok(g === 0 || g >= 24, `seed ${seed}: a film ends ${g} above the foot`);
      reached += gaps.filter(g => g === 0).length;
    });
  }
  assert.ok(reached > 0, "nothing reached the foot");
});

test("a trickle gathers and loses speed gradually, and never stops and starts", () => {
  const { s } = slosh();
  s.run("var __was = new Map(), __stops = 0, __seen = 0, __jerk = 0, __end = 0");
  s.frames(8, 60, () => s.run(`for (const q of runs){
    const was = __was.get(q);
    if (was && !was.done && !was.foot){
      if (q.done && !q.foot && runs.every(o => o === q || Math.abs(o.h - q.h) > 20 * G.scale)) __end = Math.max(__end, was.vy / G.scale);
      if (!q.done && !q.foot && was.h > q.top){
        __seen++;
        if (q.h <= was.h) __stops++;
        __jerk = Math.max(__jerk, Math.abs(q.vy - was.vy) / G.scale);
      }
    }
    __was.set(q, {h: q.h, vy: q.vy, done: q.done, foot: q.foot});
  }`));
  assert.ok(s.run("__seen") > 100, "nothing was running");
  assert.equal(s.run("__stops"), 0, "stopped partway and set off again");
  assert.ok(s.run("__jerk") < 20, `speed jumped by ${s.run("__jerk")} px/s in a frame`);
  assert.ok(s.run("__end") < 6, `stopped dead from ${s.run("__end")} px/s`);
});

test("a spill dries up and leaves nothing behind", () => {
  const { s } = slosh();
  s.frames(130, 20);
  assert.deepEqual(JSON.parse(s.run("JSON.stringify([runs.length, hangs.length, splats.length, dents.length, drops.length, footAny, puddles.filter(p => p.kind !== 'water').length])")),
    [0, 0, 0, 0, 0, false, 0]);
});

test("a glass left alone spills nothing", () => {
  const s = loadSim({ seed: 3 });
  s.layout(1440, 900, { fill: 70 });
  s.frames(10, 60);
  assert.equal(s.run("runs.length + strands.length + hangs.length"), 0);
  assert.equal(s.run("footAny"), false);
});

test("puddles of a kind that touch become one, and keep their area", () => {
  const s = loadSim({ seed: 3 });
  s.layout(1440, 900, { condensation: 0 });
  s.run(`addPuddle(200, G.bottom, 5, "beer"); addPuddle(204, G.bottom, 4, "beer"); addPuddle(203, G.bottom, 4, "foam");
         var __a = puddles[0].rt ** 2 + puddles[1].rt ** 2`);
  s.frames(2, 60);
  assert.equal(s.run("puddles.filter(p => p.kind === 'beer').length"), 1);
  assert.equal(s.run("puddles.filter(p => p.kind === 'foam').length"), 1);
  assert.ok(Math.abs(s.run("puddles.find(p => p.kind === 'beer').rt ** 2") / s.run("__a") - 1) < 1e-6);
});

test("a droplet thrown by a landing throws none of its own", () => {
  const s = loadSim({ seed: 3 });
  s.layout();
  s.run("drops.push({x: 100, y: G.bottom, vx: 0, vy: 900 * G.scale, r: 5 * G.scale, near: 1, dz: 0, out: true, foamy: false, child: true})");
  s.frames(0.1, 60);
  assert.equal(s.run("drops.length + splats.length"), 0);
});

test("a card or a resize lets go of what was in the air", () => {
  const { s } = slosh();
  s.run("throwStrand(0, 200, 40)");
  s.run("idleGlass(1 / 60)");
  assert.equal(s.run("strands.length + splats.length + dents.length + hangs.length + drops.length"), 0);
  s.run("remesh(true)");
  assert.equal(s.run("runs.length + (footAny ? 1 : 0)"), 0);
});
