// Shared organic Indian sleeper train physics engine.
// Calm realistic cruising pace with expressive rhythmic "da-dum ... da-dum" track-joint bumps
// driving cabin micro-sway, hanging bag pendulum (±1.5–3.5°), charging wire swing,
// bottle water sloshing, and occasional bottle micro-hops inside the steel holder.

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function createMotionEngine() {
  let elapsed = 0;
  let speed = 0.94; // calm drifting cruise speed (0.74x .. 1.20x)
  let prevSpeed = 0.94;
  let accel = 0;
  let distance = 0;

  // Expressive smoothly damped cabin vertical suspension for rhythmic "da-dum ... da-dum" joints
  let bumpY = 0;
  let bumpVel = 0;
  let joltImpulse = 0;
  let bottleHopTrigger = 0; // pulsed briefly on stronger rail-joint jolts

  let nextJointTimer = 0.72;
  let secondPulseTimer = -1;
  let currentPairIntensity = 1.0;

  let swayX = 0;
  let swayRot = 0;

  function update(dt) {
    elapsed += dt;
    prevSpeed = speed;

    // Gentle non-repeating organic cruising speed drift (calm, never frantic)
    const drift =
      Math.sin(elapsed * 0.21) * 0.14 +
      Math.sin(elapsed * 0.088 + 1.4) * 0.085 +
      Math.cos(elapsed * 0.37 + 0.5) * 0.045;
    const targetSpeed = clamp(0.95 + drift, 0.74, 1.2);
    speed += (targetSpeed - speed) * Math.min(1, dt * 1.5);

    accel = (speed - prevSpeed) / Math.max(0.001, dt);

    // Calm medium logical train scroll speed (~225 px/s * speed multiplier)
    distance += dt * 225 * speed;

    // Rhythmic randomized double-pulse "da-dum ... da-dum" track-joint bumps (~2px - 4px)
    joltImpulse *= Math.pow(0.012, dt);
    bottleHopTrigger *= Math.pow(0.005, dt);

    nextJointTimer -= dt * speed;
    if (nextJointTimer <= 0) {
      currentPairIntensity = 0.68 + Math.random() * 0.5;
      bumpVel += 32 * currentPairIntensity;
      joltImpulse = Math.max(joltImpulse, 0.85 * currentPairIntensity);
      if (currentPairIntensity > 0.84) {
        bottleHopTrigger = currentPairIntensity;
      }
      secondPulseTimer = 0.15 + Math.random() * 0.032; // crisp double-pulse spacing
      nextJointTimer = 1.15 + Math.random() * 0.62;
    }

    if (secondPulseTimer > 0) {
      secondPulseTimer -= dt * speed;
      if (secondPulseTimer <= 0) {
        bumpVel += 23 * currentPairIntensity;
        joltImpulse = Math.max(joltImpulse, 0.65 * currentPairIntensity);
        if (currentPairIntensity > 0.92) {
          bottleHopTrigger = Math.max(bottleHopTrigger, currentPairIntensity * 0.8);
        }
        secondPulseTimer = -1;
      }
    }

    // Smoothly damped spring suspension (~2px - 4.2px vertical bounce, soothing & realistic)
    const kSpring = 44;
    const damping = 8.4;
    const springAcc = -kSpring * bumpY - damping * bumpVel;
    bumpVel += springAcc * dt;
    bumpY += bumpVel * dt;
    bumpY = clamp(bumpY, -4.2, 4.2);

    // Organic lateral coach sway & subtle roll
    const microY = Math.sin(elapsed * 1.85 + 0.8) * 0.72;
    swayX =
      Math.sin(elapsed * 0.96) * 1.65 +
      Math.sin(elapsed * 2.25 + 1.1) * 0.58 * speed;
    swayRot = Math.sin(elapsed * 0.72) * 0.0012 + bumpY * 0.00024;

    return {
      elapsed,
      speed,
      accel,
      distance,
      swayX,
      swayY: clamp(bumpY + microY, -4.4, 4.4),
      bumpY,
      swayRot,
      joltImpulse,
      bottleHopTrigger
    };
  }

  return {
    update,
    getState: () => ({
      elapsed,
      speed,
      accel,
      distance,
      swayX,
      swayY: clamp(bumpY + Math.sin(elapsed * 1.85 + 0.8) * 0.72, -4.4, 4.4),
      bumpY,
      swayRot,
      joltImpulse,
      bottleHopTrigger
    })
  };
}
