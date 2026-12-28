/* What spilt beer does once it is out: the strands a slosh throws, the crown
   where a drop lands, beer gathering on the lip and running down the outside of
   the glass, the drop left hanging, and the ring that collects round the foot.
   The marks on the bar themselves are puddles (particles.js). Everything here is
   drawn by splash.js, for both renderers. */
"use strict";

/* Angles round the glass are as everywhere else: 0 faces the eye, sin is across
   and cos is towards you. The lip and the foot are each cut into this many
   parts. */
const ROUND = 36;
const roundAt = th => ((Math.round(th / TAU * ROUND) % ROUND) + ROUND) % ROUND;
const lipY = () => G.top + G.topHalf * G.ryTop;

let strands = [];            /* beer thrown in one piece, not yet broken into drops */
let splats = [];             /* crowns on the bar, over in a fifth of a second */
let dents = [];              /* where something fell into the head or the beer */
let runs = [];               /* trickles on the wall, and the wet they leave */
let hangs = [];              /* drops swelling under the lip */
const lipWet = new Float32Array(ROUND);    /* beer waiting on the lip */
const footWet = new Float32Array(ROUND);   /* how far the ring reaches, house px */
let footAny = false;
let sinceSpill = 9, strandWait = 0;

/* In the air or still going into something: let go when a card comes */
function clearFlying(){ strands.length = 0; splats.length = 0; dents.length = 0; hangs.length = 0; }
function clearSpills(){
  clearFlying();
  runs.length = 0; lipWet.fill(0); footWet.fill(0); footAny = false;
}

/* ---- Strands -------------------------------------------------------------- */
const STRAND_MAX = 6;
/* Beer thrown off the lip about angle th, or up out of the beer if from is given.
   A row of beads joined by necks, each a little faster or slower than the last,
   so it stretches as it goes. */
function throwStrand(th, up, out, from){
  if (strands.length >= STRAND_MAX) return;
  const n = 5 + Math.floor(Math.random() * 4), k = G.scale;
  const hw = Math.max(1, innerHalfAt(G.inTop)), ry = ryAt(G.inTop) * hw;
  const wide = rand(0.22, 0.42), lean = rand(-0.3, 0.3), big = Math.floor(rand(1, n - 1));
  const nodes = [];
  for (let i = 0; i < n; i++){
    const u = i / (n - 1) * 2 - 1, a = th + u * wide;
    const across = Math.sin(a), deep = Math.cos(a), arch = 1 - 0.45 * u * u;
    nodes.push({
      x: from ? from.x + u * 24 * k : G.cx + hw * across,
      y: from ? from.y : G.inTop + ry * deep,
      vx: from ? u * rand(70, 130) * k : across * out * rand(0.8, 1.2) + u * 26 * k,
      vy: -up * arch * (1 + lean * u) * rand(0.9, 1.1),
      near: from ? 0 : deep, dz: from ? 0 : deep * rand(0.9, 1.8),
      r: (i === big ? rand(3.4, 5.0) : rand(1.6, 2.8)) * k,
      cut: false                         /* whether its neck to the next has gone */
    });
  }
  strands.push({nodes, out: !from, age: 0, lasts: rand(0.16, 0.34),
                gap: Math.max(4 * k, Math.hypot(nodes[1].x - nodes[0].x, nodes[1].y - nodes[0].y))});
}
function freeNode(s, n){
  drops.push({x: n.x, y: n.y, vx: n.vx, vy: n.vy, r: n.r, near: n.near, dz: n.dz, foamy: false, out: s.out});
}
function updateStrands(dt){
  for (const s of strands){
    s.age += dt;
    const ns = s.nodes;
    for (const n of ns){
      n.vy += 1150 * G.scale * dt;
      n.x += n.vx * dt; n.y += n.vy * dt;
      if (n.dz){
        n.near += n.dz * dt;
        n.y += n.dz * ryAt(n.y) * Math.max(1, innerHalfAt(n.y)) * dt * 1.5;
      }
    }
    for (let i = 0; i < ns.length - 1; i++){
      const a = ns[i], b = ns[i + 1];
      if (a.cut) continue;
      const far = Math.hypot(b.x - a.x, b.y - a.y);
      /* the beer's own skin draws them together while the neck holds */
      const pull = Math.min(1, dt * 1.6);
      const mx = (b.vx - a.vx) * 0.5 * pull, my = (b.vy - a.vy) * 0.5 * pull;
      a.vx += mx; a.vy += my; b.vx -= mx; b.vy -= my;
      if (far > s.gap * 1.6 + (a.r + b.r) * 2.6 || s.age > s.lasts * (0.7 + 0.6 * ((i * 0.618) % 1))){
        a.cut = true;
        /* a neck that parts leaves a bead of its own behind */
        if (Math.random() < 0.6) freeNode(s, {
          x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vx: (a.vx + b.vx) / 2 + rand(-12, 12) * G.scale,
          vy: (a.vy + b.vy) / 2, r: rand(0.7, 1.2) * G.scale, near: (a.near + b.near) / 2, dz: (a.dz + b.dz) / 2});
      }
    }
    if (ns.every((n, i) => n.cut || i === ns.length - 1)){
      for (const n of ns) freeNode(s, n);
      s.gone = true;
    }
  }
  sweep(strands);
}

