// Watercolor Indian sleeper coach window frame (public/assets/coach_frame.png with side-lower berth,
// bottle holder, charging socket & 5 horizontal grill bars), draggable louvered metal shutter
// (public/assets/shutter.png) with smooth mouse + touch physics, micro-sway, and night glass reflection.

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function rgb(c, a = 1) {
  if (a >= 0.999) return `rgb(${c[0]},${c[1]},${c[2]})`;
  return `rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;
}

function lerpColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t))
  ];
}

function addRoundedRectSubpath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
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

function roundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  addRoundedRectSubpath(ctx, x, y, w, h, r);
}

// Exact measured pixel coordinates inside public/assets/coach_frame.png (2000 x 1125)
const COACH_W = 2000;
const COACH_H = 1125;
const APERTURE_NORM = {
  left: 564 / COACH_W,
  right: 1435 / COACH_W,
  top: 190 / COACH_H,
  bottom: 844 / COACH_H
};
const BAR_Y_NORMS = [
  287 / COACH_H,
  404 / COACH_H,
  522 / COACH_H,
  639.5 / COACH_H,
  753 / COACH_H
];
// Inner window sill ledge bounds inside coach_frame.png
const LEDGE_NORM = {
  topY: 844 / COACH_H,
  botY: 916 / COACH_H,
  leftX: 540 / COACH_W,
  rightX: 1460 / COACH_W
};
// Painted left big rocker light switch hitbox on right-wall switchboard plate (2000 x 1125)
const SWITCH_NORM = {
  left: 1544 / COACH_W,
  right: 1612 / COACH_W,
  top: 432 / COACH_H,
  bottom: 530 / COACH_H
};

export function createWindowEngine() {
  // 0.0 = fully open/raised, 1.0 = fully pulled down
  const shutter = {
    position: 0.09, // subtle weathered handle peeking down beneath top pocket
    velocity: 0,
    isDragging: false,
    pointerId: null,
    dragStartY: 0,
    dragStartPos: 0,
    lastSampleY: 0,
    lastSampleTime: 0
  };

  let layout = null;

  function computeLayout(width, height) {
    const isPortrait = height > width * 1.02;
    const apWNorm = APERTURE_NORM.right - APERTURE_NORM.left;
    const apHNorm = APERTURE_NORM.bottom - APERTURE_NORM.top;

    // Slight bleed margin so subtle micro-sway never exposes viewport edges
    const bleed = 1 + Math.max(.018, 14 / Math.min(width,height));
    let coachW, coachH, coachX, coachY;

    if (isPortrait) {
      // Mobile portrait: zoom smoothly so the window fills ~92% of viewport width
      const targetApW = width * 0.92;
      coachW = (targetApW / apWNorm) * bleed;
      coachH = coachW * (COACH_H / COACH_W);
      // Keep vertical height filled gracefully if tall phone screen
      if (coachH < height * bleed) {
        coachH = height * bleed;
        coachW = coachH * (COACH_W / COACH_H);
      }
      // Center horizontally on the window aperture (symmetric in art)
      coachX = width * 0.5 - ((APERTURE_NORM.left + APERTURE_NORM.right) * 0.5) * coachW;
      // Place window nicely above bottom controls area
      coachY = height * 0.44 - ((APERTURE_NORM.top + APERTURE_NORM.bottom) * 0.5) * coachH;
      // Clamp coach top/bottom inside bleed bounds so no gap ever appears
      coachY = clamp(coachY, height - coachH + 7, -7);
    } else {
      // Desktop / landscape: cover viewport cleanly while keeping seats, charging socket, bottle holder & window framed
      const scaleCover = Math.max(width / COACH_W, height / COACH_H) * bleed;
      coachW = COACH_W * scaleCover;
      coachH = COACH_H * scaleCover;
      coachX = (width - coachW) * 0.5;
      coachY = (height - coachH) * 0.5;
    }

    const apX = coachX + APERTURE_NORM.left * coachW;
    const apY = coachY + APERTURE_NORM.top * coachH;
    const apW = apWNorm * coachW;
    const apH = apHNorm * coachH;
    const cornerRadius = Math.max(18, Math.min(apW, apH) * 0.068);

    const barYs = BAR_Y_NORMS.map((ny) => coachY + ny * coachH);
    const barRadius = Math.max(4, Math.min(10, (11 / COACH_H) * coachH));

    layout = {
      width,
      height,
      isPortrait,
      coachRect: { x: coachX, y: coachY, w: coachW, h: coachH },
      aperture: { x: apX, y: apY, w: apW, h: apH },
      cornerRadius,
      frameThick: Math.max(22, coachW * 0.025),
      ledge: {
        topY: coachY + LEDGE_NORM.topY * coachH,
        botY: coachY + LEDGE_NORM.botY * coachH,
        topLeftX: coachX + LEDGE_NORM.leftX * coachW,
        topRightX: coachX + LEDGE_NORM.rightX * coachW,
        botLeftX: coachX + (LEDGE_NORM.leftX - 0.02) * coachW,
        botRightX: coachX + (LEDGE_NORM.rightX + 0.02) * coachW
      },
      switchRect: {
        x: coachX + SWITCH_NORM.left * coachW,
        y: coachY + SWITCH_NORM.top * coachH,
        w: (SWITCH_NORM.right - SWITCH_NORM.left) * coachW,
        h: (SWITCH_NORM.bottom - SWITCH_NORM.top) * coachH
      },
      barYs,
      barRadius
    };

    return layout;
  }

  function getSway(elapsedSec) {
    const swayX =
      Math.sin(elapsedSec * 1.15) * 1.45 +
      Math.sin(elapsedSec * 2.7 + 0.6) * 0.45;
    const railCycle = (elapsedSec % 2.45) / 2.45;
    const thump =
      railCycle < 0.08
        ? Math.sin((railCycle / 0.08) * Math.PI) * 1.55
        : railCycle > 0.11 && railCycle < 0.17
          ? Math.sin(((railCycle - 0.11) / 0.06) * Math.PI) * 0.85
          : 0;
    const swayY = Math.sin(elapsedSec * 1.9 + 1.2) * 0.95 + thump;
    const rot = Math.sin(elapsedSec * 0.82) * 0.001;
    return { x: swayX, y: swayY, rot };
  }

  function getShutterBottomY(curLayout = layout) {
    if (!curLayout) return 0;
    const { y, h } = curLayout.aperture;
    return y + clamp(shutter.position, -0.025, 1.02) * h;
  }

  function isPointOverShutter(px, py) {
    if (!layout) return false;
    const ap = layout.aperture;
    if (px < ap.x - 10 || px > ap.x + ap.w + 10) return false;
    const botY = getShutterBottomY(layout);
    const minGrabBottom = ap.y + Math.max(66, ap.h * 0.18);
    return py >= ap.y - 18 && py <= Math.max(botY + 28, minGrabBottom);
  }

  function isPointOverSwitch(px, py) {
    if (!layout || !layout.switchRect) return false;
    const s = layout.switchRect;
    const pad = 10;
    return px >= s.x - pad && px <= s.x + s.w + pad && py >= s.y - pad && py <= s.y + s.h + pad;
  }

  function onPointerDown(px, py, pointerId) {
    if (shutter.isDragging || !layout || !isPointOverShutter(px, py)) return false;
    shutter.isDragging = true;
    shutter.pointerId = pointerId;
    shutter.dragStartY = py;
    shutter.dragStartPos = shutter.position;
    shutter.lastSampleY = py;
    shutter.lastSampleTime = performance.now();
    shutter.velocity = 0;
    return true;
  }

  function onPointerMove(px, py, pointerId) {
    if (!shutter.isDragging || shutter.pointerId !== pointerId || !layout) return false;
    const now = performance.now();
    const apH = Math.max(1, layout.aperture.h);
    const rawPos = shutter.dragStartPos + (py - shutter.dragStartY) / apH;

    if (rawPos < 0) {
      shutter.position = rawPos * 0.18;
    } else if (rawPos > 1) {
      shutter.position = 1 + (rawPos - 1) * 0.18;
    } else {
      shutter.position = rawPos;
    }

    const dtMs = Math.max(6, now - shutter.lastSampleTime);
    const instVel = ((py - shutter.lastSampleY) / apH) / (dtMs / 1000);
    shutter.velocity = lerp(shutter.velocity, instVel, 0.52);
    shutter.lastSampleY = py;
    shutter.lastSampleTime = now;
    return true;
  }

  function onPointerUp(pointerId) {
    if (!shutter.isDragging || (pointerId !== undefined && shutter.pointerId !== pointerId)) {
      return false;
    }
    shutter.isDragging = false;
    shutter.pointerId = null;
    shutter.velocity = performance.now() - shutter.lastSampleTime > 90 ? 0 : clamp(shutter.velocity, -2.5, 2.5);
    return true;
  }

  function update(dt) {
    if (shutter.isDragging) return;

    shutter.position += shutter.velocity * dt;
    shutter.velocity *= Math.pow(0.012, dt);

    if (shutter.position < 0) {
      const overshoot = 0 - shutter.position;
      shutter.velocity += overshoot * 28 * dt;
      shutter.velocity *= Math.pow(0.008, dt);
      if (Math.abs(shutter.position) < 0.001 && Math.abs(shutter.velocity) < 0.01) {
        shutter.position = 0;
        shutter.velocity = 0;
      }
    } else if (shutter.position > 1) {
      const overshoot = shutter.position - 1;
      shutter.velocity -= overshoot * 28 * dt;
      shutter.velocity *= Math.pow(0.008, dt);
      if (Math.abs(shutter.position - 1) < 0.001 && Math.abs(shutter.velocity) < 0.01) {
        shutter.position = 1;
        shutter.velocity = 0;
      }
    } else if (Math.abs(shutter.velocity) < 0.002) {
      shutter.velocity = 0;
    }

    shutter.position = clamp(shutter.position, -0.025, 1.025);
  }

  function clipAperture(ctx, curLayout = layout) {
    const { x, y, w, h } = curLayout.aperture;
    roundedRectPath(ctx, x, y, w, h, curLayout.cornerRadius);
    ctx.clip();
  }

  // Subtle cool-blue cabin glass reflection visible at night
  function renderGlassReflection(ctx, curLayout, palette, elapsedSec) {
    const { x, y, w, h } = curLayout.aperture;
    const reflectStrength = palette.night * 0.88;
    if (reflectStrength < 0.03) return;

    ctx.save();
    ctx.fillStyle = `rgba(12, 24, 48, ${(0.09 * reflectStrength).toFixed(3)})`;
    ctx.fillRect(x, y, w, h);

    // Ghost reflection of cabin ceiling night-lamp blue tube
    const lampX = x + w * 0.72 + Math.sin(elapsedSec * 0.8) * 1.4;
    const lampY = y + h * 0.19;
    const lampGrad = ctx.createRadialGradient(lampX, lampY, 6, lampX, lampY, w * 0.44);
    lampGrad.addColorStop(0, `rgba(92, 146, 224, ${(0.15 * reflectStrength).toFixed(3)})`);
    lampGrad.addColorStop(0.4, `rgba(54, 96, 174, ${(0.07 * reflectStrength).toFixed(3)})`);
    lampGrad.addColorStop(1, 'rgba(30, 62, 128, 0)');
    ctx.fillStyle = lampGrad;
    ctx.fillRect(x, y, w, h * 0.65);

    // Faint diagonal glass sheen
    const sheenGrad = ctx.createLinearGradient(x, y, x + w * 0.72, y + h * 0.9);
    sheenGrad.addColorStop(0, 'rgba(160, 198, 255, 0)');
    sheenGrad.addColorStop(0.32, `rgba(148, 188, 245, ${(0.055 * reflectStrength).toFixed(3)})`);
    sheenGrad.addColorStop(0.38, 'rgba(148, 188, 245, 0)');
    sheenGrad.addColorStop(0.68, `rgba(128, 168, 230, ${(0.032 * reflectStrength).toFixed(3)})`);
    sheenGrad.addColorStop(0.75, 'rgba(128, 168, 230, 0)');
    ctx.fillStyle = sheenGrad;
    ctx.fillRect(x, y, w, h);

    ctx.restore();
  }

  // Fallback painted bars only while coach_frame.png is loading
  function renderGrillBars(ctx, curLayout, skyInfo, assets) {
    if (assets && assets.coachFrame && assets.coachFrame.complete && assets.coachFrame.naturalWidth > 0) {
      return; // coach_frame.png already contains the watercolor iron grill bars!
    }
    const { x, w } = curLayout.aperture;
    const { barYs, barRadius } = curLayout;
    const { palette } = skyInfo;
    const coreColor = lerpColor([10, 14, 20], [20, 17, 16], palette.warmEvent * 0.55);
    for (let i = 0; i < barYs.length; i++) {
      ctx.fillStyle = rgb(coreColor, 0.98);
      ctx.fillRect(x - 4, barYs[i] - barRadius, w + 8, barRadius * 2);
    }
  }

  // Draw the watercolor coach_frame.png (with side-lower berth, bottle holder, charging socket & 5 grill bars)
  function renderFrameAndWall(ctx, curLayout, skyInfo, assets) {
    const coachImg = assets && assets.coachFrame;
    if (coachImg && coachImg.complete && coachImg.naturalWidth > 0) {
      const cr = curLayout.coachRect;
      ctx.drawImage(coachImg, cr.x, cr.y, cr.w, cr.h);
      return;
    }

    // Minimal fallback surround while image loads
    const { width, height, aperture: ap, cornerRadius } = curLayout;
    ctx.save();
    ctx.beginPath();
    ctx.rect(-32, -32, width + 64, height + 64);
    addRoundedRectSubpath(ctx, ap.x, ap.y, ap.w, ap.h, cornerRadius);
    ctx.fillStyle = '#0d1420';
    ctx.fill('evenodd');
    ctx.restore();
  }

  // Draggable weathered watercolor louvered metal shutter (public/assets/shutter.png)
  function renderShutter(ctx, curLayout, skyInfo, assets) {
    const { x, y, w, h } = curLayout.aperture;
    const botY = getShutterBottomY(curLayout);
    const visH = botY - y;
    if (visH <= 2) return;

    const { palette, sun } = skyInfo;
    const shutterImg = assets && assets.shutter;

    ctx.save();

    // Clip cleanly inside rounded window aperture so shutter stays tucked in its track
    roundedRectPath(ctx, x, y, w, h, curLayout.cornerRadius);
    ctx.clip();

    // Soft cast shadow dropped by shutter bottom onto window bars/scenery below
    const shadowGrad = ctx.createLinearGradient(x, botY, x, botY + 22);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.fillRect(x, botY, w, 22);

    // Clip to visible lowered height of shutter
    ctx.beginPath();
    ctx.rect(x, y, w, visH);
    ctx.clip();

    if (shutterImg && shutterImg.complete && shutterImg.naturalWidth > 0) {
      // Crop just inside the painted outer rivets of shutter.png so it nests seamlessly inside coach_frame.png
      const sw = shutterImg.naturalWidth;
      const sh = shutterImg.naturalHeight;
      const cropX = sw * 0.056;
      const cropY = sh * 0.048;
      const cropW = sw * 0.888;
      const cropH = sh * 0.916;
      // Slide the full shutter panel downward cleanly so the bottom pull-handle stays anchored at botY
      ctx.drawImage(shutterImg, cropX, cropY, cropW, cropH, x, botY - h, w, h);

      // Dynamic tiny warm sunrise/sunset light glints peeking softly along the louver rows
      if (sun.visibility > 0.1 || palette.warmEvent > 0.25) {
        const leakAlpha = 0.08 + palette.warmEvent * 0.22;
        const rowCount = 8;
        const louverStart = botY - h * 0.88;
        const louverStep = (h * 0.72) / rowCount;
        for (let r = 0; r < rowCount; r++) {
          const ly = louverStart + r * louverStep;
          if (ly < y - 6 || ly > botY - h * 0.14) continue;
          const sunProx = Math.max(0, 1 - Math.abs(ly - sun.y) / (sun.radius * 3.8));
          ctx.save();
          ctx.translate(sun.x, ly);
          ctx.scale(w * .45, Math.max(3, louverStep * .17));
          const glow = ctx.createRadialGradient(0,0,0,0,0,1);
          glow.addColorStop(0, rgb(palette.sunCore, leakAlpha * (.12 + .28 * sunProx)));
          glow.addColorStop(1, rgb(palette.sunHalo, 0));
          ctx.fillStyle = glow;
          ctx.fillRect(-1,-1,2,2);
          ctx.restore();
        }
      }
    } else {
      ctx.fillStyle = '#2a3748';
      ctx.fillRect(x, y, w, visH);
    }

    // Subtle side channel depth shadows where shutter slides inside coach window track
    const leftCh = ctx.createLinearGradient(x, y, x + 16, y);
    leftCh.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
    leftCh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = leftCh;
    ctx.fillRect(x, y, 16, visH);

    const rightCh = ctx.createLinearGradient(x + w - 16, y, x + w, y);
    rightCh.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rightCh.addColorStop(1, 'rgba(0, 0, 0, 0.56)');
    ctx.fillStyle = rightCh;
    ctx.fillRect(x + w - 16, y, 16, visH);

    // Inner ambient top overhang shadow from coach header rail
    const topSh = ctx.createLinearGradient(x, y, x, y + 18);
    topSh.addColorStop(0, 'rgba(0, 0, 0, 0.5)');
    topSh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topSh;
    ctx.fillRect(x, y, w, 18);

    // Subtle bottom lip shadow/highlight edge
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(x, botY - 2, w, 2);

    ctx.restore();
  }

  return {
    computeLayout,
    getLayout: () => layout,
    getSway,
    getShutterState: () => ({
      position: shutter.position,
      isDragging: shutter.isDragging,
      bottomY: getShutterBottomY(layout)
    }),
    clipAperture,
    isPointOverShutter,
    isPointOverSwitch,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    update,
    renderGlassReflection,
    renderGrillBars,
    renderShutter,
    renderFrameAndWall
  };
}
