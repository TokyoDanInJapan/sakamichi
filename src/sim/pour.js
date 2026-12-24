/* The pour and what follows it: the stream, the cloud of fine gas it drives
   into the beer, a nitro beer's cascade, and how the head builds, settles and
   ages. The level itself is updateLevel (surface.js). */
"use strict";

/* How hard the beer is falling, 0 to 1. Only the first pour has a stream: a
   top-up is slow and needs none. */
let pourFlow = 0;
/* Where it lands: off the middle, as a glass is poured against its side */
const pourX = () => G.cx + G.topHalf * 0.26;
/* The fine gas left in the beer. cloud is how thick it is and cloudClear how
   far up from the floor the beer has cleared, 0 to 1: the smallest bubbles are
   the last to rise, so a poured beer clears from the bottom. */
let cloud = 0, cloudClear = 1;
/* The head's depth as a share of its set depth (headBand), and its age: 0
   fresh, 1 old, when its bubbles have merged and its top has sunk unevenly.
   A still page never steps these, so they start as a settled head's. */
let headNow = 1, headOld = 0, headSecs = 0;
const HEAD_AGES = 45;          /* seconds */
const HEAD_SINKS = 0.16;       /* the share of its depth an old head has lost */

const cascadeAmount = () => clamp((cfg.cascade || 0) / 100, 0, 1);
/* A share of the way to a target after dt, for a time constant tau */
const toward = (dt, tau) => 1 - Math.exp(-dt / tau);

let pourAcc = 0;
function updatePour(dt){
  if (!poured){
    const target = Math.max(0.01, targetLevel());
    /* The hand eases off towards the line */
    const want = level < target - 0.002 ? clamp((target - level) / 0.14, 0.25, 1) : 0;
    pourFlow += (want - pourFlow) * toward(dt, 0.12);
    /* The head builds with the pour and overshoots, as a real one is knocked up
       by the fall and then drops back */
    const build = 0.35 + 0.85 * clamp(level / target, 0, 1);
    if (level < 0.02) headNow = build;
    else headNow += (build - headNow) * toward(dt, 0.3);
    cloud += (1 - cloud) * toward(dt, 0.35);
    cloudClear = 0;
    headSecs = 0; headOld = 0;
    pourAcc += dt * 14 * pourFlow;
    while (pourAcc >= 1){
      pourAcc -= 1;
      splash(pourX() + rand(-0.12, 0.12) * G.topHalf, rand(0.05, 0.30) * pourFlow, G.topHalf * rand(0.2, 0.4));
      /* and it throws the odd droplet back up */
      if (Math.random() < 0.3) drops.push({
        x: pourX() + rand(-8, 8) * G.scale, y: surfaceAt(pourX()) - headBand(),
        vx: rand(-60, 60) * G.scale, vy: -rand(90, 230) * G.scale,
        r: rand(0.8, 1.7) * G.scale, foamy: false, out: false, child: true});
      if (Math.random() < 0.5) mist.push({
        x: pourX() + rand(-10, 10) * G.scale, y: surfaceAt(pourX()) - headBand() * 0.7,
        vx: rand(-60, 60) * G.scale, vy: rand(-120, -40) * G.scale,
        r: rand(0.5, 1.2) * G.scale, life: rand(0.2, 0.5)});
    }
    return;
  }
  pourFlow = pourFlow < 0.01 ? 0 : pourFlow * (1 - toward(dt, 0.10));
  /* A nitro beer takes several times as long to clear */
  cloudClear = Math.min(1, cloudClear + dt / (3.5 + 11 * cascadeAmount()));
  if (cloudClear >= 1) cloud = 0;
  headSecs += dt;
  headOld += (1 - Math.exp(-headSecs / HEAD_AGES) - headOld) * toward(dt, 1);
  headNow += (1 - HEAD_SINKS * headOld - headNow) * toward(dt, 2.2);
}

/* The next beer has come round: its head is new, and a nitro one cascades.
   Given the settings it is moving to, as cfg is still the last beer's. */
function freshBeer(to){
  headSecs = 0;
  if ((to.cascade || 0) > 0){ cloud = 1; cloudClear = 0; }
}
/* Nothing falls into a glass that is paused or put away. It still fills to the
   line, so a pour cut short this way ends as a settled pint, not a cloudy one
   with half a head. Returns whether that has just happened. */
let pourCut = false;
function stopPour(){
  pourFlow = 0;
  if (!poured){ pourCut = true; return false; }
  if (!pourCut) return false;
  pourCut = false;
  headNow = 1; cloud = 0; cloudClear = 1;
  return true;
}
