// Probabilistic dynamic weather engine driven strictly by 24-hour simulation clock delta (simHoursDelta).
// Uses a 4-state weighted Markov chain with randomized hold durations (2.2 - 6.5 sim-hours),
// smooth cubic smoothstep fade-in/fade-out envelopes (1.0 - 1.8 sim-hours), strictly max 2 active layers,
// and non-repeating wide horizontal gap spacing between passing cloud banks.

const STATES = ['CLEAR', 'WISPY', 'PARTLY_CLOUDY', 'CLOUDY_SPELL'];

// Requested transition probability matrix
const TRANSITION_MATRIX = {
  CLEAR:         { CLEAR: 0.30, WISPY: 0.35, PARTLY_CLOUDY: 0.25, CLOUDY_SPELL: 0.10 },
  WISPY:         { CLEAR: 0.35, WISPY: 0.20, PARTLY_CLOUDY: 0.30, CLOUDY_SPELL: 0.15 },
  PARTLY_CLOUDY: { CLEAR: 0.30, WISPY: 0.25, PARTLY_CLOUDY: 0.25, CLOUDY_SPELL: 0.20 },
  CLOUDY_SPELL:  { CLEAR: 0.20, WISPY: 0.25, PARTLY_CLOUDY: 0.30, CLOUDY_SPELL: 0.25 }
};

// Initial load weights (varied & realistic — never always cloudy)
const INITIAL_WEIGHTS = {
  CLEAR: 0.30,
  WISPY: 0.30,
  PARTLY_CLOUDY: 0.25,
  CLOUDY_SPELL: 0.15
};

const LAYER_KEYS = ['high', 'mid', 'strato', 'low'];

