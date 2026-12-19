import {
  makeDeck,
  shuffle,
  evaluateHand,
  compareHands,
  chooseHolds,
} from "./poker-engine.mjs";

const CHIPS_KEY = "clubhouse-poker-chips";
const face = (rank) => ({ 11: "J", 12: "Q", 13: "K", 14: "A" })[rank] || rank;

export function mountPoker(container, audio) {
  let deck,
    player,
    opponent,
    held = new Set(),
    phase,
    wins = 0,
    rounds = 0,
    streak = 0,
    chips = 500,
    stake = 50;

  try {
    const saved = Number(localStorage.getItem(CHIPS_KEY));
    if (Number.isFinite(saved) && saved >= 25) chips = Math.round(saved);
  } catch {
    /* Storage is optional. */
  }

  container.innerHTML = `
    <div class="game-intro">
      <p>Five-card draw with chips and stakes. Pick your wager, hold your cards, draw once, and beat the house.</p>
      <span id="poker-record">Your wins: 0 / 0</span>
    </div>
    <div class="poker-bankbar" role="group" aria-label="Chips and stake">
      <div class="poker-bank">
        <span>Bankroll <strong id="poker-chips">${chips}</strong></span>
        <span>Pot <strong id="poker-pot">100</strong></span>
        <span id="poker-streak">Streak 0</span>
      </div>
      <div class="poker-stakes" role="group" aria-label="Wager amount">
        <button type="button" class="button" data-stake="25">25</button>
        <button type="button" class="button" data-stake="50" aria-pressed="true">50</button>
        <button type="button" class="button" data-stake="100">100</button>
        <button type="button" class="button" data-stake="all">All-in</button>
      </div>
    </div>
    <div class="poker-felt">
      <div class="hand-caption">The house <span id="house-rank">Cards face down</span></div>
      <div class="card-hand" id="house-hand"></div>
      <div class="table-message" id="poker-message" aria-live="polite"></div>
      <div class="card-hand" id="your-hand"></div>
      <div class="hand-caption">Your hand <span id="player-rank"></span></div>
    </div>
    <div class="game-actions">
      <button class="button button-primary" id="poker-draw">Draw cards</button>
      <button class="button" id="poker-deal">New hand</button>
    </div>
    <details class="game-rules">
      <summary>How to play &amp; hand rankings</summary>
      <p>Choose your stake before drawing. Click a card to hold it, replace the rest once per hand, then compare hands with the house. Strong hands (Straight or better) pay a bonus on top of the pot.</p>
      <p>Strongest to weakest: straight flush, four of a kind, full house, flush, straight, three of a kind, two pair, pair, high card. Suits do not break ties.</p>
    </details>
  `;

  const $ = (name) => container.querySelector(name);

  function saveChips() {
    try {
      localStorage.setItem(CHIPS_KEY, String(chips));
    } catch {
      /* Storage is optional. */
    }
  }

  function effectiveStake() {
    return Math.max(1, Math.min(chips, stake));
  }

  function syncStakes() {
    const activeStake = effectiveStake();
    $("#poker-chips").textContent = String(chips);
    $("#poker-pot").textContent = String(activeStake * 2);
    $("#poker-streak").textContent =
      streak >= 2 ? `Hot streak: ${streak}` : `Streak ${streak}`;
    container.querySelectorAll("[data-stake]").forEach((btn) => {
      const val = btn.dataset.stake;
      const isSelected =
        val === "all" ? stake >= chips && chips > 100 : Number(val) === activeStake;
      btn.disabled = phase !== "draw" || (val !== "all" && Number(val) > chips);
      btn.setAttribute("aria-pressed", String(isSelected));
    });
  }

  function renderHand(target, cards, hidden = false) {
    target.replaceChildren();
    cards.forEach((card, i) => {
      const button = document.createElement(
        target.id === "your-hand" ? "button" : "span",
      );
      button.className =
        "playing-card" +
        (held.has(i) && target.id === "your-hand" ? " is-held" : "");
      const img = document.createElement("img");
      img.src = hidden
        ? "assets/cards/cardBack_green5.png"
        : `assets/cards/card${card.suit}${face(card.rank)}.png`;
      img.alt = hidden
        ? "Face-down card"
        : `${face(card.rank)} of ${card.suit}`;
      img.width = 140;
      img.height = 190;
      button.append(img);
      if (target.id === "your-hand") {
        button.type = "button";
        button.disabled = phase !== "draw";
        button.setAttribute(
          "aria-label",
          `${img.alt}, ${held.has(i) ? "held" : "will be replaced"}`,
        );
        button.setAttribute("aria-pressed", String(held.has(i)));
        const caption = document.createElement("span");
        caption.textContent = held.has(i) ? "Keep" : "Replace";
        button.append(caption);
        button.addEventListener("click", () => {
          held.has(i) ? held.delete(i) : held.add(i);
          audio.play("card");
          render();
          $("#your-hand").children[i].focus({ preventScroll: true });
        });
      }
      target.append(button);
    });
  }

  function render() {
    renderHand($("#house-hand"), opponent, phase === "draw");
    renderHand($("#your-hand"), player);
    $("#player-rank").textContent = evaluateHand(player).name;
    $("#house-rank").textContent =
      phase === "draw" ? "Cards face down" : evaluateHand(opponent).name;
    $("#poker-draw").disabled = phase !== "draw";
    $("#poker-draw").textContent =
      held.size === 5 ? "Stand & reveal" : `Draw ${5 - held.size} & reveal`;
    $("#poker-record").textContent = `Your wins: ${wins} / ${rounds}`;
    syncStakes();
  }

  function deal() {
    if (chips <= 0) {
      chips = 500;
      saveChips();
    }
    if (stake > chips) stake = chips >= 50 ? 50 : chips;
    deck = shuffle(makeDeck());
    player = deck.splice(0, 5);
    opponent = deck.splice(0, 5);
    held = new Set();
    phase = "draw";
    $("#poker-message").textContent = "Set your stake and choose the cards to keep.";
    audio.play("card");
    render();
  }

  function draw() {
    if (phase !== "draw") return;
    const wager = effectiveStake();
    const houseHolds = new Set(chooseHolds(opponent));
    player = player.map((c, i) => (held.has(i) ? c : deck.pop()));
    opponent = opponent.map((c, i) => (houseHolds.has(i) ? c : deck.pop()));
    phase = "result";
    rounds++;
    const result = compareHands(player, opponent);
    const pEval = evaluateHand(player);
    if (result > 0) {
      wins++;
      streak++;
      const bonus = pEval.category >= 6 ? wager : pEval.category >= 4 ? Math.round(wager * 0.5) : 0;
      const net = wager + bonus;
      chips += net;
      saveChips();
      $("#poker-message").textContent = bonus
        ? `Your ${pEval.name.toLowerCase()} wins +${net} chips (includes +${bonus} hand bonus).`
        : `Your hand wins +${net} chips. Nicely played.`;
    } else if (result < 0) {
      streak = 0;
      chips = Math.max(0, chips - wager);
      saveChips();
      $("#poker-message").textContent =
        chips === 0
          ? `The house takes ${wager} chips. Hit New hand for a fresh 500-chip stack.`
          : `The house takes ${wager} chips. Another hand?`;
    } else {
      $("#poker-message").textContent = "A push. Same hand, same kickers; stake returned.";
    }
    audio.play(result > 0 ? "win" : "card");
    render();
  }

  container.querySelectorAll("[data-stake]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (phase !== "draw") return;
      stake = btn.dataset.stake === "all" ? chips : Number(btn.dataset.stake);
      audio.play("click");
      syncStakes();
    });
  });

  $("#poker-draw").addEventListener("click", draw);
  $("#poker-deal").addEventListener("click", deal);
  deal();

  return () => {
    container.replaceChildren();
  };
}
