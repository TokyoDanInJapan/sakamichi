/* paintSplash: what has left the glass towards the eye, drawn in Canvas 2D on
   the sheet that lies over the beer card. Both renderers call it at the end of
   a frame. Inlined after the simulation, whose drops, mist and puddles it
   draws. */
"use strict";

/* What has left the glass towards the eye, painted on a sheet over the card, so
   a splash passes in front of it. The sheet cannot be the whole picture
   stacked over the card, as both renderers lay the room and bar across the
   entire frame and that would hide the card. Drops thrown to the back belong
   behind the glass and are painted there. The two colours are handed in
   because the renderers hold their palettes differently (canvas colours or
   shader numbers). */
/* Beer in the air is a lens: see-through, dark at the edge, with the light it
   gathers low down and a glint above. Foam is matt and has no one shape. Both are
   painted once for a palette and stamped, stretched along the way they go. */
const STAMP = 48;
let stamps = null, stampKey = "";
function buildStamps(foamCol, beerCol, thinCol){
  const make = paint => {
    const c = document.createElement("canvas");
    c.width = c.height = STAMP * 2;
    const g = c.getContext("2d");
    g.translate(STAMP, STAMP); g.scale(STAMP * 0.94, STAMP * 0.94);
    paint(g);
    return c;
  };
  const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const shade = (g, x, y, r0, r1, stops) => {
    const f = g.createRadialGradient(x, y, r0, x, y, r1);
    for (const [t, c] of stops) f.addColorStop(t, c);
    g.fillStyle = f; g.fill();
  };
  const beer = make(g => {
    disc(g, 0, 0, 1); g.clip();
    g.globalAlpha = 0.62; g.fillStyle = thinCol; g.fill();
    g.globalAlpha = 0.45; g.fillStyle = beerCol; g.fill();
    g.globalAlpha = 1;
    disc(g, 0, 0, 1);
    shade(g, 0, -0.10, 0.55, 1.08, [[0, "rgba(20,8,0,0)"], [0.7, "rgba(20,8,0,.16)"], [1, "rgba(20,8,0,.55)"]]);
    disc(g, 0, 0, 1);
    shade(g, 0.12, 0.50, 0, 0.62, [[0, "rgba(255,248,225,.80)"], [0.5, "rgba(255,240,200,.30)"], [1, "rgba(255,240,200,0)"]]);
    disc(g, 0, 0, 1);
    shade(g, -0.30, -0.42, 0, 0.30, [[0, "rgba(255,255,255,.95)"], [0.45, "rgba(255,255,255,.75)"], [1, "rgba(255,255,255,0)"]]);
  });
  const foams = [1, 2, 3].map(n => make(g => {
    const lump = (k, r) => { const a = k * 2.4 + n; const q = r * (0.55 + 0.75 * ((k * 0.618 + n * 0.29) % 1)); return [Math.cos(a) * q, Math.sin(a) * q * 0.85]; };
    g.fillStyle = foamCol;
    disc(g, 0, 0, 0.52); g.fill();
    for (let k = 0; k < 9; k++){ const [x, y] = lump(k, 0.48); disc(g, x, y, 0.24 + 0.20 * ((k * 0.618 * n) % 1)); g.fill(); }
    g.globalCompositeOperation = "source-atop";
    disc(g, 0, 0, 1);
    shade(g, -0.25, -0.35, 0.3, 1.25, [[0, "rgba(60,35,10,0)"], [1, "rgba(80,50,15,.22)"]]);
    g.lineWidth = 0.05; g.strokeStyle = "rgba(90,60,25,.13)";
    for (let k = 0; k < 8; k++){ const [x, y] = lump(k + 0.5, 0.42); disc(g, x, y, 0.14 + 0.10 * ((k * 0.37 * n) % 1)); g.stroke(); }
  }));
  stamps = {beer, foams};
}
/* One drop at x, y, stretched by the speed it has. The glint stays at the top
   whichever way it is going. */
