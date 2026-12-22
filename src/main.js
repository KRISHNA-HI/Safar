import './style.css';
import { createAssetStore } from './engine/assets.js';
import { createMotionEngine } from './engine/motion.js';
import { createWeatherEngine } from './engine/weather.js';
import { createSkyEngine } from './engine/sky.js';
import { createLandscapeEngine } from './engine/landscape.js';
import { createWindowEngine } from './engine/window.js';
import { createPropsEngine } from './engine/props.js';
import { createLightingEngine } from './engine/lighting.js';
import { createRadioEngine } from './engine/radio.js';
import { createUI } from './ui.js';

const CYCLE_DURATION_SEC = {
  normal: 15 * 60, // 1 full 24-hour cycle in 15 minutes
  fast: 2 * 60 // Speed Up: 1 full 24-hour cycle in 2 minutes
};

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d', { alpha: false });
const uiRoot = document.getElementById('ui-root');

const assets = createAssetStore();
const motion = createMotionEngine();
const sky = createSkyEngine();
const landscape = createLandscapeEngine();
const trainWindow = createWindowEngine();
const props = createPropsEngine();
const lighting = createLightingEngine();

const state = {
  hour: 2.0, // Continuous 0.0 -> 24.0 hour loop; starts at 02:00 AM
  speedMode: 'normal', // 'normal' | 'fast'
  isTimePaused: false, // Freezes ONLY the 24-hour sky/lighting/weather clock
  nightLampOn: true, // Toggled by clicking the left rocker switch on right wall
  nightLampLevel: 1.0,
  width: 0,
  height: 0,
  dpr: 1,
  lastFrameMs: 0,
  rafId: null
};

const weather = createWeatherEngine(state.hour);
const radio = createRadioEngine();

const ui = createUI(uiRoot, {
  onToggleSpeedUp() {
    // Smoothly change clock rate from the current moment (NEVER reset or jump!)
    state.speedMode = state.speedMode === 'fast' ? 'normal' : 'fast';
    ui.update(state);
  },
  onToggleTimePause() {
    state.isTimePaused = !state.isTimePaused;
    ui.update(state);
  },
  onRadioPlayPause() {
    radio.togglePlay();
  },
  onRadioPrev() {
    radio.prev();
  },
  onRadioNext() {
    radio.next();
  },
  onRadioToggleMute() {
    radio.toggleMute();
  },
  onRadioVolume(vol) {
    radio.setVolume(vol);
  },
  onTime(hour) {
    state.hour = hour;
    ui.update(state);
  },
  onLamp() {
    state.nightLampOn = !state.nightLampOn;
  },
  onSelectStation(id) {
    radio.selectStation(id);
  },
  onSeek(seconds) {
    radio.seek(seconds);
  }
});

radio.subscribe((radioState) => {
  ui.updateRadio(radioState);
});


function resize() {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width || window.innerWidth));
  const h = Math.max(1, Math.round(rect.height || window.innerHeight));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  state.width = w;
  state.height = h;
  state.dpr = dpr;

  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  trainWindow.computeLayout(w, h);
}

function getCanvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: e.clientX - rect.left,
    y: e.clientY - rect.top
  };
}

canvas.addEventListener('pointerdown', (e) => {
  const pt = getCanvasPoint(e);

  if (trainWindow.isPointOverSwitch(pt.x, pt.y)) {
    state.nightLampOn = !state.nightLampOn;
    return;
  }

  if (trainWindow.onPointerDown(pt.x, pt.y, e.pointerId)) {
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-dragging');
    ui.hideShutterHint();
  }
});

canvas.addEventListener('pointermove', (e) => {
  const pt = getCanvasPoint(e);
  if (trainWindow.onPointerMove(pt.x, pt.y, e.pointerId)) {
    return;
  }
  if (trainWindow.isPointOverSwitch(pt.x, pt.y)) {
    canvas.style.cursor = 'pointer';
  } else if (trainWindow.isPointOverShutter(pt.x, pt.y)) {
    canvas.style.cursor = 'grab';
  } else {
    canvas.style.cursor = 'default';
  }
});

function endDrag(e) {
  if (trainWindow.onPointerUp(e.pointerId)) {
    canvas.classList.remove('is-dragging');
    if (canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }
  }
}

canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('lostpointercapture', endDrag);

