// Living watercolor cabin props driven by shared motion.js physics.
// All anchors are measured directly from public/assets/coach_frame.png (2000 x 1125)
// and stored cleanly inside COACH_CONFIG for easy future tweaking.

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

// Editable normalized (0..1) coordinates measured on public/assets/coach_frame.png (2000 x 1125)
export const COACH_CONFIG = {
  refW: 2000,
  refH: 1125,
  // Right-wall 3-pin charging socket holes center (flush charger mount)
  socket: {
    cx: 1666 / 2000, // 0.8330
    cy: 484 / 1125, // 0.4302
    brickW: 38 / 2000,
    brickH: 52 / 1125
  },
  // Left big rocker light switch center on right-wall switchboard plate
  rocker: {
    cx: 1570 / 2000, // 0.7850
    cy: 482 / 1125, // 0.4284
    w: 32 / 2000,
    h: 64 / 1125
  },
  bagHook: { x: 1504 / 2000, y: 26 / 1125, sizeH: 465 / 1125 }
};

// Exact measured anchors inside prop_bag_phone.png (2048 x 2048)
const BAG_PIVOT_U = 0.503;
const BAG_PIVOT_V = 0.088;
const PHONE_PORT_U = 0.656; // top edge charging port of phone in side mesh pocket
const PHONE_PORT_V = 0.534;

