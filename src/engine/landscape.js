import { createRoute, terrain, prepareBridge } from './route.js';

function rgb(c, a = 1) {
  if (a >= 0.999) return `rgb(${c[0]},${c[1]},${c[2]})`;
  return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t))
  ];
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Create a soft-feathered copy of a strip tinted directly from the 24-hour sky palette
function makeFeatheredStrip(srcCanvas, targetW, targetH, palette, featherPx) {
  const c = document.createElement('canvas');
  c.width = targetW;
  c.height = targetH;
  const ctx = c.getContext('2d');

  // Discard the paper-white margins before joining consecutive banks.
  ctx.drawImage(srcCanvas, srcCanvas.width*.023,0,srcCanvas.width*.954,srcCanvas.height*.978,0,0,targetW,targetH);

  // Cohesive 24-hour atmospheric tint preserving crisp rich watercolor details in daylight
  ctx.globalCompositeOperation = 'source-atop';
  if (palette.landTintAlpha > 0.01) {
    ctx.fillStyle = rgb(palette.landTint, palette.landTintAlpha * (1 - .18 * palette.night));
    ctx.fillRect(0, 0, targetW, targetH);
  }

  // Deep grounded silhouette contrast at night
  if (palette.night > 0.08) {
    ctx.fillStyle = rgb([6, 10, 22], palette.night * 0.34);
    ctx.fillRect(0, 0, targetW, targetH);
  }

  // Warm golden-amber or reddish-crimson upper canopy rim kiss at dawn & sunset
  if (palette.warmEvent > 0.14) {
    const rimGrad = ctx.createLinearGradient(0, 0, 0, targetH);
    const rimCol = lerpColor([255, 200, 118], [248, 124, 80], palette.sunset);
    rimGrad.addColorStop(0.0, rgb(rimCol, palette.warmEvent * 0.22));
    rimGrad.addColorStop(0.32, rgb(palette.horizon, palette.warmEvent * 0.06));
    rimGrad.addColorStop(0.72, rgb([36, 20, 16], palette.warmEvent * 0.18));
    rimGrad.addColorStop(1.0, rgb([20, 12, 12], palette.warmEvent * 0.3));
    ctx.fillStyle = rimGrad;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  // Soft horizontal alpha feather mask for seamless crossfade overlaps
  if (featherPx > 2) {
    ctx.globalCompositeOperation = 'destination-in';
    const maskGrad = ctx.createLinearGradient(0, 0, targetW, 0);
    const f = Math.min(0.18, featherPx / targetW);
    maskGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
    maskGrad.addColorStop(f, 'rgba(0,0,0,1)');
    maskGrad.addColorStop(1 - f * .45, 'rgba(0,0,0,1)');
    maskGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = maskGrad;
    ctx.fillRect(0, 0, targetW, targetH);
  }

  ctx.globalCompositeOperation = 'source-over';
  return c;
}

// Each encounter belongs to one stretch of track. Place it once in
// distance coordinates so frame rate and window resizing cannot move it.
export function vergePatches(slot, meta, seed) {
  if (!meta || meta.noForegroundBushes || meta.water || meta.type === 'station') return [];
  const random = mulberry32((seed + Math.imul(slot, 0x9e3779b1)) >>> 0);
  const rural = meta.type === 'rural';
  const count = rural ? 2 + Number(slot !== 0 && random() < .52) : 1 + Number(random() < .55);
  const patches = [];
  for (let i = 0; i < count; i++) {
    // Travel begins at .18. Make the first clump cross the window in
    // the opening few seconds, even when the village is still loading.
    const first = slot === 0 && i === 0;
    const center = first ? .32 + .055 * random()
      : slot + .04 + .76 * (i + .27 + random() * .39) / count;
    const speed = 5.7 + random() * 1.4;
    const plants = 1 + Number(first || random() < .68);
    for (let j = 0; j < plants; j++) {
      patches.push({center: center + j * .041, speed, variant: Math.floor(random() * 4),
        height: (.17 + random() * .048) * (j ? .78 : 1), flip: random() < .5});
    }
  }
  return patches;
}

function createVerge() {
  const seed = Math.floor(Math.random()*0xffffffff);
  const groups = new Map();
  const sprites = new Map();
  let bucket;
  function sprite(image, variant, palette) {
    const light = Math.floor(palette.hour * 24);
    if (bucket !== light) { sprites.clear(); bucket=light; }
    if (sprites.has(variant)) return sprites.get(variant);
    const c = document.createElement('canvas');
    const w = c.width = 480;
    const h = c.height = 248;
    const ctx = c.getContext('2d');
    // The transparent sheet has two rows of irregular brush silhouettes.
    const sx = variant%2 * 627;
    const sy = variant<2 ? 185 : 800;
    // Take the harshness out of tiny painted highlights at speed.
    ctx.filter = 'blur(.85px)';
    ctx.drawImage(image,sx,sy,627,324,0,0,w,h);
    ctx.filter = 'none';
    ctx.globalCompositeOperation='source-atop';
    ctx.fillStyle=rgb(palette.landTint,palette.landTintAlpha*.85);
    ctx.fillRect(0,0,w,h);
    ctx.fillStyle=rgb([7,14,21],.17+.40*palette.night);
    ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='destination-in';
    const edges=ctx.createLinearGradient(0,0,w,0);
    for (const [x,color] of [[0,'transparent'],[.08,'black'],[.92,'black'],[1,'transparent']]) {
      edges.addColorStop(x,color);
    }
    ctx.fillStyle=edges;
    ctx.fillRect(0,0,w,h);
    sprites.set(variant,c);
    return c;
  }
  return function renderVerge(ctx, rect, position, tiles, assets, palette) {
    if (!assets.foliage) return;
    const {x,y,w,h}=rect;
    for (const key of groups.keys()) if (key < position-2) groups.delete(key);
    for (const {slot,idx} of tiles) {
      if (!groups.has(slot)) groups.set(slot,vergePatches(slot,assets.sceneryManifest[idx],seed));
      for (const patch of groups.get(slot)) {
        const u=.5+(patch.center-position)*patch.speed;
        if (u<-.22 || u>1.22) continue;
        const height = h * patch.height * 1.24;
        const width = height * 2.05;
        ctx.save();
        ctx.globalAlpha *= smoothstep(-.22,.055, u) * (1 - smoothstep(.945,1.22,u));
        ctx.translate(x+w*u,y+h+height*.095);
        if (patch.flip) ctx.scale(-1,1);
        ctx.drawImage(sprite(assets.foliage,patch.variant,palette),-width/2,-height,width,height);
        ctx.restore();
      }
    }
  };
}

export function createLandscapeEngine() {
  const rng = mulberry32(424299);

  // Far horizon silhouette profile (repeating gentle hills + soft distant treeline)
  
  const farHills = [];
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    const h =
      Math.sin(t * Math.PI * 2) * 0.32 +
      Math.sin(t * Math.PI * 6 + 0.9) * 0.22 +
      Math.cos(t * Math.PI * 12 + 1.4) * 0.12 +
      (rng() - 0.5) * 0.08;
    farHills.push({ t, h });
  }

  const route = createRoute();
  const renderVerge = createVerge();
  const cache = new Map();
  let bridge;
  let farFadeState = 1;

  function getCachedStrip(idx, strips, palette) {
    const bucket = Math.floor(palette.hour * 30);
    const entry = cache.get(idx);
    if (entry?.bucket === bucket) return entry.canvas;
    let src = strips[idx];
    if (terrain[idx].bridge) src = bridge ??= prepareBridge(src, strips[0]);
    const canvas = makeFeatheredStrip(src, 1480, 650, palette, 130);
    if (cache.size >= 4 && !entry) cache.delete(cache.keys().next().value);
    cache.set(idx, { bucket, canvas });
    return canvas;
  }

  function drawMistRibbon(ctx, rx, baseY, rw, amp, height, offset, color, alpha, freq) {
    if (alpha < 0.015) return;
    const grad = ctx.createLinearGradient(rx, baseY - height, rx, baseY + height * 0.8);
    grad.addColorStop(0, rgb(color, 0));
    grad.addColorStop(0.45, rgb(color, alpha));
    grad.addColorStop(1, rgb(color, 0));

    ctx.beginPath();
    const steps = 16;
    ctx.moveTo(rx, baseY + height * 0.85);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const wave =
        Math.sin(u * Math.PI * freq + offset) * amp +
        Math.cos(u * Math.PI * (freq * 1.8) + offset * 0.7) * (amp * 0.4);
      ctx.lineTo(rx + u * rw, baseY + wave - height * 0.45);
    }
    ctx.lineTo(rx + rw, baseY + height * 0.85);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Soft horizontal light shimmer overlaid onto lower water band of river/pond strips
  function drawRiverShimmer(ctx, tile, palette, sun, elapsed) {
    const { x, w, y, h, meta } = tile;
    const [left,right,top] = meta.water;
    const isWide = meta.wide;
    const visLeft = x + w * left;
    const visRight = x + w * right;
    const waterTop = y + h * top / .978;
    const waterH = y + h - waterTop;
    if (waterH < 10) return;

    // Shimmer hue follows the 24-hour sky: pale silver moonlight -> gold sunrise -> airy day -> red sunset
    let shimmerCol;
    let shimmerAlpha;
    if (palette.night > 0.35) {
      shimmerCol = [196, 214, 240];
      shimmerAlpha = 0.24 * palette.night * Math.max(0.2, palette.moon);
    } else if (palette.warmEvent > 0.18) {
      shimmerCol = lerpColor([255, 212, 134], [250, 128, 82], palette.sunset);
      shimmerAlpha = 0.3 * palette.warmEvent * (isWide ? 1.15 : 0.82);
    } else {
      shimmerCol = [244, 248, 252];
      shimmerAlpha = 0.16 * palette.day;
    }

    if (shimmerAlpha < 0.02) return;

    ctx.save();
    ctx.beginPath();
    ctx.rect(visLeft, waterTop, visRight - visLeft, waterH);
    ctx.clip();

    // Soft broad sky reflection gradient over water plane
    const centerAnchorX = clamp(sun.x, visLeft + w*.04, visRight - w*.04);
    const reflGrad = ctx.createRadialGradient(
      centerAnchorX,
      waterTop + waterH * 0.22,
      8,
      centerAnchorX,
      waterTop + waterH * 0.5,
      Math.min(w * .08, (visRight - visLeft) * .44)
    );
    reflGrad.addColorStop(0.0, rgb(shimmerCol, shimmerAlpha * 0.72));
    reflGrad.addColorStop(0.55, rgb(shimmerCol, shimmerAlpha * 0.26));
    reflGrad.addColorStop(1.0, rgb(shimmerCol, 0));
    ctx.fillStyle = reflGrad;
    ctx.fillRect(visLeft, waterTop, visRight - visLeft, waterH);

    // Delicate animated horizontal ripple glints
    const rows = isWide ? 8 : 5;
    for (let r = 0; r < rows; r++) {
      const f = (r + 0.5) / rows;
      const ry = waterTop + f * waterH * 0.92;
      const waveOff = Math.sin(elapsed * (1.2 + r * 0.25) + r * 2.1) * 18;
      const glW = lerp(34, 96, f) * (isWide ? 1.35 : 0.9);
      const gx = centerAnchorX + waveOff + Math.cos(r * 3.1 + elapsed * 0.7) * 28;
      const ra = shimmerAlpha * (0.48 + 0.35 * Math.sin(elapsed * 2.4 + r * 1.7));

      const rg = ctx.createLinearGradient(gx - glW * 0.5, ry, gx + glW * 0.5, ry);
      rg.addColorStop(0.0, rgb(shimmerCol, 0));
      rg.addColorStop(0.5, rgb(shimmerCol, ra));
      rg.addColorStop(1.0, rgb(shimmerCol, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(gx - glW * 0.5, ry - 1.2, glW, 2.4);
    }

    ctx.restore();
  }

  function renderPole(ctx, px, ry, rh, poleColor, highlightColor, alpha) {
    const mastW = Math.max(4.5, rh * 0.0125);
    const topY = ry - rh * 0.06;
    const botY = ry + rh * 1.04;
    const armY = ry + rh * 0.2;
    const armTipX = px - Math.max(22, rh * 0.064);

    ctx.save();
    ctx.globalAlpha = alpha;

    ctx.fillStyle = poleColor;
    ctx.fillRect(px - mastW * 0.5, topY, mastW, botY - topY);

    ctx.fillStyle = highlightColor;
    ctx.fillRect(px + mastW * 0.26, topY, Math.max(1, mastW * 0.22), botY - topY);

    ctx.strokeStyle = poleColor;
    ctx.lineWidth = Math.max(1.8, mastW * 0.4);
    ctx.beginPath();
    ctx.moveTo(px, armY - rh * 0.062);
    ctx.lineTo(armTipX, armY);
    ctx.moveTo(px, armY + rh * 0.032);
    ctx.lineTo(armTipX + mastW * 0.6, armY + rh * 0.008);
    ctx.stroke();

    ctx.fillStyle = highlightColor;
    ctx.fillRect(px - mastW * 1.35, armY - rh * 0.07, mastW * 0.85, mastW * 1.25);
    ctx.restore();
  }

  function render(ctx, rect, skyInfo, motion, assets) {
    const { x: rx, y: ry, w: rw, h: rh } = rect;
    const { palette, horizonY, sun } = skyInfo;
    const hour = palette.hour;
    const groundH = ry + rh - horizonY;
    const dist = motion.distance;

    // 1. Subtle distant ground wash underneath strips (prevents any bottom seam)
    const fieldGrad = ctx.createLinearGradient(rx, horizonY, rx, ry + rh);
    const farCol = lerpColor(palette.landTint, palette.horizon, Math.max(palette.warmEvent * 0.16, palette.day * 0.08));
    fieldGrad.addColorStop(0.0, rgb(farCol));
    fieldGrad.addColorStop(1.0, rgb(lerpColor(palette.landTint, [8, 10, 16], lerp(0.58, 0.24, palette.day))));
    ctx.fillStyle = fieldGrad;
    ctx.fillRect(rx, horizonY, rw, groundH + 4);

    // Travel in scene units, independent of viewport size and image decode order.
    const strips = assets.sceneries;
    const position = dist / 2360 + .18;
    const stepW = rh * 2.52;
    const tileW = stepW / .91;
    const visible = [];
    let river = 0;
    const tiles = route(position, strips, assets.complete);
    for (const {slot, idx} of tiles) {
      const x = rx + (slot - position) * stepW;
      if (x + tileW < rx || x > rx + rw) continue;
      const meta = terrain[idx];
      const h = (groundH + rh * .018) / (1 - meta.horizon / .978);
      const y = ry + rh * 1.018 - h;
      visible.push({ x, y, w: tileW, h, meta, idx });
      if (meta.wide) {
        const center = (rx + rw/2 - x) / tileW;
        river = smoothstep(.03,.35,center) * (1 - smoothstep(.65,.97,center));
      }
    }
    farFadeState = 1 - river;
    const worldX = position * stepW;

    // 2. FAR HORIZON LAYER (~0.22x midground speed): soft distant misty hill & treeline silhouette
    if (farFadeState > 0.03) {
      const farTile = rw * 2.5;
      const farScroll = (worldX * 0.22) % farTile;
      const farBaseY = horizonY - rh * 0.04;
      const farColBlended = lerpColor(palette.horizon, palette.landTint, 0.34 + palette.night * 0.25);

      ctx.save();
      ctx.globalAlpha = farFadeState * lerp(0.42, 0.56, palette.day);
      ctx.fillStyle = rgb(farColBlended);
      ctx.beginPath();
      ctx.moveTo(rx, ry + rh + 4);
      for (let rep = -1; rep <= Math.ceil(rw / farTile) + 1; rep++) {
        const bx = rx + rep * farTile - farScroll;
        for (let i = 0; i < farHills.length; i++) {
          const pt = farHills[i];
          const px = bx + pt.t * farTile;
          if (px < rx - 60 || px > rx + rw + 60) continue;
          const py = farBaseY + pt.h * rh * 0.075;
          ctx.lineTo(px, py);
        }
      }
      ctx.lineTo(rx + rw, ry + rh + 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Gentle back morning/evening atmospheric mist ribbon
    drawMistRibbon(
      ctx,
      rx,
      horizonY + groundH * 0.02,
      rw,
      rh * 0.015,
      groundH * 0.38,
      motion.elapsed * 0.2 + dist * 0.0004,
      palette.mistColor,
      palette.mistAlpha * 0.52,
      2.2
    );

    const dusk = hour < 12 ? 1 - smoothstep(4.75,5.25,hour) : smoothstep(18.58,19.33,hour);
    let nightLightSweep = 0;
    let nightLightPos = .5;
    for (const tile of visible) {
      const { idx, x, y, w, h, meta } = tile;
      ctx.drawImage(getCachedStrip(idx, strips, palette), x, y, w, h);
      if (meta.water) drawRiverShimmer(ctx, tile, palette, sun, motion.elapsed);
      if (dusk < .01) continue;
      for (const [u, v] of meta.lights || []) {
        const lx = x + (u - .023) / .954 * w;
        const ly = y + v / .978 * h;
        const norm = (lx-rx)/rw;
        if (norm < -.025 || norm > 1.025) continue;
        const radius = rh * .018;
        const glow = ctx.createRadialGradient(lx, ly, 0, lx, ly, radius);
        glow.addColorStop(0, rgb([255,239,194], dusk));
        glow.addColorStop(.17, rgb([255,197,114], dusk*.9));
        glow.addColorStop(.44, rgb([255,170,84], dusk*.33));
        glow.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(lx-radius,ly-radius,radius*2,radius*2);
        const strength = .25 * dusk * Math.sin(Math.PI * norm);
        if (strength > nightLightSweep) {
          nightLightSweep = strength;
          nightLightPos = norm;
        }
      }
    }

    // 5. Delicate warm low horizon mist during sunrise / sunset
    if (palette.warmEvent > 0.14) {
      drawMistRibbon(
        ctx,
        rx,
        horizonY + groundH * 0.44,
        rw,
        rh * 0.012,
        groundH * 0.28,
        motion.elapsed * 0.32 + dist * 0.0007 + 2.1,
        palette.mistColor,
        palette.mistAlpha * 0.38,
        1.8
      );
    }

    // 6. Fast passing OHE electric traction poles & sagging catenary wires driven by motion.js
    const poleSpacing = rw * 1.34;
    const poleScroll = (dist / 440 % 1) * poleSpacing;
    const poleColor = rgb(palette.poleTint, 0.92);
    const poleRim = rgb(
      lerpColor(palette.poleTint, palette.scatter, 0.22 + 0.48 * palette.warmEvent),
      0.56
    );

    const poleXs = [];
    for (let x = rx - poleScroll - poleSpacing; x <= rx + rw + poleSpacing * 2; x += poleSpacing) {
      poleXs.push(x);
    }

    const catY = ry + rh * 0.14;
    const contactY = ry + rh * 0.21;
    const sagAmount = rh * 0.044 + Math.sin(motion.elapsed * 2.8) * rh * 0.002;
    const wireColor = rgb(
      lerpColor([28, 36, 48], palette.sunHalo, palette.warmEvent * 0.6),
      0.18 + 0.1 * Math.max(palette.warmEvent, palette.day * 0.3)
    );

    ctx.strokeStyle = wireColor;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    for (let i = 0; i < poleXs.length - 1; i++) {
      ctx.moveTo(poleXs[i], catY);
      ctx.quadraticCurveTo((poleXs[i] + poleXs[i + 1]) * 0.5, catY + sagAmount, poleXs[i + 1], catY);
    }
    ctx.stroke();

    ctx.lineWidth = 1.0;
    ctx.beginPath();
    for (let i = 0; i < poleXs.length - 1; i++) {
      ctx.moveTo(poleXs[i], contactY);
      ctx.quadraticCurveTo((poleXs[i] + poleXs[i + 1]) * 0.5, contactY + sagAmount * 0.18, poleXs[i + 1], contactY);
    }
    ctx.stroke();

    let poleOcclusion = 0;
    let poleSweep = 0;
    let poleSweepX = -1;

    for (let i = 0; i < poleXs.length; i++) {
      const px = poleXs[i];
      if (px < rx - 140 || px > rx + rw + 140) continue;

      renderPole(ctx, px, ry, rh, poleColor, poleRim, 0.9);

      if (sun.visibility > 0.02) {
        const sunDist = Math.abs(px - sun.x);
        if (sunDist < 42) {
          poleOcclusion = Math.max(poleOcclusion, 1 - sunDist / 42);
        }
      }

      const normX = (px - rx) / Math.max(1, rw);
      if (normX >= 0 && normX <= 1) {
        poleSweep = 1.0;
        poleSweepX = normX;
      }
    }

    // Closest to the carriage, in front of the overhead line poles.
    renderVerge(ctx, rect, position, tiles, assets, palette);
    return {
      poleOcclusion,
      poleSweep,
      poleSweepX,
      nightLightSweep,
      nightLightPos
    };
  }

  return { render };
}
