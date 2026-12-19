import assert from "node:assert/strict";
import { createArcade } from "../js/games/arcade-engine.mjs";

// Deterministic RNG for reproducible wave/monster checks.
let seed = 42;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const game = createArcade(rng);
assert.equal(game.getState().phase, "ready");
game.start();
assert.equal(game.getState().phase, "playing");
assert.equal(game.getState().monsters.length, 1);

// Auto-lock and destroy the first monster cleanly.
const first = game.getState().monsters[0];
const startY = first.y;
for (const ch of first.word) {
  assert.equal(game.typeChar(ch), true, `Expected '${ch}' to hit ${first.word}`);
}
let state = game.getState();
assert.equal(state.kills, 1);
assert.equal(state.monsters.length, 0);
assert.ok(state.score > 0);
assert.ok(state.emp > 0);

// Wrong key resets combo cleanly without crashing.
game.spawnMonster("slime");
const wrongChar = game.getState().monsters[0].word[0] === "z" ? "a" : "z";
assert.equal(game.typeChar(wrongChar), false);
assert.equal(game.getState().combo, 0);

// Boss requires 3 stages to defeat.
const boss = game.spawnMonster("boss");
assert.equal(boss.stagesLeft, 3);
for (let stage = 0; stage < 3; stage++) {
  const current = game.getState().monsters.find((m) => m.id === boss.id);
  assert.ok(current, `Boss missing at stage ${stage}`);
  // Lock boss directly if another monster exists by clearing other first or matching
  while (game.getState().monsters.length > 1) {
    const other = game.getState().monsters.find((m) => m.id !== boss.id);
    for (const ch of other.word.slice(other.typed)) game.typeChar(ch);
  }
  const activeBoss = game.getState().monsters.find((m) => m.id === boss.id);
  for (const ch of activeBoss.word.slice(activeBoss.typed)) {
    assert.equal(game.typeChar(ch), true);
  }
}
assert.equal(game.getState().monsters.find((m) => m.id === boss.id), undefined);

// EMP shockwave clears active monsters once fully charged.
game.reset(true);
for (let i = 0; i < 6; i++) {
  const m = game.getState().monsters[0] || game.spawnMonster("slime");
  for (const ch of m.word) game.typeChar(ch);
}
assert.equal(game.getState().emp, 100);
game.spawnMonster("slime");
game.spawnMonster("bat");
assert.equal(game.triggerEmp(), true);
assert.equal(game.getState().monsters.length, 0);
assert.equal(game.getState().emp, 0);

// Core breach ends the run after 3 breaches.
game.reset(true);
for (let step = 0; step < 600 && game.getState().phase === "playing"; step++) {
  game.step(0.1);
}
assert.equal(game.getState().phase, "over");
assert.equal(game.getState().hp, 0);

console.log(
  "Packet Slayer verified: auto-lock typing, combos, typo reset, 3-stage boss, EMP shockwave, and core breach.",
);