function renderFrame(nowMs, motionState) {
  const { width, height } = state;
  const layout = trainWindow.getLayout();
  if (!layout) return;

  const shutterState = trainWindow.getShutterState();

  ctx.fillStyle = '#060911';
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width * 0.5 + motionState.swayX, height * 0.5 + motionState.swayY);
  ctx.rotate(motionState.swayRot);
  ctx.translate(-width * 0.5, -height * 0.5);

  // --- Exterior layers clipped behind coach_frame.png window cutout ---
  ctx.save();
  trainWindow.clipAperture(ctx, layout);

  const skyInfo = sky.render(ctx, layout.aperture, state.hour, motionState.elapsed, assets, weather);
  const landSignals = landscape.render(ctx, layout.aperture, skyInfo, motionState, assets);
  trainWindow.renderGlassReflection(ctx, layout, skyInfo.palette, motionState.elapsed);
  trainWindow.renderGrillBars(ctx, layout, skyInfo, assets);

  ctx.restore();

  // --- Watercolor coach interior wall, seats, bottle holder, switchboard & 5 iron bars ---
  trainWindow.renderFrameAndWall(ctx, layout, skyInfo, assets);

  // Single broad radial sun-bloom over iron bars (gold sunrise & reddish sunset)
  lighting.renderBarBloom(ctx, layout, skyInfo, shutterState, landSignals);

  // Draggable watercolor shutter IN FRONT of the 5 grill bars, clipped inside window opening
  trainWindow.renderShutter(ctx, layout, skyInfo, assets);

  // Interior rocker switch inside unified coach mood pass
  props.renderWallSwitch(ctx, layout);

  // Cohesive 24-hour interior lighting across coach wall, shutter & switch
  lighting.renderInteriorMood(ctx, layout, skyInfo, shutterState, state.nightLampLevel, landSignals);

  // Overhanging backpack rendered with uniform offscreen 24-hour tint (zero split seam)
  const openFrac = Math.max(0, Math.min(1, 1 - shutterState.position));
  const ambTint = lighting.getInteriorAmbient(skyInfo.palette);
  props.renderHangingBag(
    ctx,
    layout,
    assets,
    motionState.elapsed,
    ambTint,
    state.nightLampLevel * skyInfo.palette.lampScale,
    openFrac,
    skyInfo
  );
  // Charger brick & live Verlet cord rendered cleanly over the bag pocket with matched tint
  props.renderChargerAndCable(ctx, layout, ambTint);

  // Soft shafts of sunlight and dust motes at sunrise and sunset
  lighting.renderVolumetricBeamsAndMotes(
    ctx,
    layout,
    skyInfo,
    shutterState,
    landSignals,
    motionState.elapsed
  );

  // Reflected light along the window sill
  lighting.renderLedgeLighting(ctx, layout, skyInfo, shutterState);

  ctx.restore();

  // Fine cinema film-grain overlay + soft radial cabin corner vignette
  lighting.renderPostFX(ctx, width, height, nowMs);
}

function tick(nowMs) {
  if (!state.lastFrameMs) state.lastFrameMs = nowMs;
  const elapsed = Math.max(0, (nowMs - state.lastFrameMs) / 1000);
  const dt = Math.min(.05, elapsed);
  state.lastFrameMs = nowMs;

  let simHoursDelta = 0;
  if (!state.isTimePaused) {
    const cycleSec = CYCLE_DURATION_SEC[state.speedMode];
    simHoursDelta = (elapsed * 24) / cycleSec;
    state.hour = (state.hour + simHoursDelta) % 24;
  }
  // All weather timers strictly driven from simHoursDelta (freezes cleanly when Time is paused!)
  weather.update(simHoursDelta, state.hour);

  const targetLamp = state.nightLampOn ? 1 : 0;
  state.nightLampLevel += (targetLamp - state.nightLampLevel) * Math.min(1, dt * 10);

  // Train, scenery, poles, bumps, bag sway, and charging wire keep moving continuously even when time is paused!
  const motionState = motion.update(dt);
  trainWindow.update(dt);
  props.update(dt, motionState, trainWindow.getLayout(), state.nightLampOn);
  renderFrame(nowMs, motionState);
  ui.update(state);

  state.rafId = requestAnimationFrame(tick);
}

document.addEventListener('visibilitychange', () => { state.lastFrameMs = 0; });
resize();
window.addEventListener('resize', resize, { passive: true });
ui.update(state);
function start() {
  if (!assets.ready) return requestAnimationFrame(start);
  tick(performance.now());
  document.body.classList.add('ready');
}
start();
