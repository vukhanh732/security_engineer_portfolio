import assert from "node:assert/strict";
import { createGymLift, WEIGHTS } from "../js/games/gym-engine.mjs";

const lift = createGymLift();
assert.equal(lift.getState().phase, "ready");
assert.equal(lift.getState().kg, 150);

// Slow tapping fails when gravity overpowers and timer runs out.
lift.start();
for (let i = 0; i < 75; i++) {
  if (i % 4 === 0) lift.push(); // ~2.5 taps/sec — too slow for 150 kg
  lift.step(0.1);
}
assert.equal(lift.getState().phase, "lost");
assert.equal(lift.getState().barY, 0);

// Fast tapping (~10 taps/sec) locks out 150 kg before time runs out!
lift.reset(true);
for (let step = 0; step < 70 && lift.getState().phase === "lifting"; step++) {
  lift.push();
  lift.step(0.1);
}
assert.equal(lift.getState().phase, "won");
assert.equal(lift.getState().barY, 1.0);
assert.ok(lift.getState().timeLeft > 0);

// Weight progression works cleanly through all tiers.
lift.nextWeight();
assert.equal(lift.getState().kg, 180);
lift.setWeight(210);
assert.equal(lift.getState().kg, 210);
assert.equal(lift.getState().hasNext, false);

// 210 kg requires faster than 10 taps/sec — 9 taps/sec fails!
lift.start();
for (let i = 0; i < 66 && lift.getState().phase === "lifting"; i++) {
  if (i % 10 !== 0) lift.push();
  lift.step(0.1);
}
assert.equal(lift.getState().phase, "lost");

// Rapid 13 taps/sec beats 210 kg!
lift.reset(true);
for (let i = 0; i < 90 && lift.getState().phase === "lifting"; i++) {
  lift.push();
  lift.step(0.075);
}
assert.equal(lift.getState().phase, "won");
assert.equal(WEIGHTS.length, 4);

console.log(
  "Heavy Press verified: gravity drag, sticking point, timeout fail, rapid-tap lockout, and weight progression.",
);