function stampDrop(ctx, x, y, r, vx, vy, foamy, alpha = 1){
  if (!stamps) return;
  const v = Math.hypot(vx, vy), long = foamy ? 1 : 1 + clamp(v / (1000 * G.scale), 0, 0.7);
  const a = foamy || v < 1 ? 0 : Math.atan2(vy, vx);
  const cv = foamy ? stamps.foams[Math.abs(Math.round(r * 97)) % 3] : stamps.beer;
  const s = Math.max(r, 0.8);
  /* too small for its stretch to show */
  if (s < 1.7 * G.scale){ ctx.globalAlpha = alpha; ctx.drawImage(cv, x - s, y - s, s * 2, s * 2); return; }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(a); ctx.scale(long, 1 / Math.sqrt(long)); ctx.rotate(-a);
  ctx.drawImage(cv, -s, -s, s * 2, s * 2);
  ctx.restore();
}
function paintDrop(ctx, d){ stampDrop(ctx, d.x, d.y, d.r * dropScale(d), d.vx, d.vy, d.foamy); }

/* Beer lying on the bar. A film soaks up the light the wood would have thrown
   back, so the wood is darker and richer through it, and its skin has the light of
   the room on it, most at the far side, with a bright edge where it curves down. */
function paintWet(ctx, path, x, y, r, beerCol, dark, k){
  ctx.globalAlpha = 0.34 * k; ctx.fillStyle = "rgb(18,8,2)"; ctx.fill(path);
  ctx.globalAlpha = 0.30 * k; ctx.fillStyle = beerCol; ctx.fill(path);
  if (r < 4 * G.scale) return;               /* too small to show what is on its skin */
  const sq = barSquash(), g = ctx.createLinearGradient(0, y - r * sq, 0, y + r * sq);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.65, "rgba(255,255,255,.12)"); g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = (dark ? 0.10 : 0.24) * k; ctx.fillStyle = g; ctx.fill(path);
  const e = ctx.createLinearGradient(0, y - r * sq, 0, y + r * sq);
  e.addColorStop(0, "rgba(255,255,255,.35)"); e.addColorStop(0.45, "rgba(255,255,255,.08)"); e.addColorStop(1, "rgba(255,246,225,1)");
  /* a small mark is thinner, so it shows less of an edge */
  ctx.globalAlpha = (dark ? 0.30 : 0.38) * k * clamp(r / (14 * G.scale), 0.25, 1); ctx.strokeStyle = e;
  ctx.lineWidth = Math.max(0.6, 0.9 * G.scale); ctx.stroke(path);
}

function paintPuddles(ctx, foamCol, beerCol, dark){
  const hw = Math.max(1, G.botHalf), ry = Math.max(1, baseBulge()), sq = barSquash();
  /* Clipped to outside the glass's footprint, as the glass stands on the same bar
     in front of them */
  const outside = new Path2D();
  outside.rect(0, 0, W, H);
  outside.ellipse(G.cx, G.bottom, hw, ry, 0, 0, TAU);
  ctx.save();
  ctx.clip(outside, "evenodd");
  if (footAny){
    const ring = new Path2D(), STEP = ROUND * 2;
    let most = 0;
    for (let i = 0; i <= STEP; i++){
      const a = i / STEP * TAU, j = i >> 1;
      const w0 = footWet[j % ROUND], w = i & 1 ? (w0 + footWet[(j + 1) % ROUND]) / 2 : w0;
      most = Math.max(most, w);
      /* pulled in under the glass where there is none, so its edge is not drawn */
      const out = w > 0.05 ? w * G.scale * (1 + 0.18 * Math.sin(a * 5 + 1)) : -3;
      const x = G.cx + (hw + out) * Math.sin(a), y = G.bottom + (ry + out * Math.max(sq, 0.3)) * Math.cos(a);
      if (i) ring.lineTo(x, y); else ring.moveTo(x, y);
    }
    ring.closePath();
    paintWet(ctx, ring, G.cx, G.bottom, hw + most * G.scale, beerCol, dark, clamp(most / 2.5, 0, 1));
  }
  for (const p of puddles){
    /* It holds, then draws in from its edge over the last seconds */
    const left = clamp(p.life / 4, 0, 1), r = p.r * (0.45 + 0.55 * Math.sqrt(left));
    const path = new Path2D(), STEP = r < 6 * G.scale ? 10 : 20;
    for (let i = 0; i < STEP; i++){
      const a = i / STEP * TAU;
      const rr = r * (1 + p.a1 * Math.sin(a * 2 + p.p1) + p.a2 * Math.sin(a * 3 + p.p2));
      const x = p.x + rr * Math.cos(a), y = p.y + rr * sq * Math.sin(a);
      if (i) path.lineTo(x, y); else path.moveTo(x, y);
    }
    path.closePath();
    if (p.kind === "beer") paintWet(ctx, path, p.x, p.y, r, beerCol, dark, left);
    else if (p.kind === "foam"){
      const share = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = 0.16 * left; ctx.fillStyle = "rgb(18,8,2)"; ctx.fill(path);
      ctx.globalAlpha = (0.10 + 0.38 * share * share) * left; ctx.fillStyle = foamCol; ctx.fill(path);
      ctx.strokeStyle = foamCol; ctx.lineWidth = Math.max(0.5, 0.7 * G.scale);
      for (const [a, q, s, pop] of p.froth){
        if (share < pop) continue;
        ctx.globalAlpha = 0.75 * left;
        ctx.beginPath();
        ctx.ellipse(p.x + r * q * Math.cos(a), p.y + r * q * sq * Math.sin(a), r * s, r * s * Math.max(sq, 0.55), 0, 0, TAU);
        ctx.stroke();
      }
    } else {
      /* Water is only the light it catches, so it has an outline */
      ctx.globalAlpha = left * 0.13; ctx.fillStyle = "#fff"; ctx.fill(path);
      ctx.globalAlpha = left * 0.20; ctx.strokeStyle = "#fff";
      ctx.lineWidth = Math.max(0.5, r * 0.07); ctx.stroke(path);
    }
  }
  ctx.restore();
}