/* ---- Landing --------------------------------------------------------------- */
const SPLAT_MAX = 24, DENT_MAX = 16;
/* On the bar: a crown and a few droplets, more of both the harder it lands. A
   droplet does not throw droplets. */
function landOnBar(d, bar){
  const k = G.scale, r = Math.min(6 * k, d.r * dropScale(d));
  const hard = clamp((d.vy / k - 180) / 700, 0, 1) * clamp(r / (3 * k), 0.3, 1.3);
  const near = d.near == null ? 1 : d.near;
  if (!d.child && !d.foamy && hard > 0.08){
    if (splats.length < SPLAT_MAX && near >= 0)
      splats.push({x: d.x, y: bar, r: r * (1.2 + 1.3 * hard), up: r * 1.9 * hard, t: 0,
                   lasts: 0.14 + 0.10 * hard, ph: Math.random() * TAU});
    const n = Math.min(7, Math.round(rand(1, 7) * hard));
    for (let i = 0; i < n; i++){
      const a = Math.random() * TAU, v = rand(40, 130) * k * (0.5 + hard);
      drops.push({x: d.x, y: bar - 1, vx: Math.cos(a) * v, vy: -rand(70, 210) * k * (0.4 + 0.6 * hard),
                  r: d.r * rand(0.16, 0.36), near, dz: Math.sin(a) * rand(0.2, 0.9),
                  foamy: false, out: true, child: true});
    }
  }
  /* What lands against the foot joins the ring round it */
  const hw = Math.max(1, G.botHalf), ry = Math.max(1, baseBulge());
  const qx = (d.x - G.cx) / hw, qy = (bar - G.bottom) / ry, q = Math.hypot(qx, qy);
  if (!d.foamy && q < 1 + 12 * k / hw) wetFoot(Math.atan2(qx, qy), r * r / (k * k) * 0.35);
}
/* The far or near half of the head's top a drop falls towards, once it has one */
function landingY(d){
  if (d.v == null) d.v = rand(-0.7, 0.7);
  return surfaceAt(d.x) + d.v * ellipseDy(d.x) - (foam.length ? headBand() : 0);
}
/* In the glass: the surface is pushed, a dent is left, and now and then a droplet
   comes back up out of it */
function landInGlass(d, y){
  const k = G.scale, r = d.r / k;
  splash(d.x, 0.5 + r * 0.16, 18 + d.r * 4);
  if (dents.length >= DENT_MAX) dents.shift();
  const foamy = foam.length > 0 && headBand() > 3 * k;
  dents.push({x: d.x, v: d.v, r: d.r * (foamy ? 1.9 : 1.5), foamy, t: 0, lasts: foamy ? rand(0.8, 1.5) : 0.7});
  if (!d.child && r > 1.5 && d.vy > 170 * k && Math.random() < 0.45)
    drops.push({x: d.x, y: y - 1, vx: rand(-26, 26) * k, vy: -rand(0.28, 0.46) * d.vy,
                r: d.r * rand(0.35, 0.55), foamy: false, out: false, child: true});
}

