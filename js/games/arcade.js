import { createArcade } from "./arcade-engine.mjs?v=20261219-loft1";

const BEST_KEY = "clubhouse-packet-slayer-best";

export function mountArcade(container, audio) {
  let best = 0;
  try {
    best = Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0);
  } catch {
    /* Storage is optional. */
  }

  container.innerHTML = `
    <div class="game-intro">
      <p>Type the words above incoming glitch monsters before they reach your terminal core. Build a combo to charge an EMP burst.</p>
      <span>Type A-Z to fire · Enter for EMP</span>
    </div>
    <div class="arcade-hud" role="group" aria-label="Game status">
      <div class="arcade-stat"><span>Score</span><strong id="arcade-score" aria-live="polite">0</strong></div>
      <div class="arcade-stat"><span>Best</span><strong id="arcade-best">${best}</strong></div>
      <div class="arcade-stat"><span>Wave</span><strong id="arcade-wave">1</strong></div>
      <div class="arcade-stat"><span>Combo</span><strong id="arcade-combo">x1</strong></div>
      <div class="arcade-stat"><span>WPM</span><strong id="arcade-wpm">0</strong></div>
      <div class="arcade-stat"><span>Core</span><strong id="arcade-hp" aria-label="Core shields">3 / 3</strong></div>
    </div>
    <div class="arcade-stage">
      <canvas class="arcade-canvas" width="1800" height="1060" tabindex="0" aria-label="Packet Slayer typing arena. Press Start or type letters A to Z to blast incoming monsters. Press Enter when EMP is ready."></canvas>
    </div>
    <div class="arcade-controls">
      <button class="button button-primary" id="arcade-start">Start run</button>
      <button class="button" id="arcade-emp" disabled>EMP Burst (0%)</button>
      <button class="button" id="arcade-pause" disabled>Pause</button>
      <input class="arcade-mobile-input" id="arcade-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" placeholder="Tap here to type on phone..." aria-label="Type letters to attack monsters" />
    </div>
    <p class="arcade-feedback" id="arcade-feedback" role="status">Press Start or begin typing to defend the core.</p>
  `;

  const $ = (sel) => container.querySelector(sel);
  const canvas = $(".arcade-canvas");
  const ctx = canvas.getContext("2d");
  const mobileInput = $("#arcade-input");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const game = createArcade();
  const W = 900,
    H = 530;
  ctx.scale(2, 2);

  let frame = null,
    previous = 0,
    paused = false,
    alive = true,
    surfaceActive = true;
  const particles = [];
  const bolts = [];
  const popups = [];

  function saveBest(score) {
    if (score > best) {
      best = score;
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch {
        /* Storage is optional. */
      }
      $("#arcade-best").textContent = String(best);
    }
  }

  function toScreen(nx, ny) {
    return [nx * W, ny * H];
  }

  function burst(nx, ny, color, count = 14) {
    const [x, y] = toScreen(nx, ny);
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 190;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 3 + Math.random() * 4,
        color,
      });
    }
  }

  function spawnBolt(nx, ny, color = "#7ee2b8") {
    const [tx, ty] = toScreen(nx, ny);
    bolts.push({
      x1: W / 2,
      y1: H - 46,
      x2: tx,
      y2: ty,
      life: 0.14,
      maxLife: 0.14,
      color,
    });
  }

  function addPopup(nx, ny, text, color = "#f7d58b") {
    const [x, y] = toScreen(nx, ny);
    popups.push({ x, y: y - 18, text, color, life: 0.75, maxLife: 0.75 });
  }

  function colorFor(kind) {
    return (
      {
        slime: "#7ee2b8",
        bat: "#eb8b61",
        golem: "#86b9c9",
        boss: "#f0b25c",
      }[kind] || "#7ee2b8"
    );
  }

  function processEvents() {
    for (const ev of game.takeEvents()) {
      if (ev.type === "hit") {
        audio.play("type");
        spawnBolt(ev.x, ev.y, "#7ee2b8");
        burst(ev.x, ev.y, "#b8f4d6", 5);
      } else if (ev.type === "miss") {
        audio.play("click");
      } else if (ev.type === "stage") {
        audio.play("hit");
        burst(ev.x, ev.y, "#f7d58b", 18);
        addPopup(ev.x, ev.y, "ARMOR CRACK!", "#f7d58b");
      } else if (ev.type === "kill") {
        audio.play("hit");
        burst(ev.x, ev.y, colorFor(ev.kind), ev.kind === "boss" ? 28 : 16);
        addPopup(ev.x, ev.y, `+${ev.points}`, "#fff6d6");
      } else if (ev.type === "emp") {
        audio.play("win");
        addPopup(0.5, 0.52, "EMP SHOCKWAVE", "#8be8c7");
      } else if (ev.type === "wave") {
        audio.play("win");
        $("#arcade-feedback").textContent = `Wave ${ev.wave} incoming.`;
      } else if (ev.type === "breach") {
        audio.play("close");
        burst(0.5, 0.9, "#e26a58", 18);
        $("#arcade-feedback").textContent =
          ev.hp > 0
            ? `Core hit! ${ev.hp} shield${ev.hp === 1 ? "" : "s"} left.`
            : "Core breached. Press Start run to try again.";
      } else if (ev.type === "over") {
        saveBest(ev.score);
        $("#arcade-start").textContent = "Play again";
      }
    }
  }

  function syncHud(state) {
    $("#arcade-score").textContent = String(state.score);
    saveBest(state.score);
    $("#arcade-wave").textContent = String(state.wave);
    $("#arcade-combo").textContent =
      state.combo > 1 ? `x${state.multiplier} (${state.combo})` : `x${state.multiplier}`;
    $("#arcade-wpm").textContent = String(state.wpm);
    $("#arcade-hp").textContent = `${state.hp} / ${state.maxHp}`;
    const empBtn = $("#arcade-emp");
    const ready = state.emp >= state.empMax && state.phase === "playing";
    empBtn.disabled = !ready || paused;
    empBtn.textContent = ready
      ? "EMP Burst READY [Enter]"
      : `EMP Burst (${Math.round((state.emp / state.empMax) * 100)}%)`;
    empBtn.classList.toggle("is-ready", ready);
    $("#arcade-pause").disabled = state.phase !== "playing";
    $("#arcade-pause").textContent = paused ? "Resume" : "Pause";
    canvas.dataset.phase = state.phase;
    canvas.dataset.score = String(state.score);
    canvas.dataset.wave = String(state.wave);
    canvas.dataset.kills = String(state.kills);
    canvas.dataset.hp = String(state.hp);
    canvas.dataset.paused = String(paused);
  }

  function drawMonster(m, locked) {
    const [x, y] = toScreen(m.x, m.y);
    const bob = Math.sin(m.phase * 1.4) * 3.5;
    const cy = y + bob;
    const flash = m.hitFlash > 0;

    ctx.save();
    ctx.translate(x, cy);

    if (locked) {
      ctx.strokeStyle = "#f0b25c";
      ctx.lineWidth = 2;
      const r = m.kind === "boss" ? 36 : 24;
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(sx * r, sy * (r - 8));
          ctx.lineTo(sx * r, sy * r);
          ctx.lineTo(sx * (r - 8), sy * r);
          ctx.stroke();
        }
      }
    }

    if (m.kind === "slime") {
      ctx.fillStyle = flash ? "#ffffff" : "#55c595";
      ctx.beginPath();
      ctx.arc(0, 2, 16, Math.PI, 0);
      ctx.lineTo(16, 13);
      ctx.lineTo(-16, 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#12211e";
      ctx.fillRect(-7, -2, 4, 5);
      ctx.fillRect(3, -2, 4, 5);
      ctx.fillStyle = "#b7f7d8";
      ctx.fillRect(-10, -8, 5, 3);
    } else if (m.kind === "bat") {
      const flap = Math.sin(m.phase * 2.6) * 7;
      ctx.fillStyle = flash ? "#ffffff" : "#d9774d";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-24, -6 + flap);
      ctx.lineTo(-14, 9);
      ctx.lineTo(0, 5);
      ctx.lineTo(14, 9);
      ctx.lineTo(24, -6 + flap);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#1d1410";
      ctx.fillRect(-5, -3, 3, 4);
      ctx.fillRect(2, -3, 3, 4);
    } else if (m.kind === "golem") {
      ctx.fillStyle = flash ? "#ffffff" : "#5f8c9c";
      ctx.fillRect(-18, -16, 36, 30);
      ctx.fillStyle = "#2b464f";
      ctx.fillRect(-14, -10, 28, 8);
      ctx.fillStyle = "#f2b866";
      ctx.fillRect(-9, -8, 18, 4);
      ctx.fillStyle = "#8cb4c2";
      ctx.fillRect(-22, -8, 4, 16);
      ctx.fillRect(18, -8, 4, 16);
    } else {
      // Rootkit Boss
      ctx.fillStyle = flash ? "#ffffff" : "#c75842";
      ctx.beginPath();
      ctx.moveTo(0, -28);
      ctx.lineTo(26, -12);
      ctx.lineTo(22, 20);
      ctx.lineTo(0, 28);
      ctx.lineTo(-22, 20);
      ctx.lineTo(-26, -12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#1c1210";
      ctx.fillRect(-14, -6, 28, 10);
      ctx.fillStyle = "#ffd17a";
      ctx.fillRect(-10, -3, 6, 4);
      ctx.fillRect(4, -3, 6, 4);
      for (let s = 0; s < m.stagesLeft; s++) {
        ctx.strokeStyle = "#ffd17a";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 32 + s * 5, m.phase + s * 2, m.phase + s * 2 + 1.5);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Word pill directly below monster
    ctx.font = "600 15px monospace";
    const typedText = m.word.slice(0, m.typed);
    const nextChar = m.word.slice(m.typed, m.typed + 1);
    const restText = m.word.slice(m.typed + 1);
    const totalW = ctx.measureText(m.word).width;
    const padX = 10;
    const boxW = totalW + padX * 2;
    const boxH = 26;
    const bx = Math.max(8, Math.min(W - boxW - 8, x - boxW / 2));
    const by = cy + (m.kind === "boss" ? 36 : 22);

    ctx.fillStyle = locked ? "#132924f5" : "#182422e8";
    ctx.strokeStyle = locked ? "#f0b25c" : "#3a5650";
    ctx.lineWidth = locked ? 2 : 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 5);
    ctx.fill();
    ctx.stroke();

    let tx = bx + padX;
    const ty = by + 18;
    if (typedText) {
      ctx.fillStyle = "#6ee0b0";
      ctx.fillText(typedText, tx, ty);
      tx += ctx.measureText(typedText).width;
    }
    if (nextChar) {
      ctx.fillStyle = locked ? "#ffd782" : "#fffdf1";
      ctx.fillText(nextChar, tx, ty);
      tx += ctx.measureText(nextChar).width;
    }
    if (restText) {
      ctx.fillStyle = "#c9d6cf";
      ctx.fillText(restText, tx, ty);
    }
  }

  function draw(state) {
    ctx.save();
    if (state.shake > 0 && !reduced.matches) {
      const mag = state.shake * 7;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Arena backdrop
    const bg = ctx.createRadialGradient(W / 2, H - 30, 30, W / 2, H / 2, W * 0.72);
    bg.addColorStop(0, "#1d3531");
    bg.addColorStop(1, "#0f1a19");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle terminal grid
    ctx.strokeStyle = "#7ee2b810";
    ctx.lineWidth = 1;
    for (let x = 45; x < W; x += 45) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 45; y < H; y += 45) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Core defense line
    ctx.strokeStyle = "#e0a15c45";
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, H * 0.87);
    ctx.lineTo(W - 20, H * 0.87);
    ctx.stroke();
    ctx.setLineDash([]);

    // EMP shockwave
    if (state.empWave > 0) {
      const progress = 1 - state.empWave;
      ctx.strokeStyle = `rgba(126, 226, 184, ${state.empWave})`;
      ctx.lineWidth = 6 * state.empWave;
      ctx.beginPath();
      ctx.arc(W / 2, H - 46, progress * W * 0.78, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Lock-on sightline
    const locked = state.monsters.find((m) => m.id === state.lockedId);
    if (locked) {
      const [lx, ly] = toScreen(locked.x, locked.y);
      ctx.strokeStyle = "#f0b25c44";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(W / 2, H - 46);
      ctx.lineTo(lx, ly);
      ctx.stroke();
    }

    // Laser bolts
    for (const b of bolts) {
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Terminal core turret
    ctx.save();
    ctx.translate(W / 2, H - 42);
    const empReady = state.emp >= state.empMax;
    if (empReady) {
      ctx.strokeStyle = "#ffd78288";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < state.maxHp; i++) {
      ctx.strokeStyle = i < state.hp ? "#6ee0b0" : "#3a4c48";
      ctx.lineWidth = 4;
      const start = Math.PI + 0.2 + i * 0.96;
      ctx.beginPath();
      ctx.arc(0, 0, 26, start, start + 0.78);
      ctx.stroke();
    }
    ctx.fillStyle = "#244740";
    ctx.strokeStyle = "#8ce8c2";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-18, -14, 36, 26, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#9ef5cf";
    ctx.font = "700 13px monospace";
    ctx.textAlign = "center";
    ctx.fillText(">_", 0, 3);
    ctx.textAlign = "left";
    ctx.restore();

    // Monsters
    for (const m of state.monsters) drawMonster(m, m.id === state.lockedId);

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // Score popups
    ctx.font = "700 14px monospace";
    ctx.textAlign = "center";
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = "left";

    // Wave banner
    if (state.phase === "playing" && state.waveBanner > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, state.waveBanner);
      ctx.fillStyle = "#f7d58b";
      ctx.font = "700 28px Grotesk, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        state.wave % 3 === 0 ? `WAVE ${state.wave} · BOSS` : `WAVE ${state.wave}`,
        W / 2,
        H * 0.44,
      );
      ctx.restore();
    }

    // Overlays for ready / paused / game over
    if (state.phase === "ready" || state.phase === "over" || paused) {
      ctx.fillStyle = "#0c1716cc";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fffdf1";
      ctx.font = "700 34px Grotesk, sans-serif";
      const title =
        state.phase === "ready"
          ? "PACKET SLAYER"
          : paused
            ? "PAUSED"
            : "CORE BREACHED";
      ctx.fillText(title, W / 2, H * 0.42);
      ctx.fillStyle = "#b7cec4";
      ctx.font = "500 16px Plex, sans-serif";
      const sub =
        state.phase === "ready"
          ? "Type letters A-Z to zap incoming glitch monsters. Charge combos for EMP."
          : paused
            ? "Press Resume or click below to continue your run."
            : `Wave ${state.wave} · Score ${state.score} · ${state.wpm} WPM · ${state.accuracy}% accuracy`;
      ctx.fillText(sub, W / 2, H * 0.51);
      ctx.textAlign = "left";
    }

    ctx.restore();
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      bolts[i].life -= dt;
      if (bolts[i].life <= 0) bolts.splice(i, 1);
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      popups[i].y -= 28 * dt;
      popups[i].life -= dt;
      if (popups[i].life <= 0) popups.splice(i, 1);
    }
  }

  function invalidate() {
    if (alive && surfaceActive && !document.hidden && frame === null) {
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    frame = null;
    if (!alive || !surfaceActive || document.hidden) return;
    const dt = previous ? Math.min(0.05, (now - previous) / 1000) : 1 / 60;
    previous = now;
    if (!paused) {
      game.step(dt);
      processEvents();
      updateEffects(dt);
    }
    const state = game.getState();
    syncHud(state);
    draw(state);
    if (
      state.phase === "playing" &&
      !paused
    ) {
      invalidate();
    } else if (particles.length || bolts.length || popups.length) {
      invalidate();
    }
  }

  function startRun() {
    paused = false;
    previous = 0;
    particles.length = 0;
    bolts.length = 0;
    popups.length = 0;
    game.reset(true);
    processEvents();
    $("#arcade-start").textContent = "Restart";
    $("#arcade-feedback").textContent = "Wave 1 started. Type the glowing words!";
    canvas.focus({ preventScroll: true });
    invalidate();
  }

  function fireEmp() {
    if (paused) return;
    if (game.triggerEmp()) {
      processEvents();
      invalidate();
    }
  }

  function handleKey(event) {
    if (!surfaceActive || document.hidden) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target === mobileInput) return;
    if (event.target.closest("input, textarea, select")) return;
    if (event.key === "Escape") return;
    const state = game.getState();
    if (event.key === "Enter") {
      if (state.phase === "ready" || state.phase === "over") {
        event.preventDefault();
        startRun();
      } else if (!paused && state.emp >= state.empMax) {
        event.preventDefault();
        fireEmp();
      }
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
      if (paused) return;
      event.preventDefault();
      if (state.phase === "ready") {
        startRun();
      }
      game.typeChar(event.key);
      processEvents();
      invalidate();
    }
  }

  mobileInput.addEventListener("input", () => {
    const val = mobileInput.value;
    mobileInput.value = "";
    if (!val || paused) return;
    if (game.getState().phase === "ready") startRun();
    for (const ch of val) {
      if (/^[a-zA-Z]$/.test(ch)) {
        game.typeChar(ch);
        processEvents();
      }
    }
    invalidate();
  });

  mobileInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      fireEmp();
    }
  });

  $("#arcade-start").addEventListener("click", startRun);
  $("#arcade-emp").addEventListener("click", () => {
    fireEmp();
    canvas.focus({ preventScroll: true });
  });
  $("#arcade-pause").addEventListener("click", () => {
    if (game.getState().phase !== "playing") return;
    paused = !paused;
    previous = 0;
    syncHud(game.getState());
    draw(game.getState());
    if (!paused) {
      canvas.focus({ preventScroll: true });
      invalidate();
    }
  });

  function onVisibility() {
    if ((!surfaceActive || document.hidden) && game.getState().phase === "playing") {
      paused = true;
    }
    cancelAnimationFrame(frame);
    frame = null;
    previous = 0;
    syncHud(game.getState());
    draw(game.getState());
  }

  document.addEventListener("keydown", handleKey);
  document.addEventListener("visibilitychange", onVisibility);

  syncHud(game.getState());
  draw(game.getState());

  const cleanup = () => {
    alive = false;
    cancelAnimationFrame(frame);
    document.removeEventListener("keydown", handleKey);
    document.removeEventListener("visibilitychange", onVisibility);
    container.replaceChildren();
  };
  cleanup.setActive = (active) => {
    surfaceActive = active;
    if (!active) onVisibility();
    else {
      syncHud(game.getState());
      draw(game.getState());
      invalidate();
    }
  };
  return cleanup;
}