/* Trickles: a film with a dark side and a lit one, thickest behind the bead that
   leads it, and drying from the top */
function paintRuns(ctx, thinCol, dry){
  const k = G.scale, light = Math.cos(cfg.lightAngle * Math.PI / 180) < 0 ? -1 : 1;
  const L = [], R = [];
  /* curved through the middles of its steps, as liquid has no corners */
  const trace = (side, join) => {
    ctx[join ? "lineTo" : "moveTo"](side[0][0], side[0][1]);
    for (let i = 1; i < side.length - 1; i++)
      ctx.quadraticCurveTo(side[i][0], side[i][1], (side[i][0] + side[i + 1][0]) / 2, (side[i][1] + side[i + 1][1]) / 2);
    const e = side[side.length - 1]; ctx.lineTo(e[0], e[1]);
  };
  const line = side => { ctx.beginPath(); trace(side); };
  for (const q of runs){
    /* one that has just finished stays with the live ones until the layer has it */
    if (dry ? !q.done : q.done && q.laid) continue;
    if (dry) q.laid = true;
    L.length = R.length = 0;
    const n = q.pts.length, end = filmEnd(q);
    let front = 0;
    for (let i = 0; i <= n; i++){
      const h = i < n ? q.top + i * RUN_STEP * k : end, th = i < n ? q.pts[i] : q.th;
      if (h > end) break;
      const [x, y, c] = onWall(halfAt(h), h, th);
      if (c < 0.03) continue;                 /* round the back */
      const t = i / Math.max(1, n);
      const w = k * (1.15 + 0.45 * Math.sin(i * 0.55 + q.wob) * Math.sin(i * 0.21 + q.wob * 2)
                   + (q.done ? 0.2 : 0.35 * q.r * t * t * t)) * Math.max(0.3, c);
      L.push([x - w, y]); R.push([x + w, y]); front = c;
    }
    const wet = clamp(q.wet, 0, 1);
    if (L.length > 1){
      line(L); trace(R.slice().reverse(), true); ctx.closePath();
      ctx.globalAlpha = 0.30 * wet; ctx.fillStyle = thinCol; ctx.fill();
      ctx.lineWidth = Math.max(0.5, 0.6 * k);
      line(light > 0 ? L : R); ctx.globalAlpha = 0.34 * wet; ctx.strokeStyle = "rgb(30,14,4)"; ctx.stroke();
      line(light > 0 ? R : L); ctx.globalAlpha = 0.60 * wet; ctx.strokeStyle = "#fff"; ctx.stroke();
    }
    if (!q.done || !q.foot && q.r < 1.2){
      const [x, y, c] = onWall(halfAt(q.h), q.h, q.th);
      if (c > 0.03){
        ctx.save(); ctx.translate(x, y); ctx.scale(Math.max(0.35, c), 1); ctx.translate(-x, -y);
        stampDrop(ctx, x, y, Math.max(1.2, q.r) * k, 0, 260 * k + q.vy, false, wet);
        ctx.restore();
      }
    }
  }
}
function paintHangs(ctx, beerCol){
  const k = G.scale;
  for (const h of hangs){
    const [x, y] = onWall(halfAt(lipY()), lipY(), h.th);
    /* it swells, then draws out on a neck just before it goes */
    const r = h.r * k * Math.sqrt(clamp(h.t * 1.5, 0.05, 1)), sag = r * (0.6 + 1.8 * h.t * h.t * h.t);
    ctx.globalAlpha = 0.55; ctx.fillStyle = beerCol;
    ctx.beginPath(); ctx.moveTo(x - r * 0.8, y); ctx.quadraticCurveTo(x - r * 0.2, y + sag * 0.5, x - r * 0.6, y + sag);
    ctx.lineTo(x + r * 0.6, y + sag); ctx.quadraticCurveTo(x + r * 0.2, y + sag * 0.5, x + r * 0.8, y); ctx.fill();
    stampDrop(ctx, x, y + sag, r, 0, 300 * k * h.t, false);
  }
}