export function createPropsEngine() {
  // Pendulum state for hanging bag + phone (±1.5° - 3.5° expressive sway)
  const bag = {
    angle: 0.008,
    angVel: 0,
    dropOffset: 0
  };

  // Offscreen scratch canvas for uniformly tinting the overhanging backpack (ZERO split lighting seam!)
  const bagTintCanvas = document.createElement('canvas');
  const bagTintCtx = bagTintCanvas.getContext('2d');
  const bagShadow = document.createElement('canvas');

  // Physical rocker flip animation (0 = OFF/down, 1 = ON/up)
  let switchAnim = 1.0;

  // 12-node Verlet hanging charging cable connecting phone port (B) <-> charger brick USB port (A)
  const NODE_COUNT = 12;
  const cableNodes = [];
  let cableInitialized = false;
  let lastBrickPt = { x: 0, y: 0 };

  function initCable(pA, pB) {
    cableNodes.length = 0;
    for (let i = 0; i < NODE_COUNT; i++) {
      const t = i / (NODE_COUNT - 1);
      const sag = Math.sin(t * Math.PI) * Math.max(24, Math.abs(pB.y - pA.y) * 0.25);
      const x = lerp(pA.x, pB.x, t) + Math.sin(t * Math.PI) * 12;
      const y = lerp(pA.y, pB.y, t) + sag;
      cableNodes.push({ x, y, px: x, py: y });
    }
    cableInitialized = true;
  }

  function computeAnchors(layout) {
    const cr = layout.coachRect;
    const hookX = cr.x + COACH_CONFIG.bagHook.x * cr.w;
    const hookY = cr.y + COACH_CONFIG.bagHook.y * cr.h;
    const bagSize = COACH_CONFIG.bagHook.sizeH * cr.h;

    // Anchor Point B: Exact smartphone charging port moving in strict lockstep with bag pendulum
    const localPx = (PHONE_PORT_U - BAG_PIVOT_U) * bagSize;
    const localPy = (PHONE_PORT_V - BAG_PIVOT_V) * bagSize;
    const cosA = Math.cos(bag.angle);
    const sinA = Math.sin(bag.angle);
    const phoneX = hookX + localPx * cosA - localPy * sinA;
    const phoneY = hookY + bag.dropOffset + localPx * sinA + localPy * cosA;

    // Anchor Point A: Bottom USB port of wall charger brick seated flush on measured 3-pin socket
    const socketX = cr.x + COACH_CONFIG.socket.cx * cr.w;
    const socketY = cr.y + COACH_CONFIG.socket.cy * cr.h;
    const brickW = Math.max(18, COACH_CONFIG.socket.brickW * cr.w);
    const brickH = Math.max(24, COACH_CONFIG.socket.brickH * cr.h);
    const brickPortX = socketX;
    const brickPortY = socketY + brickH * 0.44;

    return {
      hookX,
      hookY,
      bagSize,
      phoneX,
      phoneY,
      phoneAngle: bag.angle,
      socketX,
      socketY,
      brickW,
      brickH,
      brickPortX,
      brickPortY
    };
  }

  function update(dt, motion, layout, nightLampOn) {
    // 1. Expressive damped bag pendulum reacting to train speed changes + rail-joint jolts (±1.5–3.5°)
    const swayDrive =
      -motion.accel * 0.14 +
      Math.sin(motion.elapsed * 1.12) * 0.025 +
      Math.sin(motion.elapsed * 0.63 + 1.1) * 0.013;
    const joltKick =
      motion.joltImpulse > 0.2
        ? Math.sin(motion.elapsed * 21) * motion.joltImpulse * 0.08
        : 0;
    const angAcc = -13.2 * bag.angle - 2.15 * bag.angVel + swayDrive * 10 + joltKick;
    bag.angVel += angAcc * dt;
    bag.angle = clamp(bag.angle + bag.angVel * dt, -0.072, 0.072);
    bag.dropOffset = clamp(motion.bumpY * .12, -.6, .6);

    // 2. Smooth rocker switch toggle flip
    const targetSw = nightLampOn ? 1 : 0;
    switchAnim += (targetSw - switchAnim) * Math.min(1, dt * 16);

    // 3. Live Verlet cable physics between Charger Brick Port (A) and Phone Port (B)
    if (!layout) return;
    const anchors = computeAnchors(layout);
    const pA = { x: anchors.brickPortX, y: anchors.brickPortY };
    const pB = { x: anchors.phoneX, y: anchors.phoneY };

    if (!cableInitialized || Math.hypot(pA.x - lastBrickPt.x, pA.y - lastBrickPt.y) > 40) {
      initCable(pA, pB);
    }
    lastBrickPt = pA;

    const chord = Math.hypot(pB.x - pA.x, pB.y - pA.y);
    const totalLen = chord * 1.2; // natural relaxed slack curve
    const segLen = totalLen / (NODE_COUNT - 1);

    const gravity = 880;
    const swayForce =
      -motion.accel * 260 +
      Math.sin(motion.elapsed * 1.75) * 42 +
      motion.joltImpulse * Math.sin(motion.elapsed * 18) * 60;
    const damping = 0.962;

    for (let i = 1; i < NODE_COUNT - 1; i++) {
      const n = cableNodes[i];
      const vx = (n.x - n.px) * damping;
      const vy = (n.y - n.py) * damping;
      n.px = n.x;
      n.py = n.y;
      n.x += vx + swayForce * dt * dt;
      n.y += vy + (gravity + motion.joltImpulse * 105) * dt * dt;
    }

    for (let iter = 0; iter < 7; iter++) {
      cableNodes[0].x = pA.x;
      cableNodes[0].y = pA.y;
      cableNodes[NODE_COUNT - 1].x = pB.x;
      cableNodes[NODE_COUNT - 1].y = pB.y;

      for (let i = 0; i < NODE_COUNT - 1; i++) {
        const a = cableNodes[i];
        const b = cableNodes[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - segLen) / d;

        if (i === 0) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else if (i === NODE_COUNT - 2) {
          a.x += dx * diff;
          a.y += dy * diff;
        } else {
          a.x += dx * diff * 0.5;
          a.y += dy * diff * 0.5;
          b.x -= dx * diff * 0.5;
          b.y -= dy * diff * 0.5;
        }
      }
    }
  }

  // Physical watercolor-matched rocker switch drawn dead-on measured left toggle on right-wall plate
  function renderWallSwitch(ctx, layout) {
    const cr = layout.coachRect;
    const swX = cr.x + COACH_CONFIG.rocker.cx * cr.w;
    const swY = cr.y + COACH_CONFIG.rocker.cy * cr.h;
    const swW = Math.max(14, COACH_CONFIG.rocker.w * cr.w);
    const swH = Math.max(26, COACH_CONFIG.rocker.h * cr.h);

    ctx.save();
    ctx.fillStyle = 'rgba(38, 35, 30, 0.78)';
    ctx.fillRect(swX - swW * 0.56, swY - swH * 0.54, swW * 1.12, swH * 1.08);

    const grad = ctx.createLinearGradient(0, swY - swH * 0.5, 0, swY + swH * 0.5);
    if (switchAnim >= 0.5) {
      grad.addColorStop(0.0, '#dfd6be');
      grad.addColorStop(0.45, '#c6baa0');
      grad.addColorStop(0.55, '#8c816b');
      grad.addColorStop(1.0, '#6e6552');
    } else {
      grad.addColorStop(0.0, '#6d6451');
      grad.addColorStop(0.45, '#8e836c');
      grad.addColorStop(0.55, '#c6baa0');
      grad.addColorStop(1.0, '#dcd3bc');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(swX - swW * 0.44, swY - swH * 0.44, swW * 0.88, swH * 0.88);

    ctx.strokeStyle = 'rgba(26, 23, 20, 0.82)';
    ctx.lineWidth = Math.max(1, swW * 0.06);
    ctx.strokeRect(swX - swW * 0.44, swY - swH * 0.44, swW * 0.88, swH * 0.88);

    const midY = swY + lerp(swH * 0.055, -swH * 0.055, switchAnim);
    ctx.beginPath();
    ctx.moveTo(swX - swW * 0.42, midY);
    ctx.lineTo(swX + swW * 0.42, midY);
    ctx.strokeStyle = 'rgba(32, 28, 24, 0.52)';
    ctx.stroke();

    const dotY = swY - swH * 0.68;
    ctx.beginPath();
    ctx.arc(swX, dotY, Math.max(2.1, swW * 0.12), 0, Math.PI * 2);
    if (switchAnim > 0.25) {
      ctx.fillStyle = `rgba(122, 192, 255, ${(0.88 * switchAnim).toFixed(3)})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(swX, dotY, Math.max(5.5, swW * 0.34), 0, Math.PI * 2);
      ctx.fillStyle = `rgba(92, 168, 255, ${(0.36 * switchAnim).toFixed(3)})`;
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(42, 44, 48, 0.72)';
      ctx.fill();
    }
    ctx.restore();
  }

  // Hanging olive-slate canvas backpack + phone with rich contrast, real down-right wall shadow
  // matching the painted steel bottle holder, and directional 3D rim/underside shading!
  function renderHangingBag(ctx, layout, assets, elapsedSec, ambientTint, blueLampStrength, openFrac, skyInfo) {
    const img = assets && assets.bagPhone;
    if (!img || layout.coachRect.x + layout.coachRect.w * .65 > layout.width + 10) return;
    const anchors = computeAnchors(layout);
    const { hookX, hookY, bagSize } = anchors;
    const palette = skyInfo?.palette;
    const sunVis = skyInfo?.sun?.visibility || 0;
    const warmAmt = palette?.warmEvent || 0;
    const dayAmt = palette?.day || 0;

    const px = BAG_PIVOT_U * bagSize;
    const py = BAG_PIVOT_V * bagSize;

    // Render richly shaded, uniformly tinted bag onto offscreen buffer (preserves exact RGBA alpha)
    const bufDim = Math.max(128, Math.min(640, Math.round(bagSize * 1.15)));
    if (bagTintCanvas.width !== bufDim || bagTintCanvas.height !== bufDim) {
      bagTintCanvas.width = bufDim;
      bagTintCanvas.height = bufDim;
      // Cache the actual silhouette. The broad shadow follows the bag's
      // pendulum, the narrower contact shadow stays near the straps.
      bagShadow.width = bagShadow.height = bufDim;
      const shadow = bagShadow.getContext('2d');
      shadow.filter = 'blur(' + bufDim * .014 + 'px)';
      shadow.drawImage(img, 0, 0, bufDim, bufDim);
      shadow.filter = 'none';
      shadow.globalCompositeOperation = 'source-in';
      shadow.fillStyle = '#0a111c';
      shadow.fillRect(0, 0, bufDim, bufDim);
    }
    bagTintCtx.clearRect(0, 0, bufDim, bufDim);
    bagTintCtx.globalCompositeOperation = 'source-over';
    bagTintCtx.drawImage(img, 0, 0, bufDim, bufDim);

    // Match the wall's multiply pass. Restore the original alpha after
    // multiplication so no tinted rectangle surrounds the cutout.
    bagTintCtx.globalCompositeOperation = 'multiply';
    bagTintCtx.fillStyle = rgb(ambientTint.color, clamp(ambientTint.alpha, 0, .92));
    bagTintCtx.fillRect(0, 0, bufDim, bufDim);
    bagTintCtx.globalCompositeOperation = 'destination-in';
    bagTintCtx.drawImage(img, 0, 0, bufDim, bufDim);

    // 3. Directional 3D shading across backpack: deeper right/lower underside, subtle lit left window edge
    bagTintCtx.globalCompositeOperation = 'source-atop';
    const shadeGrad = bagTintCtx.createLinearGradient(bufDim * 0.12, bufDim * 0.12, bufDim * 0.88, bufDim * 0.92);
    shadeGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    shadeGrad.addColorStop(0.45, 'rgba(10, 12, 16, 0.08)');
    shadeGrad.addColorStop(0.78, 'rgba(8, 10, 16, 0.28)');
    shadeGrad.addColorStop(1.0, 'rgba(6, 8, 14, 0.42)');
    bagTintCtx.fillStyle = shadeGrad;
    bagTintCtx.fillRect(0, 0, bufDim, bufDim);

    // Subtle soft blue night-lamp touch strictly on upper-right side at night (keeps darks deep!)
    if (blueLampStrength > 0.04) {
      const bGrad = bagTintCtx.createRadialGradient(bufDim * 0.72, bufDim * 0.24, 6, bufDim * 0.66, bufDim * 0.34, bufDim * 0.48);
      bGrad.addColorStop(0, `rgba(108, 170, 248, ${(0.18 * blueLampStrength).toFixed(3)})`);
      bGrad.addColorStop(1, 'rgba(64, 120, 210, 0)');
      bagTintCtx.fillStyle = bGrad;
      bagTintCtx.fillRect(0, 0, bufDim, bufDim);
    }

    // Gentle warm light rim hugging ONLY the left edge facing the window during sunrise, day & sunset
    const leftRimAmt = clamp(Math.max(sunVis * 0.95, warmAmt * 0.75, dayAmt * 0.45), 0, 1) * openFrac;
    if (leftRimAmt > 0.08) {
      const rimCol = warmAmt > 0.16
        ? (palette?.sunCore || [255, 224, 152])
        : [252, 244, 224];
      const wGrad = bagTintCtx.createLinearGradient(bufDim * 0.22, bufDim * 0.42, bufDim * 0.56, bufDim * 0.48);
      wGrad.addColorStop(0.0, rgb(rimCol, 0.14 * leftRimAmt));
      wGrad.addColorStop(0.5, rgb(rimCol, 0.045 * leftRimAmt));
      wGrad.addColorStop(1.0, rgb(rimCol, 0));
      bagTintCtx.fillStyle = wGrad;
      bagTintCtx.fillRect(0, 0, bufDim, bufDim);
    }
    bagTintCtx.globalCompositeOperation = 'source-over';

    // Project only onto solid wall, never onto distant scenery.
    ctx.save();
    const ap = layout.aperture;
    ctx.beginPath();
    ctx.rect(-30, -30, layout.width + 60, layout.height + 60);
    ctx.roundRect(ap.x, ap.y, ap.w, ap.h, layout.cornerRadius);
    ctx.clip('evenodd');
    ctx.translate(hookX, hookY);
    ctx.rotate(bag.angle);
    ctx.globalAlpha = .31 - .1 * (palette?.night || 0);
    ctx.drawImage(bagShadow, -px + bagSize * .065, -py + bagSize * .036, bagSize, bagSize);
    ctx.globalAlpha = .24;
    ctx.drawImage(bagShadow, -px + bagSize * .013, -py + bagSize * .009, bagSize, bagSize);
    ctx.globalAlpha = 1;

    // Tighter contact shadow right near hook mount & upper straps
    const shHook = ctx.createRadialGradient(0, bagSize * 0.07, 2, 2, bagSize * 0.09, bagSize * 0.09);
    shHook.addColorStop(0.0, 'rgba(5, 7, 12, 0.52)');
    shHook.addColorStop(1.0, 'rgba(5, 7, 12, 0)');
    ctx.fillStyle = shHook;
    ctx.beginPath();
    ctx.arc(2, bagSize * 0.09, bagSize * 0.09, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 5. Draw backpack + subtle anchored hook screw + charging LED pulse
    ctx.save();
    ctx.translate(hookX, hookY + bag.dropOffset);
    ctx.rotate(bag.angle);

    ctx.drawImage(bagTintCanvas, -px, -py, bagSize, bagSize);

    // Subtle charging screen-edge / LED pulse on smartphone inside side mesh pocket
    const ledX = (PHONE_PORT_U - BAG_PIVOT_U) * bagSize - bagSize * 0.012;
    const ledY = (PHONE_PORT_V - BAG_PIVOT_V) * bagSize + bagSize * 0.02;
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(elapsedSec * 2.1));

    const glowGrad = ctx.createRadialGradient(ledX, ledY, 1, ledX, ledY, bagSize * 0.032);
    glowGrad.addColorStop(0.0, `rgba(128, 224, 176, ${(0.52 * pulse).toFixed(3)})`);
    glowGrad.addColorStop(0.45, `rgba(88, 188, 152, ${(0.2 * pulse).toFixed(3)})`);
    glowGrad.addColorStop(1.0, 'rgba(88, 188, 152, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(ledX, ledY, bagSize * 0.032, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(184, 252, 214, ${(0.76 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(ledX, ledY, Math.max(1.6, bagSize * 0.004), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Solid tiny steel hook anchor plate pinned stationary against the coach wall (doesn't detach when bag swings!)
    ctx.save();
    ctx.fillStyle = 'rgba(20, 24, 30, 0.72)';
    ctx.beginPath();
    ctx.arc(hookX + 1.5, hookY + 1.5, Math.max(4, bagSize * 0.012), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(82, 92, 102, 0.9)';
    ctx.beginPath();
    ctx.arc(hookX, hookY, Math.max(3.2, bagSize * 0.0095), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Flush-mounted wall charger brick + live swinging Verlet charging cable (A -> B)
  function renderChargerAndCable(ctx, layout, ambientTint) {
    if (!cableInitialized || cableNodes.length < 2) return;
    const anchors = computeAnchors(layout);
    const { socketX, socketY, brickW, brickH, phoneAngle } = anchors;

    // Harmonize muted cord & charger brick tones with exact cabin ambient time-of-day lighting
    const tintAmt = ambientTint ? clamp(ambientTint.alpha * 0.72, 0, 0.72) : 0;
    const mixWithAmb = (c) => {
      if (!ambientTint || tintAmt <= 0.01) return rgb(c);
      return rgb([
        Math.round(lerp(c[0], c[0] * (ambientTint.color[0] / 255), tintAmt)),
        Math.round(lerp(c[1], c[1] * (ambientTint.color[1] / 255), tintAmt)),
        Math.round(lerp(c[2], c[2] * (ambientTint.color[2] / 255), tintAmt))
      ]);
    };

    ctx.save();

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Wall drop shadow
    ctx.beginPath();
    ctx.moveTo(cableNodes[0].x + 5, cableNodes[0].y + 7);
    for (let i = 1; i < cableNodes.length - 1; i++) {
      const xc = (cableNodes[i].x + cableNodes[i + 1].x) * 0.5 + 5;
      const yc = (cableNodes[i].y + cableNodes[i + 1].y) * 0.5 + 7;
      ctx.quadraticCurveTo(cableNodes[i].x + 5, cableNodes[i].y + 7, xc, yc);
    }
    ctx.lineTo(cableNodes[NODE_COUNT - 1].x + 5, cableNodes[NODE_COUNT - 1].y + 7);
    ctx.strokeStyle = 'rgba(10, 14, 22, 0.34)';
    ctx.lineWidth = Math.max(3.4, brickW * 0.16);
    ctx.stroke();

    // Hand-inked cable outline
    ctx.beginPath();
    ctx.moveTo(cableNodes[0].x, cableNodes[0].y);
    for (let i = 1; i < cableNodes.length - 1; i++) {
      const xc = (cableNodes[i].x + cableNodes[i + 1].x) * 0.5;
      const yc = (cableNodes[i].y + cableNodes[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(cableNodes[i].x, cableNodes[i].y, xc, yc);
    }
    ctx.lineTo(cableNodes[NODE_COUNT - 1].x, cableNodes[NODE_COUNT - 1].y);
    ctx.strokeStyle = 'rgba(24, 26, 28, 0.79)';
    ctx.lineWidth = Math.max(3.6, brickW * 0.16);
    ctx.stroke();

    // Muted cream/grey insulated watercolor cord (harmonized with time-of-day tint)
    ctx.strokeStyle = mixWithAmb([168, 167, 154]);
    ctx.lineWidth = Math.max(1.8, brickW * 0.085);
    ctx.stroke();

    // Plug connector collar locked solidly to phone charging port (Anchor B)
    const tip = cableNodes[NODE_COUNT - 1];
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(phoneAngle);
    ctx.fillStyle = mixWithAmb([48, 52, 58]);
    ctx.beginPath();
    ctx.roundRect(-3.4, -5.8, 6.8, 9.5, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(18, 20, 22, 0.9)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Wall charger brick seated flush on measured 3-pin socket holes (Anchor A)
    const bx = socketX - brickW * 0.5;
    const by = socketY - brickH * 0.44;

    ctx.fillStyle = 'rgba(12, 12, 14, 0.44)';
    ctx.beginPath();
    ctx.roundRect(bx + 2.5, by + 3.5, brickW, brickH, 4.5);
    ctx.fill();

    const brGrad = ctx.createLinearGradient(bx, by, bx + brickW, by + brickH);
    brGrad.addColorStop(0.0, mixWithAmb([216, 211, 198]));
    brGrad.addColorStop(0.65, mixWithAmb([182, 176, 162]));
    brGrad.addColorStop(1.0, mixWithAmb([140, 135, 123]));
    ctx.fillStyle = brGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, brickW, brickH, 4.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(26, 24, 22, 0.88)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = mixWithAmb([139, 138, 130]);
    ctx.fillRect(bx + 3, by + brickH * 0.72, brickW - 6, brickH * 0.14);
    ctx.fillStyle = mixWithAmb([48, 50, 56]);
    ctx.beginPath();
    ctx.roundRect(socketX - 3.2, by + brickH - 2, 6.4, 8, 2);
    ctx.fill();

    ctx.restore();
  }

  return {
    update,
    renderWallSwitch,
    renderChargerAndCable,
    renderHangingBag
  };
}
