import assert from "node:assert/strict";
import { createGymLift, WEIGHTS } from "../js/games/gym-engine.mjs";

const lift = createGymLift();
assert.equal(lift.getState().phase, "ready");
assert.equal(lift.getState().kg, 150);

// Slow tapping fails when gravity overpowers and timer runs out.
lift.start();
for (let i = 0; i < 85; i++) {
  if (i % 5 === 0) lift.push(); // ~2 taps/sec — too slow for 150 kg
  lift.step(0.1);
}
assert.equal(lift.getState().phase, "lost");
assert.equal(lift.getState().barY, 0);

// Comfortable rapid tapping (~6.5 taps/sec) locks out 150 kg before time runs out!
lift.reset(true);
for (let step = 0; step < 80 && lift.getState().phase === "lifting"; step++) {
  if (step % 3 !== 0) lift.push(); // ~6.6 taps/sec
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

// 210 kg still requires strong speed — ~5 taps/sec fails!
lift.start();
for (let i = 0; i < 80 && lift.getState().phase === "lifting"; i++) {
  if (i % 2 === 0) lift.push();
  lift.step(0.1);
}
assert.equal(lift.getState().phase, "lost");

// Fast 9 taps/sec beats 210 kg!
lift.reset(true);
for (let i = 0; i < 75 && lift.getState().phase === "lifting"; i++) {
  if (i % 10 !== 0) lift.push();
  lift.step(0.1);
}
assert.equal(lift.getState().phase, "won");
assert.equal(WEIGHTS.length, 4);

console.log(
  "Heavy Press verified: gravity drag, sticking point, timeout fail, rapid-tap lockout, and weight progression.",
);