/* Where something fell in: a dimple that foam closes over, or rings on the beer */
function paintDents(ctx, dark){
  for (const d of dents){
    const y = surfaceAt(d.x) + d.v * ellipseDy(d.x) - (d.foamy ? headBand() : 0);
    const sq = Math.max(0.25, ryAt(y)), a = 1 - d.t;
    if (d.foamy){
      const r = d.r * (1 - 0.5 * d.t * d.t);
      ctx.globalAlpha = 0.30 * a; ctx.fillStyle = "rgb(90,58,24)";
      ctx.beginPath(); ctx.ellipse(d.x, y, r, r * sq, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.65 * a; ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(0.6, r * 0.22);
      ctx.beginPath(); ctx.ellipse(d.x, y + r * 0.10, r * 1.1, r * sq * 1.15, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    } else for (const lag of [0, 0.25]){
      const t = d.t - lag; if (t <= 0) continue;
      const r = d.r * (1 + 7 * t);
      ctx.globalAlpha = 0.45 * a; ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(0.6, G.scale);
      ctx.beginPath(); ctx.ellipse(d.x, y, r, r * sq, 0, 0, TAU); ctx.stroke();
    }
  }
}

/* The crown a drop throws up as it lands: a low wall of beer, open at the top,
   its edge drawn up here and there into a point that is about to part */
function paintSplats(ctx, thinCol){
  const sq = Math.max(barSquash(), 0.28), N_ = 14;
  for (const s of splats){
    const r = s.r * (0.5 + 0.8 * Math.sqrt(s.t)), up = s.up * Math.sin(Math.PI * Math.min(1, s.t * 1.1)), a = 1 - s.t;
    const at = i => {
      const th = i / N_ * TAU, tall = 0.7 + 0.5 * Math.sin(th * 3 + s.ph) * Math.sin(th * 2 + s.ph * 1.7) + (i & 1 ? 0.25 : 0);
      return [s.x + r * (1 + 0.25 * tall) * Math.cos(th), s.y + r * sq * Math.sin(th) - Math.max(0, up) * tall];
    };
    /* the far wall, then the near one over it, each from its edge down to the bar */
    const half = N_ / 2;
    for (const from of [half, 0]){
      ctx.beginPath();
      for (let i = 0; i <= half; i++){
        const [x, y] = at(from + i);
        if (!i){ ctx.moveTo(x, y); continue; }
        const [u, v] = at(from + i - 1);
        ctx.quadraticCurveTo(u, v, (x + u) / 2, (y + v) / 2);
        if (i === half) ctx.lineTo(x, y);
      }
      ctx.globalAlpha = 0.30 * a; ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(0.5, 0.6 * G.scale); ctx.stroke();
      ctx.ellipse(s.x, s.y, r * 0.8, r * 0.8 * sq, 0, from ? 0 : Math.PI, from ? Math.PI : 0, true);
      ctx.closePath();
      ctx.globalAlpha = (from ? 0.28 : 0.46) * a; ctx.fillStyle = thinCol; ctx.fill();
    }
  }
}

/* A strand: beads on necks that thin as they are pulled */
function paintStrands(ctx, beerCol, thinCol, seen){
  for (const s of strands){
    const ns = s.nodes;
    for (let i = 0; i < ns.length - 1; i++){
      const a = ns[i], b = ns[i + 1];
      if (a.cut || !seen(a)) continue;
      const dx = b.x - a.x, dy = b.y - a.y, far = Math.max(1, Math.hypot(dx, dy)), nx = -dy / far, ny = dx / far;
      const ra = a.r * dropScale(a) * 0.85, rb = b.r * dropScale(b) * 0.85;
      const neck = Math.min(ra, rb) * clamp(s.gap / far, 0.18, 1) * (1 - 0.6 * clamp(s.age / s.lasts, 0, 1));
      const mx = a.x + dx / 2, my = a.y + dy / 2, c = 2 * neck - (ra + rb) / 2;
      ctx.beginPath();
      ctx.moveTo(a.x + nx * ra, a.y + ny * ra);
      ctx.quadraticCurveTo(mx + nx * c, my + ny * c, b.x + nx * rb, b.y + ny * rb);
      ctx.lineTo(b.x - nx * rb, b.y - ny * rb);
      ctx.quadraticCurveTo(mx - nx * c, my - ny * c, a.x - nx * ra, a.y - ny * ra);
      ctx.closePath();
      ctx.globalAlpha = 0.62; ctx.fillStyle = thinCol; ctx.fill();
      ctx.globalAlpha = 0.45; ctx.fillStyle = beerCol; ctx.fill();
    }
    for (const n of ns) if (seen(n)) stampDrop(ctx, n.x, n.y, n.r * dropScale(n), n.vx, n.vy, false);
  }
}

/* What lies still: the marks on the bar and the trails nothing runs down any more.
   They only spread and dry, so they are painted on a layer of their own a few
   times a second and that is laid down each frame. Painted every frame they cost
   a slow phone more than the rest of the page. */
const STILL_EVERY = 90;                      /* ms */
const still = {cv: null, ctx: null, at: -1e9, key: "", x: 0, y: 0, w: 0, h: 0};
function paintStill(ctx, foamCol, beerCol, thinCol, dark){
  const px = ctx.getTransform().a, now = performance.now();
  const top = Math.max(0, Math.floor(G.top)), hgt = Math.max(1, H - top);
  const key = [stampKey, dark, px, W, H, G.cx, G.top, G.bottom, cfg.lightAngle].join();
  /* a page that is not running draws only when something has changed */
  if (key !== still.key || !cfg.running || now - still.at >= STILL_EVERY){
    if (!still.cv){ still.cv = document.createElement("canvas"); still.ctx = still.cv.getContext("2d"); }
    const w = Math.ceil(W * px), h = Math.ceil(hgt * px);
    if (still.cv.width !== w || still.cv.height !== h){ still.cv.width = w; still.cv.height = h; }
    still.key = key; still.at = now;
    const c = still.ctx;
    c.setTransform(px, 0, 0, px, 0, -top * px);
    c.clearRect(0, top, W, hgt + 1);
    if (puddles.length || footAny) paintPuddles(c, foamCol, beerCol, dark);
    paintRuns(c, thinCol, true);
  }
  ctx.globalAlpha = 1;
  ctx.drawImage(still.cv, 0, top, still.cv.width / px, still.cv.height / px);
}

/* The sheet is page-sized and most frames put nothing on it, so it is cleared
   only when the last frame drew something. */
let splashDirty = true;
function paintSplash(ctx, foamCol, beerCol, thinCol, dark){
  const key = foamCol + beerCol + thinCol;
  if (key !== stampKey){ stampKey = key; buildStamps(foamCol, beerCol, thinCol); }
  const seen = p => (p.near || 0) >= 0;
  const any = !glassAway && (puddles.length > 0 || footAny || runs.length > 0 || hangs.length > 0
           || strands.length > 0 || splats.length > 0 || dents.length > 0 || drops.some(seen) || mist.some(seen));
  if (!any && !splashDirty) return;
  splashDirty = any;
  ctx.clearRect(0, 0, W, H);
  if (!any) return;
  /* From the bar up, as a bead in the air is nearer than a mark on the counter */
  if (puddles.length || footAny || runs.some(q => q.done)) paintStill(ctx, foamCol, beerCol, thinCol, dark);
  paintRuns(ctx, thinCol, false);
  paintHangs(ctx, beerCol);
  paintDents(ctx, dark);
  paintSplats(ctx, thinCol);
  paintStrands(ctx, beerCol, thinCol, seen);
  for (const d of drops) if (seen(d)) paintDrop(ctx, d);
  ctx.fillStyle = foamCol;
  for (const m of mist){
    if (!seen(m)) continue;
    ctx.globalAlpha = clamp(m.life, 0, 1) * 0.5;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