/* ---- The lip ---------------------------------------------------------------- */
const RUN_MAX = 12;          /* running at once; what comes after feeds these */
const FILM_MAX = 28;         /* and with the wet the finished ones have left */
/* Beer has gone over at th. It is counted in hundredths of a house pixel off the
   whole glass, so a light slop is some tens. */
function wetLip(th, amount){
  const i = roundAt(th);
  lipWet[i] = Math.min(60, lipWet[i] + amount);
  sinceSpill = 0;
}
function startRun(th, much){
  const r = clamp(1.5 + Math.sqrt(much) * 0.36, 1.8, 4.4);
  let live = 0, close = null, gap = 0.16;
  for (const q of runs){
    if (q.done) continue;
    live++;
    const a = Math.abs(q.th - th);
    if (a < gap || live >= RUN_MAX && !close){ gap = Math.min(gap, a); close = q; }
  }
  if (close){ close.r = Math.min(5, Math.cbrt(close.r ** 3 + r ** 3)); return; }
  if (runs.length >= FILM_MAX){
    const i = runs.findIndex(q => q.done);
    if (i < 0) return;
    runs.splice(i, 1);
  }
  const top = lipY();
  runs.push({th, top, h: top, r, vy: 0, lean: 0, hold: rand(0.05, 0.35), drag: 0, slow: rand(0.7, 1.3),
             pts: [th], wob: Math.random() * TAU, foot: false, done: false, wet: 1});
}
function updateLip(dt){
  sinceSpill += dt;
  for (let i = 0; i < ROUND; i++){
    const w = lipWet[i];
    if (w <= 0) continue;
    const th = (i > ROUND / 2 ? i - ROUND : i) / ROUND * TAU + rand(-0.07, 0.07);
    if (w > 12 && Math.random() < 1 - Math.exp(-5 * dt)){
      startRun(th, w); lipWet[i] = rand(0, 7);
    } else if (w > 2.5 && w <= 12 && sinceSpill > 0.8 && Math.random() < 1 - Math.exp(-0.7 * dt)){
      /* what is left gathers into one drop. The glass narrows below the lip, so it
         hangs clear of the wall and falls to the bar. */
      if (Math.cos(th) > 0.1 && hangs.length < 4) hangs.push({th, r: rand(1.7, 2.9), t: 0, lasts: rand(1.1, 2.2)});
      lipWet[i] = 0;
    } else lipWet[i] = w < 0.2 ? 0 : w * Math.exp(-dt / 7);
  }
  for (const h of hangs){
    h.t += dt / h.lasts;
    if (h.t < 1) continue;
    const [x, y, c] = onWall(halfAt(lipY()), lipY(), h.th);
    drops.push({x, y: y + h.r * 2.4 * G.scale, vx: 0, vy: 20 * G.scale, r: h.r * G.scale, near: c, dz: 0,
                foamy: false, out: true});
    h.gone = true;
  }
  sweep(hangs);
}

/* ---- Trickles ---------------------------------------------------------------- */
const RUN_STEP = 10;         /* house px between the points of a trail */
const FILM_DRIES = 9;        /* seconds */
const SPENT = 1.1;           /* house px: a bead this small has no more to give */
const trailAt = (q, h) => {
  const i = Math.round((h - q.top) / (RUN_STEP * G.scale));
  return i >= 0 && i < q.pts.length ? q.pts[i] : null;
};
/* One that has come this close to the foot always gets there: stopped just short,
   its film would end in a gap above the bar. */
const nearFoot = h => G.bottom - h < 24 * G.scale;
/* Where the film of a trickle ends. At the foot the bead rests on the edge, so its
   middle is a little up the glass, but the film goes all the way down. */
