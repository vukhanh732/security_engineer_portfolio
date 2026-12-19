import { createGymLift, WEIGHTS } from "./gym-engine.mjs?v=20261220-tune1";

const PR_KEY = "clubhouse-gym-pr";

export function mountGym(container, audio) {
  let pr = 0;
  try {
    pr = Math.max(0, Number(localStorage.getItem(PR_KEY)) || 0);
  } catch {
    /* Storage is optional. */
  }

  const weightButtons = WEIGHTS.map(
    (w) =>
      `<button type="button" class="button" data-weight="${w.kg}" aria-pressed="${w.kg === 150}">${w.kg} kg</button>`,
  ).join("");

  container.innerHTML = `
    <div class="game-intro">
      <p>Heavy barbell press. Tap Space or smash Push as fast as you can to drive the bar past the gold lockout line before time runs out.</p>
      <span>Rapid tap Space · No holding</span>
    </div>
    <div class="gym-topbar">
      <div class="gym-weights" role="group" aria-label="Barbell weight">${weightButtons}</div>
      <div class="gym-stats" role="group" aria-label="Lift telemetry">
        <div class="gym-stat"><span>Timer</span><strong id="gym-timer" aria-live="polite">8.0s</strong></div>
        <div class="gym-stat"><span>Pace</span><strong id="gym-tps">0.0/s</strong></div>
        <div class="gym-stat"><span>Height</span><strong id="gym-pct">0%</strong></div>
        <div class="gym-stat"><span>PR</span><strong id="gym-pr">${pr ? pr + " kg" : "-"}</strong></div>
      </div>
    </div>
    <div class="gym-stage">
      <canvas class="gym-canvas" width="1800" height="840" tabindex="0" aria-label="Heavy Press power rack. Rapidly tap Space or click Push to drive the loaded barbell past the lockout line before the countdown finishes."></canvas>
    </div>
    <div class="gym-controls">
      <button type="button" class="button button-primary gym-push-btn" id="gym-push">PUSH! [Space]</button>
      <button type="button" class="button" id="gym-reset">Reset</button>
      <button type="button" class="button" id="gym-next" hidden>Next weight</button>
    </div>
    <p class="gym-feedback" id="gym-feedback" role="status">Tap Space or Push rapidly to lock out 150 kg before the timer hits zero.</p>
  `;

  const $ = (sel) => container.querySelector(sel);
  const canvas = $(".gym-canvas");
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const game = createGymLift();
  const W = 900,
    H = 420;
  ctx.scale(2, 2);

  let frame = null,
    previous = 0,
    alive = true,
    surfaceActive = true;
  const chalk = [];

  function savePr(kg) {
    if (kg > pr) {
      pr = kg;
      try {
        localStorage.setItem(PR_KEY, String(pr));
      } catch {
        /* Storage is optional. */
      }
      $("#gym-pr").textContent = `${pr} kg`;
    }
  }

  function spawnChalk(barScreenY, count = 8, color = "#f4f1e6") {
    for (const gx of [W / 2 - 115, W / 2 + 115]) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 30 + Math.random() * 110;
        chalk.push({
          x: gx + (Math.random() - 0.5) * 16,
          y: barScreenY + (Math.random() - 0.5) * 8,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 20,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          size: 3 + Math.random() * 4,
          color,
        });
      }
    }
  }

  function barPixelY(barY) {
    // Realistic overhead lockout height right at full arm extension above the lifter.
    const bottomY = 330;
    const lockoutY = 172;
    return bottomY - Math.max(0, Math.min(1.04, barY)) * (bottomY - lockoutY);
  }

  function processEvents() {
    for (const ev of game.takeEvents()) {
      if (ev.type === "push") {
        audio.play("type");
        spawnChalk(barPixelY(ev.barY), 5, "#f5f2e6");
      } else if (ev.type === "win") {
        audio.play("win");
        savePr(ev.kg);
        spawnChalk(barPixelY(1), 22, "#ffd782");
      } else if (ev.type === "fail") {
        audio.play("close");
        spawnChalk(barPixelY(0), 16, "#d9774d");
      }
    }
  }

  function syncHud(state) {
    const timerEl = $("#gym-timer");
    timerEl.textContent = `${state.timeLeft.toFixed(1)}s`;
    timerEl.classList.toggle("is-urgent", state.phase === "lifting" && state.timeLeft <= 2.5);
    $("#gym-tps").textContent = `${state.tps.toFixed(1)}/s`;
    $("#gym-pct").textContent = `${Math.round(Math.min(1, state.barY) * 100)}%`;
    $("#gym-feedback").textContent = state.feedback;

    const pushBtn = $("#gym-push");
    if (state.phase === "won") {
      pushBtn.textContent = "Lift again [Space]";
    } else if (state.phase === "lost") {
      pushBtn.textContent = "Retry lift [Space]";
    } else if (state.phase === "ready") {
      pushBtn.textContent = `PUSH ${state.kg} kg! [Space]`;
    } else {
      pushBtn.textContent = state.inStickingPoint ? "GRIND! PUSH! [Space]" : "PUSH! [Space]";
    }

    const nextBtn = $("#gym-next");
    nextBtn.hidden = !(state.phase === "won" && state.hasNext);
    if (!nextBtn.hidden) nextBtn.textContent = `Try ${state.nextKg} kg →`;

    container.querySelectorAll("[data-weight]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(Number(btn.dataset.weight) === state.kg));
    });

    canvas.dataset.phase = state.phase;
    canvas.dataset.kg = String(state.kg);
    canvas.dataset.barY = state.barY.toFixed(3);
    canvas.dataset.taps = String(state.taps);
  }

  function draw(state) {
    ctx.save();
    if (state.shake > 0 && !reduced.matches) {
      const mag = state.shake * 6;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Warm dark iron-studio backdrop
    const bg = ctx.createRadialGradient(W / 2, 120, 40, W / 2, H / 2, W * 0.68);
    bg.addColorStop(0, "#24312f");
    bg.addColorStop(1, "#131a1a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Rubber gym floor platform
    ctx.fillStyle = "#1c2222";
    ctx.fillRect(0, 366, W, H - 366);
    ctx.strokeStyle = "#3f534e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 366);
    ctx.lineTo(W, 366);
    ctx.stroke();

    // Power rack uprights + pin holes
    for (const rx of [235, 665]) {
      ctx.fillStyle = "#353d3d";
      ctx.fillRect(rx - 10, 36, 20, 330);
      ctx.fillStyle = "#171d1d";
      for (let py = 60; py < 350; py += 24) {
        ctx.beginPath();
        ctx.arc(rx, py, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Safety spotter pins near bottom
      ctx.fillStyle = "#6c7674";
      ctx.fillRect(rx - 16, 344, 32, 8);
    }
    // Top pull-up crossbar
    ctx.fillStyle = "#2b3333";
    ctx.fillRect(225, 36, 450, 14);

    // LOCKOUT LINE (target at y = 104)
    const lockY = barPixelY(1.0);
    const nearLock = state.barY >= 0.8 && state.phase === "lifting";
    ctx.strokeStyle = state.phase === "won" ? "#6ee0b0" : nearLock ? "#ffd782" : "#e5a95c";
    ctx.lineWidth = nearLock || state.phase === "won" ? 4 : 2.5;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(110, lockY);
    ctx.lineTo(W - 110, lockY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = state.phase === "won" ? "#6ee0b0" : "#ffd782";
    ctx.font = "700 12px monospace";
    ctx.fillText("LOCKOUT LINE", 114, lockY - 8);
    ctx.textAlign = "right";
    ctx.fillText(`${state.kg} KG`, W - 114, lockY - 8);
    ctx.textAlign = "left";

    // Sticking point zone subtle tint
    const stickTop = barPixelY(0.88);
    const stickBot = barPixelY(0.6);
    ctx.fillStyle = state.inStickingPoint
      ? "rgba(217, 119, 77, 0.14)"
      : "rgba(217, 119, 77, 0.05)";
    ctx.fillRect(246, stickTop, 408, stickBot - stickTop);

    // Right-side vertical height gauge
    const gx = W - 62;
    ctx.fillStyle = "#1c2726";
    ctx.strokeStyle = "#3b4f4a";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(gx, lockY, 18, 330 - lockY, 6);
    ctx.fill();
    ctx.stroke();
    const fillH = Math.max(0, Math.min(1, state.barY)) * (330 - lockY);
    ctx.fillStyle =
      state.phase === "won"
        ? "#6ee0b0"
        : state.inStickingPoint
          ? "#e59254"
          : "#7ac6a6";
    ctx.beginPath();
    ctx.roundRect(gx + 2, 330 - fillH, 14, fillH, 4);
    ctx.fill();

    // Countdown progress bar at top of rack
    const timeFrac = state.timeLeft / Math.max(0.1, state.totalTime);
    ctx.fillStyle = "#1a2423";
    ctx.fillRect(245, 58, 410, 8);
    ctx.fillStyle = timeFrac < 0.35 ? "#df6a52" : "#e5a95c";
    ctx.fillRect(245, 58, 410 * timeFrac, 8);

    const by = barPixelY(state.barY);

    // Lifter silhouette & arms driving the bar
    ctx.strokeStyle = "#8ca89f";
    ctx.lineWidth = 14;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      const shoulderX = W / 2 + side * 66;
      const shoulderY = 330;
      const handX = W / 2 + side * 115;
      const elbowX = W / 2 + side * (98 + (1 - state.barY) * 28);
      const elbowY = (shoulderY + by) * 0.54 + (1 - state.barY) * 26;
      ctx.beginPath();
      ctx.moveTo(shoulderX, shoulderY);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(handX, by + 6);
      ctx.stroke();
    }
    // Lifter torso & head behind bar
    ctx.fillStyle = "#2d4c46";
    ctx.beginPath();
    ctx.roundRect(W / 2 - 58, 314, 116, 54, 16);
    ctx.fill();
    ctx.fillStyle = "#d9b08c";
    ctx.beginPath();
    ctx.arc(W / 2, 294, 24, 0, Math.PI * 2);
    ctx.fill();

    // Flexing steel barbell
    const bend = (state.kg / 210) * 14 * (0.45 + state.flex * 0.55);
    ctx.strokeStyle = "#cfd8d4";
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(145, by + bend);
    ctx.quadraticCurveTo(W / 2, by - bend * 0.35, W - 145, by + bend);
    ctx.stroke();
    // Knurling grip marks
    ctx.strokeStyle = "#7a8682";
    ctx.lineWidth = 10;
    for (const gxPos of [W / 2 - 115, W / 2 + 115]) {
      ctx.beginPath();
      ctx.moveTo(gxPos - 26, by + 1);
      ctx.lineTo(gxPos + 26, by + 1);
      ctx.stroke();
    }
    // Hands gripping the bar
    for (const side of [-1, 1]) {
      ctx.fillStyle = "#e6bf9c";
      ctx.beginPath();
      ctx.roundRect(W / 2 + side * 115 - 12, by - 9, 24, 18, 6);
      ctx.fill();
    }

    // Bumper plates stacked on both sleeves based on weight
    const plateSets = {
      120: [
        { w: 18, h: 108, col: "#35685d" },
        { w: 15, h: 92, col: "#4a5656" },
      ],
      150: [
        { w: 20, h: 116, col: "#c46342" },
        { w: 18, h: 108, col: "#35685d" },
        { w: 14, h: 90, col: "#4a5656" },
      ],
      180: [
        { w: 20, h: 118, col: "#c46342" },
        { w: 20, h: 118, col: "#c46342" },
        { w: 18, h: 108, col: "#35685d" },
        { w: 14, h: 94, col: "#e0b05e" },
      ],
      210: [
        { w: 20, h: 120, col: "#c46342" },
        { w: 20, h: 120, col: "#c46342" },
        { w: 20, h: 120, col: "#c46342" },
        { w: 18, h: 110, col: "#35685d" },
        { w: 14, h: 94, col: "#e0b05e" },
      ],
    }[state.kg] || [];

    for (const side of [-1, 1]) {
      let offset = 212;
      for (const pl of plateSets) {
        const px = W / 2 + side * offset - (side < 0 ? pl.w : 0);
        const py = by + bend * 0.72 - pl.h / 2;
        ctx.fillStyle = pl.col;
        ctx.strokeStyle = "#141d1c";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(px, py, pl.w, pl.h, 4);
        ctx.fill();
        ctx.stroke();
        offset += pl.w + 2;
      }
    }

    // Chalk dust particles
    for (const pt of chalk) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Result banner overlay
    if (state.phase === "won" || state.phase === "lost") {
      ctx.fillStyle = "#0e1716cc";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.fillStyle = state.phase === "won" ? "#6ee0b0" : "#eb8263";
      ctx.font = "700 36px Grotesk, sans-serif";
      ctx.fillText(
        state.phase === "won" ? "LOCKOUT! GOOD LIFT" : "FAILED REP",
        W / 2,
        H * 0.44,
      );
      ctx.fillStyle = "#ece9dd";
      ctx.font = "500 17px Plex, sans-serif";
      ctx.fillText(state.feedback, W / 2, H * 0.55);
      ctx.textAlign = "left";
    }

    ctx.restore();
  }

  function updateChalk(dt) {
    for (let i = chalk.length - 1; i >= 0; i--) {
      const p = chalk[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      p.life -= dt;
      if (p.life <= 0) chalk.splice(i, 1);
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
    game.step(dt);
    processEvents();
    updateChalk(dt);
    const state = game.getState();
    syncHud(state);
    draw(state);
    if (state.phase === "lifting" || chalk.length || state.shake > 0 || state.flex > 0) {
      invalidate();
    }
  }

  function triggerPush() {
    const state = game.getState();
    if (state.phase === "won" || state.phase === "lost") {
      previous = 0;
      chalk.length = 0;
      game.reset(true);
      game.push();
    } else {
      game.push();
    }
    processEvents();
    const next = game.getState();
    syncHud(next);
    draw(next);
    invalidate();
  }

  function handleKey(event) {
    if (!surfaceActive || document.hidden) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest("input, textarea, select")) return;
    if (event.key === " ") {
      event.preventDefault();
      if (event.repeat) return; // Real rapid taps only — no key-repeat cheese!
      triggerPush();
    }
  }

  $("#gym-push").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    triggerPush();
    canvas.focus({ preventScroll: true });
  });
  $("#gym-push").addEventListener("click", (e) => {
    // Allow keyboard Enter/click activation without double-firing after pointerdown
    if (e.detail === 0) triggerPush();
  });
  $("#gym-reset").addEventListener("click", () => {
    previous = 0;
    chalk.length = 0;
    game.reset(false);
    syncHud(game.getState());
    draw(game.getState());
    canvas.focus({ preventScroll: true });
  });
  $("#gym-next").addEventListener("click", () => {
    previous = 0;
    chalk.length = 0;
    game.nextWeight();
    syncHud(game.getState());
    draw(game.getState());
    canvas.focus({ preventScroll: true });
  });
  container.querySelectorAll("[data-weight]").forEach((btn) => {
    btn.addEventListener("click", () => {
      previous = 0;
      chalk.length = 0;
      game.setWeight(Number(btn.dataset.weight));
      syncHud(game.getState());
      draw(game.getState());
      canvas.focus({ preventScroll: true });
    });
  });

  function onVisibility() {
    cancelAnimationFrame(frame);
    frame = null;
    previous = 0;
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
