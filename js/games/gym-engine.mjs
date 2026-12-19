// Pure frame-rate-independent rapid-tap heavy barbell lift simulation.
export const WEIGHTS = Object.freeze([
  { kg: 120, label: "120 kg · Warm-up", time: 7.5, gravity: 0.3, impulse: 0.068, sticking: 1.15 },
  { kg: 150, label: "150 kg · Working set", time: 7.0, gravity: 0.42, impulse: 0.068, sticking: 1.16 },
  { kg: 180, label: "180 kg · PR attempt", time: 6.8, gravity: 0.5, impulse: 0.066, sticking: 1.16 },
  { kg: 210, label: "210 kg · Max effort", time: 6.5, gravity: 0.57, impulse: 0.065, sticking: 1.16 },
]);

export function createGymLift() {
  let weightIndex = 1; // Default to 150 kg — genuinely challenging out of the gate.
  let state = null;
  let events = [];
  let tapTimes = [];

  function spec() {
    return WEIGHTS[weightIndex];
  }

  function reset(startActive = false) {
    const cfg = spec();
    events = [];
    tapTimes = [];
    state = {
      phase: startActive ? "lifting" : "ready",
      kg: cfg.kg,
      weightIndex,
      barY: 0,
      velocity: 0,
      timeLeft: cfg.time,
      totalTime: cfg.time,
      elapsed: 0,
      taps: 0,
      peakY: 0,
      inStickingPoint: false,
      shake: 0,
      flex: 0,
      feedback: startActive
        ? `Drive ${cfg.kg} kg past the lockout line before time runs out!`
        : `Tap Space or Push rapidly to lock out ${cfg.kg} kg before the timer hits zero.`,
    };
    return getState();
  }

  function setWeight(kg) {
    const idx = WEIGHTS.findIndex((w) => w.kg === Number(kg));
    if (idx !== -1) weightIndex = idx;
    return reset(false);
  }

  function nextWeight() {
    if (weightIndex < WEIGHTS.length - 1) weightIndex++;
    return reset(false);
  }

  function start() {
    return reset(true);
  }

  function push() {
    if (state.phase === "ready") {
      reset(true);
    }
    if (state.phase !== "lifting") return false;
    const cfg = spec();
    state.taps++;
    tapTimes.push(state.elapsed);
    // Keep only recent 1.2s of taps for responsive live TPS readout
    const cutoff = state.elapsed - 1.2;
    while (tapTimes.length && tapTimes[0] < cutoff) tapTimes.shift();

    // Slightly harder push inside the sticking point (60% - 88%)
    const stickingDrag =
      state.barY >= 0.6 && state.barY <= 0.88 ? 0.9 : 1.0;
    state.barY = Math.min(1.04, state.barY + cfg.impulse * stickingDrag);
    state.velocity = Math.min(1.2, state.velocity + 0.28);
    state.flex = Math.min(1, state.flex + 0.35);
    if (state.barY > state.peakY) state.peakY = Math.min(1, state.barY);

    events.push({ type: "push", barY: state.barY, taps: state.taps });

    if (state.barY >= 1.0) {
      state.barY = 1.0;
      state.phase = "won";
      state.shake = 0.7;
      const used = (state.totalTime - state.timeLeft).toFixed(2);
      state.feedback = `LOCKOUT! ${state.kg} kg pressed in ${used}s (${state.taps} taps).`;
      events.push({ type: "win", kg: state.kg, timeUsed: Number(used), taps: state.taps });
    }
    return true;
  }

  function step(rawDt) {
    const dt = Math.max(0, Math.min(0.1, Number(rawDt) || 0));
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3.0);
    if (state.flex > 0) state.flex = Math.max(0, state.flex - dt * 3.5);
    if (state.phase !== "lifting") return getState();

    const cfg = spec();
    state.elapsed += dt;
    state.timeLeft = Math.max(0, state.timeLeft - dt);

    const cutoff = state.elapsed - 1.2;
    while (tapTimes.length && tapTimes[0] < cutoff) tapTimes.shift();

    const inStick = state.barY >= 0.6 && state.barY <= 0.88;
    state.inStickingPoint = inStick;
    const pull = cfg.gravity * (inStick ? cfg.sticking : 1.0);
    // Smooth momentum decay + heavy gravitational pull
    state.velocity = Math.max(-pull * 1.4, state.velocity - pull * 2.2 * dt);
    state.barY = Math.max(0, state.barY - pull * dt);

    if (inStick) {
      state.shake = Math.max(state.shake, 0.22);
    }

    if (state.timeLeft <= 0 && state.barY < 1.0) {
      state.phase = "lost";
      state.barY = 0;
      state.shake = 0.85;
      const pct = Math.round(state.peakY * 100);
      state.feedback = `Time up! Bar dropped at ${pct}% height. Shake it off and try ${state.kg} kg again.`;
      events.push({ type: "fail", kg: state.kg, peakY: state.peakY });
    }
    return getState();
  }

  function getState() {
    const windowSec = Math.min(1.2, Math.max(0.4, state.elapsed));
    const tps =
      state.phase === "lifting" && state.elapsed > 0.15
        ? Number((tapTimes.length / windowSec).toFixed(1))
        : 0;
    return {
      ...state,
      tps,
      hasNext: weightIndex < WEIGHTS.length - 1,
      nextKg: WEIGHTS[Math.min(WEIGHTS.length - 1, weightIndex + 1)].kg,
    };
  }

  function takeEvents() {
    const out = events;
    events = [];
    return out;
  }

  reset(false);
  return {
    start,
    reset,
    push,
    step,
    setWeight,
    nextWeight,
    getState,
    takeEvents,
  };
}
