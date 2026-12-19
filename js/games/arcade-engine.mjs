// Pure frame-rate-independent typing monster-slayer simulation.
const WORDS = {
  short: [
    "ping", "grep", "bash", "port", "hash", "sync", "diff", "curl", "node",
    "pipe", "root", "sudo", "cron", "lock", "scan", "host", "byte", "flag",
    "loop", "fork", "kill", "trap", "exec", "auth", "cert", "salt", "seed",
  ],
  medium: [
    "token", "proxy", "patch", "oauth", "nginx", "audit", "query", "alert",
    "shell", "crypt", "stack", "cache", "trace", "vault", "frame", "route",
    "probe", "parse", "debug", "build", "spawn", "guard", "queue", "mutex",
  ],
  long: [
    "firewall", "checksum", "sandbox", "postgres", "snapshot", "endpoint",
    "kerberos", "honeypot", "rollback", "artifact", "pipeline", "resolver",
    "payloads", "keychain", "hardened", "defender", "outbound", "protocol",
  ],
  boss: [
    "decrypt", "isolate", "contain", "quarantine", "remediate", "verified",
    "lockdown", "override", "sanitize",
  ],
};

export function createArcade(random = Math.random) {
  const MAX_HP = 3;
  const EMP_MAX = 100;
  let idCounter = 0;
  let state = null;
  let events = [];

  function pickWord(pool, usedFirstLetters) {
    const candidates = pool.filter((w) => !usedFirstLetters.has(w[0]));
    const list = candidates.length ? candidates : pool;
    return list[Math.floor(random() * list.length)];
  }

  function usedLetters() {
    const set = new Set();
    for (const m of state.monsters) {
      const rem = m.word.slice(m.typed);
      if (rem) set.add(rem[0]);
    }
    return set;
  }

  function spawnMonster(forcedKind = null) {
    const used = usedLetters();
    const wave = state.wave;
    let kind = forcedKind;
    if (!kind) {
      const roll = random();
      if (wave >= 3 && roll > 0.72) kind = "golem";
      else if (wave >= 2 && roll > 0.42) kind = "bat";
      else kind = "slime";
    }
    const speedScale = 1 + (wave - 1) * 0.11;
    let word, hpStages = 1, speed, x, points, radius;
    if (kind === "boss") {
      word = pickWord(WORDS.boss, used);
      hpStages = 3;
      speed = 0.038 * (1 + (wave - 1) * 0.05);
      x = 0.5;
      points = 450;
      radius = 0.068;
    } else if (kind === "golem") {
      word = pickWord(WORDS.long, used);
      speed = 0.052 * speedScale;
      x = 0.18 + random() * 0.64;
      points = 180;
      radius = 0.048;
    } else if (kind === "bat") {
      word = pickWord(WORDS.medium, used);
      speed = 0.086 * speedScale;
      x = 0.14 + random() * 0.72;
      points = 130;
      radius = 0.04;
    } else {
      word = pickWord(WORDS.short, used);
      speed = 0.074 * speedScale;
      x = 0.12 + random() * 0.76;
      points = 90;
      radius = 0.036;
    }
    const monster = {
      id: ++idCounter,
      kind,
      word,
      typed: 0,
      stagesLeft: hpStages,
      x,
      baseX: x,
      y: 0.06,
      speed,
      points,
      radius,
      phase: random() * Math.PI * 2,
      hitFlash: 0,
    };
    state.monsters.push(monster);
    state.spawnedInWave++;
    events.push({ type: "spawn", monster: monster.id, kind });
    return monster;
  }

  function waveQuota(wave) {
    return 4 + wave * 2;
  }

  function reset(startPlaying = false) {
    idCounter = 0;
    events = [];
    state = {
      phase: startPlaying ? "playing" : "ready",
      score: 0,
      wave: 1,
      hp: MAX_HP,
      maxHp: MAX_HP,
      combo: 0,
      bestCombo: 0,
      multiplier: 1,
      emp: 0,
      empMax: EMP_MAX,
      kills: 0,
      correctKeys: 0,
      totalKeys: 0,
      elapsed: 0,
      lockedId: null,
      monsters: [],
      spawnTimer: 0.4,
      spawnedInWave: 0,
      bossSpawned: false,
      waveBanner: startPlaying ? 1.4 : 0,
      shake: 0,
      empWave: 0,
      lastResult: "",
    };
    if (startPlaying) {
      spawnMonster("slime");
      state.spawnTimer = 1.4;
    }
    return getState();
  }

  function start() {
    if (state.phase === "ready" || state.phase === "over") reset(true);
    return getState();
  }

  function multiplierFor(combo) {
    if (combo >= 30) return 4;
    if (combo >= 18) return 3;
    if (combo >= 8) return 2;
    return 1;
  }

  function findMonster(id) {
    return state.monsters.find((m) => m.id === id) || null;
  }

  function killMonster(monster, viaEmp = false) {
    const idx = state.monsters.indexOf(monster);
    if (idx !== -1) state.monsters.splice(idx, 1);
    if (state.lockedId === monster.id) state.lockedId = null;
    state.kills++;
    const gained = Math.round(monster.points * state.multiplier);
    state.score += gained;
    if (!viaEmp) state.emp = Math.min(EMP_MAX, state.emp + 18);
    state.shake = Math.min(1, state.shake + (monster.kind === "boss" ? 0.85 : 0.35));
    events.push({
      type: "kill",
      id: monster.id,
      kind: monster.kind,
      x: monster.x,
      y: monster.y,
      points: gained,
      viaEmp,
    });
  }

  function typeChar(raw) {
    if (state.phase === "ready") start();
    if (state.phase !== "playing") return false;
    const ch = String(raw || "").toLowerCase();
    if (!/^[a-z]$/.test(ch)) return false;
    state.totalKeys++;

    let target = state.lockedId ? findMonster(state.lockedId) : null;
    if (!target) {
      // Lock onto the closest monster whose current next letter matches.
      const matching = state.monsters
        .filter((m) => m.word[m.typed] === ch)
        .sort((a, b) => b.y - a.y);
      if (matching.length) {
        target = matching[0];
        state.lockedId = target.id;
      }
    }

    if (!target || target.word[target.typed] !== ch) {
      state.combo = 0;
      state.multiplier = 1;
      events.push({ type: "miss", ch, target: target?.id || null });
      return false;
    }

    state.correctKeys++;
    state.combo++;
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    state.multiplier = multiplierFor(state.combo);
    state.emp = Math.min(EMP_MAX, state.emp + 6);

    target.typed++;
    target.hitFlash = 0.16;
    target.y = Math.max(0.05, target.y - (target.kind === "boss" ? 0.015 : 0.032));
    state.score += 10 * state.multiplier;
    events.push({
      type: "hit",
      id: target.id,
      x: target.x,
      y: target.y,
      ch,
      combo: state.combo,
    });

    if (target.typed >= target.word.length) {
      if (target.stagesLeft > 1) {
        target.stagesLeft--;
        target.word = pickWord(WORDS.boss, usedLetters());
        target.typed = 0;
        target.y = Math.max(0.08, target.y - 0.11);
        state.shake = Math.min(1, state.shake + 0.55);
        state.score += 120 * state.multiplier;
        events.push({
          type: "stage",
          id: target.id,
          x: target.x,
          y: target.y,
          stagesLeft: target.stagesLeft,
        });
      } else {
        killMonster(target, false);
      }
    }
    return true;
  }

  function triggerEmp() {
    if (state.phase !== "playing" || state.emp < EMP_MAX) return false;
    state.emp = 0;
    state.empWave = 1;
    state.shake = 0.9;
    const snapshot = [...state.monsters];
    for (const m of snapshot) {
      if (m.kind === "boss" && m.stagesLeft > 1) {
        m.stagesLeft--;
        m.word = pickWord(WORDS.boss, usedLetters());
        m.typed = 0;
        m.y = Math.max(0.08, m.y - 0.16);
        events.push({
          type: "stage",
          id: m.id,
          x: m.x,
          y: m.y,
          stagesLeft: m.stagesLeft,
        });
      } else {
        killMonster(m, true);
      }
    }
    events.push({ type: "emp", cleared: snapshot.length });
    return true;
  }

  function step(rawDt) {
    const dt = Math.max(0, Math.min(0.1, Number(rawDt) || 0));
    if (state.phase !== "playing") return getState();
    state.elapsed += dt;
    if (state.waveBanner > 0) state.waveBanner = Math.max(0, state.waveBanner - dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.8);
    if (state.empWave > 0) state.empWave = Math.max(0, state.empWave - dt * 2.2);

    const quota = waveQuota(state.wave);
    const maxOnScreen = Math.min(6, 3 + Math.floor(state.wave / 2));

    if (state.spawnedInWave < quota) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0 && state.monsters.length < maxOnScreen) {
        const shouldBoss =
          state.wave % 3 === 0 &&
          !state.bossSpawned &&
          state.spawnedInWave === quota - 1;
        if (shouldBoss) {
          state.bossSpawned = true;
          spawnMonster("boss");
        } else {
          spawnMonster();
        }
        state.spawnTimer = Math.max(0.85, 2.05 - state.wave * 0.12);
      }
    } else if (state.monsters.length === 0) {
      state.wave++;
      state.spawnedInWave = 0;
      state.bossSpawned = false;
      state.waveBanner = 1.5;
      state.spawnTimer = 0.7;
      state.score += 150;
      events.push({ type: "wave", wave: state.wave });
    }

    for (let i = state.monsters.length - 1; i >= 0; i--) {
      const m = state.monsters[i];
      m.y += m.speed * dt;
      if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
      if (m.kind === "bat") {
        m.phase += dt * 3.4;
        m.x = Math.max(0.1, Math.min(0.9, m.baseX + Math.sin(m.phase) * 0.08));
      } else {
        m.phase += dt * 4.5;
      }
      if (m.y >= 0.87) {
        state.monsters.splice(i, 1);
        if (state.lockedId === m.id) state.lockedId = null;
        state.hp = Math.max(0, state.hp - 1);
        state.combo = 0;
        state.multiplier = 1;
        state.shake = 0.8;
        events.push({ type: "breach", id: m.id, hp: state.hp });
        if (state.hp <= 0) {
          state.phase = "over";
          state.lastResult = `Core breached on Wave ${state.wave}. Score ${state.score}.`;
          events.push({ type: "over", score: state.score, wave: state.wave });
          break;
        }
      }
    }
    return getState();
  }

  function getState() {
    const minutes = Math.max(state.elapsed / 60, 1 / 60);
    const wpm = state.elapsed >= 1 ? Math.round((state.correctKeys / 5) / minutes) : 0;
    const accuracy = state.totalKeys
      ? Math.round((state.correctKeys / state.totalKeys) * 100)
      : 100;
    return {
      ...state,
      wpm,
      accuracy,
      monsters: state.monsters.map((m) => ({ ...m })),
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
    step,
    typeChar,
    triggerEmp,
    spawnMonster,
    getState,
    takeEvents,
  };
}