const filmEnd = q => q.foot ? G.bottom : q.h;
function updateRuns(dt){
  const k = G.scale;
  for (const q of runs){
    if (q.done){ q.wet -= dt / FILM_DRIES; if (q.wet <= 0) q.gone = true; continue; }
    if (q.hold > 0){
      q.hold -= dt;
      if (q.hold > 0) continue;
      if (q.foot){ wetFoot(q.th, q.r * q.r * 0.8); q.done = true; continue; }
    }
    /* Wet glass is easy going: it turns into a trail it comes near and runs on
       down that, and two that meet are one. */
    const half = Math.max(1, halfAt(q.h));
    let ease = 1;
    for (const o of runs){
      if (o === q || o.gone) continue;
      const t = trailAt(o, q.h);
      if (t == null || Math.abs(t - q.th) * half > 8 * k) continue;
      /* no faster across than down, or it takes the corner square */
      const over = q.vy * dt / half * 0.55;
      q.th += clamp((t - q.th) * toward(dt, 0.25), -over, over);
      ease = 1.6;
      if (!o.done && !nearFoot(Math.max(o.h, q.h)) && Math.abs(o.h - q.h) < (o.r + q.r) * k * 1.2){
        q.r = Math.min(5.5, Math.cbrt(q.r ** 3 + o.r ** 3));
        o.done = true;
      }
    }
    /* A small one catches on the glass now and then and drops to a crawl, and one
       nearly spent slows to nothing. It has weight, so it gathers and loses speed
       gradually and never stops dead. */
    if (q.drag > 0) q.drag -= dt;
    else if (q.r < 3.4 && Math.random() < 1 - Math.exp(-(3.6 - q.r) * 0.35 * dt)) q.drag = rand(0.5, 1.3);
    const left = nearFoot(q.h) ? 1 : clamp((q.r - SPENT) / 0.25, 0, 1);
    const top = (24 + 9 * q.r * q.r) * k * q.slow * ease * (q.drag > 0 ? 0.2 : 1) * left;
    q.vy += (top - q.vy) * toward(dt, 0.45);
    const step = q.vy * dt;
    q.h += step;
    q.lean = clamp(q.lean * Math.exp(-dt * 2.2) + rand(-1, 1) * Math.sqrt(dt) * 0.55, -0.28, 0.28);
    q.th += q.lean * step / half;
    /* the film it leaves is beer it no longer has */
    q.r -= step / k * 0.0042;
    while (q.pts.length * RUN_STEP * k <= q.h - q.top) q.pts.push(q.th);
    for (const d of dew){
      if (d.gone || Math.abs(d.h - q.h) > (q.r + 2) * k + d.r) continue;
      if (Math.abs(d.th - q.th) * half < (q.r + 1) * k + d.r) d.gone = true;
    }
    if (q.r < SPENT + 0.25 && q.vy < 2.5 * k && !nearFoot(q.h)) q.done = true;   /* spent, partway down */
    else if (q.h >= G.bottom - q.r * k){
      q.h = G.bottom - q.r * k; q.foot = true; q.vy = 0; q.hold = rand(0.2, 0.5);   /* swells on the edge */
    }
  }
  sweep(runs); sweep(dew);
}

/* ---- The ring round the foot --------------------------------------------------- */
function wetFoot(th, amount){
  const i = roundAt(th);
  for (let j = -2; j <= 2; j++){
    const n = (i + j + ROUND) % ROUND;
    footWet[n] = Math.min(15, footWet[n] + amount * [0.6, 0.4, 0.15][Math.abs(j)]);
  }
  footAny = true;
}
const footWas = new Float32Array(ROUND);
function updateFoot(dt){
  if (!footAny) return;
  footWas.set(footWet);
  footAny = false;
  const flow = Math.min(0.25, dt * 0.7);
  for (let i = 0; i < ROUND; i++){
    const a = footWas[(i + 1) % ROUND], b = footWas[(i + ROUND - 1) % ROUND];
    footWet[i] = Math.max(0, footWas[i] + (a + b - 2 * footWas[i]) * flow - dt * 0.16);
    if (footWet[i] > 0) footAny = true;
  }
}

function updateSpills(dt){
  strandWait -= dt;
  updateStrands(dt);
  updateLip(dt);
  updateRuns(dt);
  updateFoot(dt);
  for (const s of splats){ s.t += dt / s.lasts; if (s.t >= 1) s.gone = true; }
  for (const d of dents){ d.t += dt / d.lasts; if (d.t >= 1) d.gone = true; }
  sweep(splats); sweep(dents);
}
