// Cinematic 24-hour lighting engine:
// - Single broad radial sun-bloom centered strictly on (sun.x, sun.y) for BOTH golden sunrise & reddish sunset
// - Diffuse sunlight through the grille (flickering briefly when OHE poles cross!)
// - Slow-drifting dust motes sparkling in warm beams during sunrise & golden evening/sunset
// - Sweeping exterior pole shadows & warm night farmhouse light streaks across cabin interior
// - Soft radial dim blue sleeper night-lamp glow (prominent at night/dusk/dawn, subtle during bright day)
// - Cohesive 24-hour interior grading + sill highlights + soft corner vignette + 160x160 film grain

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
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

function rgb(c, a = 1) {
  if (a >= 0.999) return `rgb(${c[0]},${c[1]},${c[2]})`;
  return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function createLightingEngine() {
  // Pre-bake 160x160 monochrome noise tile for zero-cost cinema film grain at 60fps
  const grainSize = 160;
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grainSize;
  grainCanvas.height = grainSize;
  const gctx = grainCanvas.getContext('2d');
  const imgData = gctx.createImageData(grainSize, grainSize);
  const data = imgData.data;

  let seed = 133791;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 28;
  }
  gctx.putImageData(imgData, 0, 0);

  // Slow-drifting dust motes catching warm sunbeams during sunrise & sunset
  const motes = [];
  let mSeed = 515253;
  const nextRand = () => {
    mSeed = (mSeed * 1664525 + 1013904223) >>> 0;
    return mSeed / 4294967296;
  };
  for (let i = 0; i < 38; i++) {
    motes.push({
      x: 0.22 + nextRand() * 0.65,
      y: 0.16 + nextRand() * 0.72,
      r: 0.9 + nextRand() * 1.9,
      driftX: (nextRand() - 0.35) * 0.011,
      driftY: -0.004 - nextRand() * 0.009,
      phase: nextRand() * Math.PI * 2,
      speed: 0.6 + nextRand() * 1.4,
      alpha: 0.35 + nextRand() * 0.55
    });
  }

  let grainPattern = null;
  let lastGrainTime = 0;
  let grainOffsetX = 0;
  let grainOffsetY = 0;

  // ONE broad, deeply feathered radial sun-bloom centered strictly on (sun.x, sun.y)
  // Works identically for BOTH warm gold sunrise AND reddish-amber sunset!
  function renderBarBloom(ctx, layout, skyInfo, shutterState, landSignals) {
    const { palette, sun } = skyInfo;
    if (sun.visibility < 0.04) return;

    const ap = layout.aperture;
    const openTopY = clamp(shutterState.bottomY, ap.y, ap.y + ap.h);
    const openH = ap.y + ap.h - openTopY;
    if (openH <= 2) return;

    const flicker = 1 - (landSignals?.poleOcclusion || 0) * 0.45;
    const cloudDim = 1 - 0.55 * (sun.cloudCover || 0);

    ctx.save();
    roundedRectPath(ctx, ap.x, ap.y, ap.w, ap.h, layout.cornerRadius);
    ctx.clip();

    ctx.beginPath();
    ctx.rect(ap.x, openTopY, ap.w, openH);
    ctx.clip();

    ctx.globalCompositeOperation = 'screen';

    const bloomStrength = clamp(sun.visibility * 0.56 + palette.warmEvent * 0.1, 0, 0.62) * flicker * cloudDim;
    const bloomR = Math.min(ap.w, ap.h) * 0.46;
    const bloomGrad = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, bloomR);
    bloomGrad.addColorStop(0.0, rgb(palette.sunCore, 0.46 * bloomStrength));
    bloomGrad.addColorStop(0.32, rgb(palette.sunHalo, 0.24 * bloomStrength));
    bloomGrad.addColorStop(0.68, rgb(palette.horizon, 0.08 * bloomStrength));
    bloomGrad.addColorStop(1.0, rgb(palette.horizon, 0));
    ctx.fillStyle = bloomGrad;
    ctx.fillRect(ap.x, openTopY, ap.w, openH);

    ctx.restore();
  }

  // Exported directly from 24-hour sky palette so coach, shutter, and overhanging bag match 100%
  function getInteriorAmbient(palette) {
    return {
      color: palette.ambientColor,
      alpha: palette.ambientAlpha
    };
  }

  // Cohesive 24-hour interior ambient color grading across coach_frame.png, shutter.png & switch
  function renderInteriorMood(ctx, layout, skyInfo, shutterState, nightLampLevel, landSignals) {
    const { width, height, aperture: ap, coachRect: cr } = layout;
    const { palette, sun } = skyInfo;
    const openFrac = clamp(1 - shutterState.position, 0, 1);

    const openTopY = clamp(shutterState.bottomY, ap.y, ap.y + ap.h);
    const openH = ap.y + ap.h - openTopY;

    ctx.save();
    ctx.beginPath();
    ctx.rect(-40, -40, width + 80, height + 80);
    if (openH > 2) {
      // Only glass passes daylight. Keep the painted steel in the same
      // lighting pass as the wall, including when the shade crosses a bar.
      const bottom = ap.y + ap.h;
      const half = layout.coachRect.h * 9 / 1125;
      let top = openTopY;
      for (const center of [...layout.barYs, bottom + half]) {
        const end = Math.min(bottom, center - half);
        if (end > top) {
          const r = Math.min(layout.cornerRadius, (end - top) / 2);
          const upper = top <= ap.y + 1 ? r : 0;
          const lower = end >= bottom - 1 ? r : 0;
          ctx.roundRect(ap.x, top, ap.w, end - top, [upper,upper,lower,lower]);
        }
        top = Math.max(top, center + half);
      }
    }
    ctx.clip('evenodd');

    // 1. Unified 24-hour ambient multiply tint (night -> golden dawn -> airy day -> reddish sunset -> night)
    const amb = getInteriorAmbient(palette);
    const shutDark = (1 - openFrac) * (0.24 + palette.day * 0.34 + palette.warmEvent * 0.2);

    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = rgb(amb.color, clamp(amb.alpha, 0, 0.92));
    ctx.fillRect(-40, -40, width + 80, height + 80);

    if (shutDark > 0.02) {
      ctx.fillStyle = `rgba(12, 18, 28, ${clamp(shutDark, 0, 0.58).toFixed(3)})`;
      ctx.fillRect(-40, -40, width + 80, height + 80);
    }

    // 2. Soft deeply feathered radial dim blue sleeper night-lamp glow (scaled smoothly by 24h lampScale)
    const blueLampStrength = nightLampLevel * palette.lampScale;
    if (blueLampStrength > 0.015) {
      ctx.globalCompositeOperation = 'screen';

      const wideGlowX = cr.x + cr.w * 0.79;
      const wideGlowY = cr.y + cr.h * 0.08;
      ctx.save();
      ctx.translate(wideGlowX, wideGlowY);
      ctx.scale(0.92, 1.38);
      const rWide = cr.w * 0.44;
      const wideGrad = ctx.createRadialGradient(0, 0, rWide * 0.06, 0, 0, rWide);
      wideGrad.addColorStop(0.0, `rgba(116, 178, 255, ${(0.34 * blueLampStrength).toFixed(3)})`);
      wideGrad.addColorStop(0.32, `rgba(74, 132, 224, ${(0.2 * blueLampStrength).toFixed(3)})`);
      wideGrad.addColorStop(0.68, `rgba(38, 78, 158, ${(0.08 * blueLampStrength).toFixed(3)})`);
      wideGrad.addColorStop(1.0, 'rgba(24, 52, 112, 0)');
      ctx.fillStyle = wideGrad;
      ctx.beginPath();
      ctx.arc(0, 0, rWide, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const poolGrad = ctx.createRadialGradient(
        cr.x + cr.w * 0.81,
        cr.y + cr.h * 0.44,
        cr.w * 0.02,
        cr.x + cr.w * 0.81,
        cr.y + cr.h * 0.5,
        cr.w * 0.3
      );
      poolGrad.addColorStop(0.0, `rgba(104, 166, 246, ${(0.17 * blueLampStrength).toFixed(3)})`);
      poolGrad.addColorStop(0.58, `rgba(52, 98, 180, ${(0.07 * blueLampStrength).toFixed(3)})`);
      poolGrad.addColorStop(1.0, 'rgba(32, 68, 138, 0)');
      ctx.fillStyle = poolGrad;
      ctx.fillRect(cr.x + cr.w * 0.42, cr.y, cr.w * 0.64, cr.h);
    }

    // 3. Sweeping warm orange light streaks from passing night farmhouse bulbs
    if (landSignals && landSignals.nightLightSweep > 0.03 && openFrac > 0.1) {
      ctx.globalCompositeOperation = 'screen';
      const sweepAmt = landSignals.nightLightSweep * openFrac * 0.24;
      const sx = cr.x + cr.w * (1 - landSignals.nightLightPos);
      const streakGrad = ctx.createLinearGradient(sx - width * 0.28, 0, sx + width * 0.28, height);
      streakGrad.addColorStop(0.0, 'rgba(255, 164, 72, 0)');
      streakGrad.addColorStop(0.45, `rgba(255, 174, 84, ${sweepAmt.toFixed(3)})`);
      streakGrad.addColorStop(0.6, `rgba(244, 138, 56, ${(sweepAmt * 0.72).toFixed(3)})`);
      streakGrad.addColorStop(1.0, 'rgba(244, 138, 56, 0)');
      ctx.fillStyle = streakGrad;
      ctx.fillRect(-40, -40, width + 80, height + 80);
    }

    // 4. Sweeping subtle shadow streak when an exterior OHE electric pole zips past during sunlit hours
    const sunlitAmt = Math.max(palette.warmEvent, palette.day * 0.5);
    if (landSignals && landSignals.poleSweep > 0.5 && openFrac > 0.12 && sunlitAmt > 0.18) {
      ctx.globalCompositeOperation = 'multiply';
      const shadowPos = lerp(width * 0.15, width * 0.92, landSignals.poleSweepX);
      const psGrad = ctx.createLinearGradient(shadowPos - 55, 0, shadowPos + 55, height * 0.35);
      psGrad.addColorStop(0, 'rgba(0,0,0,0)');
      psGrad.addColorStop(0.5, `rgba(18, 16, 22, ${(0.18 * sunlitAmt * openFrac).toFixed(3)})`);
      psGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = psGrad;
      ctx.fillRect(-40, -40, width + 80, height + 80);
    }

    // 5. Warm golden morning OR deep reddish-orange evening wash spilling inside the coach
    if ((palette.warmEvent > 0.1 || sun.visibility > 0.04) && openFrac > 0.08) {
      ctx.globalCompositeOperation = 'screen';
      const flicker = 1 - (landSignals?.poleOcclusion || 0) * 0.25;
      const spillStrength =
        clamp(palette.warmEvent * 0.44 + sun.visibility * 0.3, 0, 0.72) * openFrac * flicker;
      const spillX = clamp(sun.x, ap.x, ap.x + ap.w);
      const spillGrad = ctx.createRadialGradient(
        spillX,
        ap.y + ap.h * 0.56,
        ap.w * 0.14,
        width * (sun.isEvening ? 0.44 : 0.56),
        ap.y + ap.h * 0.62,
        Math.max(width, height) * 0.72
      );
      spillGrad.addColorStop(0, rgb(palette.sunHalo, 0.34 * spillStrength));
      spillGrad.addColorStop(0.45, rgb(palette.horizon, 0.18 * spillStrength));
      spillGrad.addColorStop(1, rgb(palette.horizon, 0));
      ctx.fillStyle = spillGrad;
      ctx.fillRect(-40, -40, width + 80, height + 80);
    }

    ctx.restore();
  }

  // Diffuse sunlight and drifting dust inside the cabin.
  function renderVolumetricBeamsAndMotes(ctx, layout, skyInfo, shutterState, landSignals, elapsedSec) {
    const { palette, sun } = skyInfo;
    const beamWindow = clamp(palette.warmEvent * sun.visibility * 1.4, 0, 1);
    if (beamWindow < 0.03) return;

    const ap = layout.aperture;
    const openTopY = clamp(shutterState.bottomY, ap.y, ap.y + ap.h);
    if (openTopY >= ap.y + ap.h - 4) return;

    const flicker = 1 - (landSignals?.poleOcclusion || 0) * 0.62;
    const cloudDim = 1 - 0.70 * (sun.cloudCover || 0); // Smoothly soften cabin sunbeams behind clouds
    const strength = beamWindow * flicker * cloudDim;
    const openFrac = clamp((ap.y + ap.h - openTopY) / ap.h, 0, 1);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    // Soft shafts of scattered light. Each pool falls to transparent
    // before its edge, even where the painted grille crosses the light.
    const direction = sun.normalizedX > .5 ? -1 : 1;
    const beamY = openTopY + (ap.y + ap.h - openTopY) * .54;
    const beamX = clamp(sun.x, ap.x + ap.w * .18, ap.x + ap.w * .82);
    for (const offset of [-.16, .14]) {
      ctx.save();
      ctx.translate(beamX + direction * ap.w * .13, beamY + ap.h * offset);
      ctx.rotate(direction * (.53 + .18 * sun.elevation));
      ctx.scale(ap.w * .64, ap.h * .23 * Math.sqrt(openFrac));
      const glow = ctx.createRadialGradient(0,0,0,0,0,1);
      const alpha = strength * openFrac;
      glow.addColorStop(0, rgb(palette.sunCore, .12 * alpha));
      glow.addColorStop(.42, rgb(palette.sunHalo, .061 * alpha));
      glow.addColorStop(1, rgb(palette.sunHalo, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    // Drifting golden/crimson dust motes sparkling inside sunbeams
    const moteVis = clamp(strength * 1.1, 0, 1) * openFrac;
    if (moteVis > 0.04) {
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        const u = ((m.x + elapsedSec * m.driftX) % 0.8 + 0.8) % 0.8 + 0.14;
        const v = ((m.y + elapsedSec * m.driftY) % 0.78 + 0.78) % 0.78 + 0.14;
        const mx = u * layout.width;
        const my = v * layout.height;
        const twinkle = 0.45 + 0.55 * Math.sin(elapsedSec * m.speed + m.phase);
        const a = m.alpha * moteVis * twinkle * 0.56;
        if (a < 0.04) continue;

        ctx.fillStyle = rgb(lerpColor([255, 240, 194], palette.sunCore, 0.55), a);
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // Soft natural sunlight wash along the inner window sill lip during sunrise, daytime & sunset
  // (sharp dark diagonal zebra-like sill stripes removed cleanly!)
  function renderLedgeLighting(ctx, layout, skyInfo, shutterState) {
    const { palette, sun } = skyInfo;
    const { ledge } = layout;

    const openFrac = clamp(1 - shutterState.position, 0, 1);
    const lightOpenFactor = clamp((openFrac - 0.04) / 0.5, 0, 1);
    if (lightOpenFactor < 0.02) return;

    ctx.save();

    const ledgeW = ledge.topRightX - ledge.topLeftX;
    const ledgeH = ledge.botY - ledge.topY;
    // Use a feathered pool instead of a hard clip along the sill.
    const x = clamp(sun.x, ledge.topLeftX + ledgeW * .18, ledge.topRightX - ledgeW * .18);
    const strength = lightOpenFactor * (1 - .48 * (sun.cloudCover || 0));
    const warm = (.43 * palette.warmEvent + .22 * palette.day) * strength;
    const cool = .10 * palette.night * strength;
    ctx.globalCompositeOperation = 'screen';
    ctx.translate(x, ledge.topY + ledgeH * .18);
    ctx.scale(ledgeW * .53, ledgeH * .69);
    const glow = ctx.createRadialGradient(0,0,0,0,0,1);
    const color = lerpColor([116,152,214], palette.sunCore, warm / Math.max(.001, warm + cool));
    glow.addColorStop(0, rgb(color, warm + cool));
    glow.addColorStop(.6, rgb(color, (warm + cool) * .27));
    glow.addColorStop(1, rgb(color, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  // Fine cinema film-grain overlay + gentle soft radial cabin corner vignette
  function renderPostFX(ctx, width, height, elapsedMs) {
    const vigR = Math.max(width, height) * 0.78;
    const vigGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.42,
      Math.min(width, height) * 0.24,
      width * 0.5,
      height * 0.46,
      vigR
    );
    vigGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vigGrad.addColorStop(0.68, 'rgba(3, 5, 10, 0.16)');
    vigGrad.addColorStop(1, 'rgba(2, 4, 9, 0.58)');
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, width, height);

    const brGrad = ctx.createRadialGradient(
      width,
      height,
      10,
      width * 0.96,
      height * 0.96,
      Math.max(width, height) * 0.46
    );
    brGrad.addColorStop(0, 'rgba(3, 5, 11, 0.44)');
    brGrad.addColorStop(0.55, 'rgba(3, 5, 11, 0.18)');
    brGrad.addColorStop(1, 'rgba(3, 5, 11, 0)');
    ctx.fillStyle = brGrad;
    ctx.fillRect(0, 0, width, height);

    const blGrad = ctx.createRadialGradient(
      0,
      height,
      10,
      width * 0.04,
      height * 0.96,
      Math.max(width, height) * 0.4
    );
    blGrad.addColorStop(0, 'rgba(3, 5, 11, 0.34)');
    blGrad.addColorStop(0.55, 'rgba(3, 5, 11, 0.1)');
    blGrad.addColorStop(1, 'rgba(3, 5, 11, 0)');
    ctx.fillStyle = blGrad;
    ctx.fillRect(0, 0, width, height);

    if (!grainPattern) {
      grainPattern = ctx.createPattern(grainCanvas, 'repeat');
    }
    if (elapsedMs - lastGrainTime > 42) {
      grainOffsetX = Math.floor(Math.random() * grainSize);
      grainOffsetY = Math.floor(Math.random() * grainSize);
      lastGrainTime = elapsedMs;
    }

    ctx.save();
    ctx.globalAlpha = 0.20;
    ctx.translate(-grainOffsetX, -grainOffsetY);
    ctx.fillStyle = grainPattern;
    ctx.fillRect(grainOffsetX, grainOffsetY, width, height);
    ctx.restore();
  }

  return {
    getInteriorAmbient,
    renderBarBloom,
    renderInteriorMood,
    renderVolumetricBeamsAndMotes,
    renderLedgeLighting,
    renderPostFX
  };
}