// Layer drift speeds in normalized window-widths per simulation hour
// (Wait: also keep gentle visual motion on pause? Prompt specifies ALL weather timers strictly
//  driven from simHoursDelta so behavior is identical in 15m/2m modes and freezes cleanly on Pause!)
// Horizontal strip scroll speeds expressed in fraction of window width per sim-hour:
const LAYER_CONFIG = {
  high:   { yFrac: -0.02, hFrac: 0.44, speedPerSimHour: 0.58, baseAlphaScale: 0.92 },
  mid:    { yFrac:  0.07, hFrac: 0.48, speedPerSimHour: 0.92, baseAlphaScale: 1.0  },
  strato: { yFrac:  0.17, hFrac: 0.46, speedPerSimHour: 1.18, baseAlphaScale: 0.96 },
  low:    { yFrac:  0.29, hFrac: 0.44, speedPerSimHour: 1.42, baseAlphaScale: 0.94 }
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function smoothstep01(t) {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function pickWeighted(weightMap) {
  const r = Math.random();
  let acc = 0;
  for (const key of STATES) {
    acc += weightMap[key];
    if (r <= acc) return key;
  }
  return 'CLEAR';
}

function isDawnOrDusk(hour) {
  return (hour >= 4.5 && hour <= 7.5) || (hour >= 17.0 && hour <= 19.5);
}

export function createWeatherEngine(initialHour = 2.0) {
  let currentState = pickWeighted(INITIAL_WEIGHTS);
  let stateTimer = 0;
  let stateDuration = randRange(2.2, 6.5);
  let simClockTotal = 0;

  // Each of the 4 cloud layers has an independent smoothstep envelope & wide-gap drifting bank position
  const layers = {};
  for (let i = 0; i < LAYER_KEYS.length; i++) {
    const key = LAYER_KEYS[i];
    layers[key] = {
      key,
      currentOpacity: 0,
      startOpacity: 0,
      targetOpacity: 0,
      fadeElapsed: 1,
      fadeDuration: 1.4,
      // Horizontal normalized cloud bank center/left offset (unit = window width)
      // Bank draws at width ~1.35..1.65; bankX scrolls right-to-left (decreasing)
      bankX: randRange(-0.15, 1.35),
      nextGap: randRange(0.42, 1.25),
      driftJitter: randRange(0.88, 1.12),
      flipX: Math.random() > 0.5
    };
  }

  function chooseTargetsForState(stateName, hour) {
    const targets = { high: 0, mid: 0, strato: 0, low: 0 };
    const twilight = isDawnOrDusk(hour);

    if (stateName === 'CLEAR') {
      // Strictly 0 active layers
      return targets;
    }

    if (stateName === 'WISPY') {
      // 1 subtle layer: high OR low (clouds_low subtly more probable during dawn/dusk)
      const lowProb = twilight ? 0.65 : 0.35;
      const pick = Math.random() < lowProb ? 'low' : 'high';
      targets[pick] = randRange(0.32, 0.52);
      return targets;
    }

    if (stateName === 'PARTLY_CLOUDY') {
      // 1 primary layer (mid OR strato), 35% probability of adding clouds_high lightly (MAX 2 layers!)
      const primary = Math.random() < 0.55 ? 'mid' : 'strato';
      targets[primary] = randRange(0.55, 0.78);
      if (Math.random() < 0.35) {
        targets.high = randRange(0.20, 0.35);
      }
      return targets;
    }

    // CLOUDY_SPELL: strictly 2 layers (mid + low OR strato + high)
    const lowComboProb = twilight ? 0.7 : 0.48;
    if (Math.random() < lowComboProb) {
      targets.mid = randRange(0.58, 0.85);
      targets.low = randRange(0.55, 0.82);
    } else {
      targets.strato = randRange(0.58, 0.84);
      targets.high = randRange(0.55, 0.78);
    }
    return targets;
  }

  function applyState(nextState, hour, immediate = false) {
    currentState = nextState;
    stateTimer = 0;
    stateDuration = randRange(2.2, 6.5);
    const targets = chooseTargetsForState(nextState, hour);

    for (const key of LAYER_KEYS) {
      const l = layers[key];
      if (immediate) {
        l.currentOpacity = targets[key];
        l.startOpacity = targets[key];
        l.targetOpacity = targets[key];
        l.fadeElapsed = 1;
        l.fadeDuration = 1.2;
      } else {
        l.startOpacity = l.currentOpacity;
        l.targetOpacity = targets[key];
        l.fadeElapsed = 0;
        l.fadeDuration = randRange(1.0, 1.8);
      }
    }
  }

  // Initialize starting weather randomly (instant envelope so frame 1 looks natural)
  applyState(currentState, initialHour, true);

  function update(simHoursDelta, hour) {
    if (simHoursDelta <= 0) return;
    simClockTotal += simHoursDelta;

    // 1. Check Markov state transition timer
    stateTimer += simHoursDelta;
    if (stateTimer >= stateDuration) {
      const nextState = pickWeighted(TRANSITION_MATRIX[currentState]);
      applyState(nextState, hour, false);
    }

    // 2. Update per-layer smoothstep fade envelopes & wide non-repeating bank drift
    for (const key of LAYER_KEYS) {
      const l = layers[key];
      if (l.fadeElapsed < l.fadeDuration) {
        l.fadeElapsed = Math.min(l.fadeDuration, l.fadeElapsed + simHoursDelta);
        const t = smoothstep01(l.fadeElapsed / Math.max(0.001, l.fadeDuration));
        l.currentOpacity = l.startOpacity + (l.targetOpacity - l.startOpacity) * t;
      } else {
        l.currentOpacity = l.targetOpacity;
      }

      // Advance single cloud bank smoothly across sky (leaves wide clear sky gaps between banks!)
      const cfg = LAYER_CONFIG[key];
      l.bankX -= simHoursDelta * cfg.speedPerSimHour * l.driftJitter;
      // Cloud bank normalized width is ~1.45; once completely past left edge, schedule generous random gap
      if (l.bankX < -1.6) {
        l.nextGap = randRange(0.45, 1.35);
        l.bankX = 1.0 + l.nextGap;
        l.driftJitter = randRange(0.86, 1.14);
        l.flipX = Math.random() > 0.5;
      }
    }
  }

  function getLayers() {
    // Strictly cap active rendered layers to MAX 2 simultaneously (even mid-crossfade)
    const all = LAYER_KEYS.map((key) => {
      const l = layers[key];
      const cfg = LAYER_CONFIG[key];
      return {
        key,
        opacity: clamp(l.currentOpacity * cfg.baseAlphaScale, 0, 0.92),
        bankX: l.bankX,
        yFrac: cfg.yFrac,
        hFrac: cfg.hFrac,
        flipX: l.flipX
      };
    });

    const activeSorted = all
      .filter((l) => l.opacity > 0.005)
      .sort((a, b) => b.opacity - a.opacity)
      .slice(0, 2);

    // Draw back-to-front by natural altitude order (high -> mid -> strato -> low)
    activeSorted.sort((a, b) => LAYER_KEYS.indexOf(a.key) - LAYER_KEYS.indexOf(b.key));
    return activeSorted;
  }

  return {
    update,
    getLayers,
    getStateName: () => currentState,
    getSimClock: () => simClockTotal
  };
}
