import { AVATARS, getAvatarById } from "./avatars.js";
import { computeSnakeLayout } from "./board-layout.js";
import { isDatabaseConfigured } from "./firebase-config.js";
import {
  DEFAULT_TURN_DURATION,
  chooseBotMove,
  computeRemainingPipCards,
  getPipTileBreakdown,
  getTileMatchSides,
  hasAnyPlayableTile
} from "./game-logic.js";
import { createSvgIcon } from "./icons.js";
import {
  MAX_PLAYERS,
  MIN_PLAYERS,
  addBotToRoom,
  createRoom,
  getPlayerId,
  joinRoom,
  leaveRoom,
  normalizeRoomCode,
  passTurn,
  playTile,
  removeBotFromRoom,
  returnToWaiting,
  setRoomTurnDuration,
  startGame,
  startNextRound,
  subscribeToRoom
} from "./room-service.js";
import {
  isBgmEnabled,
  isSfxEnabled,
  isSoundMuted,
  playCoinCascade,
  playPassSound,
  playPickupTick,
  playTileClack,
  playTimerTick,
  playTurnChime,
  playWinFanfare,
  setBgmEnabled,
  setSfxEnabled,
  speakPass,
  speakWinOutcome,
  startBgm,
  toggleSoundMute
} from "./sound.js";

const PIP_POSITIONS = {
  0: [],
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8]
};

const state = {
  currentView: "landing",
  selectedAvatar: AVATARS[0].id,
  defaultTurnDuration: DEFAULT_TURN_DURATION,
  roomCode: null,
  isHost: false,
  playerCount: 0,
  unsubscribeRoom: null,
  isBusy: false,
  isMoveBusy: false,
  latestRoom: null,
  activeCounterPip: null,
  lastBoardLength: 0,
  lastTurnId: null,
  lastActionAt: 0,
  lastGameStatus: null,
  lastTickSecond: null,
  autoPassTurnKey: null,
  autoPassTimeout: null,
  autoDiscardTurnKey: null,
  botTurnKey: null,
  botTimeout: null,
  turnTimerInterval: null,
  celebrationTimeout: null,
  celebrationShownKey: null,
  dropCueTimeout: null,
  dragSession: null
};

const els = {};

function cacheElements() {
  els.tableShell = document.querySelector(".table-shell");
  els.portraitWarning = document.getElementById("portrait-warning");
  els.toastContainer = document.getElementById("toast-container");
  els.dbConfigBadge = document.getElementById("db-config-badge");

  els.viewLanding = document.getElementById("view-landing");
  els.viewLobby = document.getElementById("view-lobby");
  els.viewWaiting = document.getElementById("view-waiting");
  els.viewGame = document.getElementById("view-game");

  // Landing
  els.btnLandingPlay = document.getElementById("btn-landing-play");
  els.btnLandingRules = document.getElementById("btn-landing-rules");
  els.btnLandingRulesCard = document.getElementById("btn-landing-rules-card");
  els.btnLandingSettings = document.getElementById("btn-landing-settings");
  els.btnLandingSettingsCard = document.getElementById("btn-landing-settings-card");
  els.btnLandingSound = document.getElementById("btn-landing-sound");

  // Lobby
  els.btnLobbyHome = document.getElementById("btn-lobby-home");
  els.btnLobbySettings = document.getElementById("btn-lobby-settings");
  els.inputPlayerName = document.getElementById("input-player-name");
  els.avatarGrid = document.getElementById("avatar-grid");
  els.btnCreateRoom = document.getElementById("btn-create-room");
  els.formJoinRoom = document.getElementById("form-join-room");
  els.inputRoomCode = document.getElementById("input-room-code");
  els.btnJoinRoom = document.getElementById("btn-join-room");

  // Waiting Room
  els.btnLeaveRoom = document.getElementById("btn-leave-room");
  els.waitingCount = document.getElementById("waiting-count");
  els.waitingTimerGroup = document.getElementById("waiting-timer-group");
  els.displayRoomCode = document.getElementById("display-room-code");
  els.btnCopyCode = document.getElementById("btn-copy-code");
  els.copyBtnText = document.getElementById("copy-btn-text");
  els.playersGrid = document.getElementById("players-grid");
  els.waitingHint = document.getElementById("waiting-hint");
  els.btnStartGame = document.getElementById("btn-start-game");

  // Game View
  els.btnGameBack = document.getElementById("btn-game-back");
  els.gameRoundBadge = document.getElementById("game-round-badge");
  els.btnGameBgm = document.getElementById("btn-game-bgm");
  els.btnGameSfx = document.getElementById("btn-game-sfx");
  els.btnGameSettings = document.getElementById("btn-game-settings");

  els.gameStatusBanner = document.getElementById("game-status-banner");
  els.seatTop = document.getElementById("seat-top");
  els.seatLeft = document.getElementById("seat-left");
  els.seatRight = document.getElementById("seat-right");
  els.seatBottom = document.getElementById("seat-bottom");

  els.boardViewport = document.getElementById("board-viewport");
  els.boardEmptyHint = document.getElementById("board-empty-hint");
  els.boardStage = document.getElementById("board-stage");
  els.dropZoneLeft = document.getElementById("drop-zone-left");
  els.dropZoneRight = document.getElementById("drop-zone-right");
  els.dropZoneCenter = document.getElementById("drop-zone-center");

  els.btnPassTurn = document.getElementById("btn-pass-turn");
  els.myHand = document.getElementById("my-hand");
  els.cardCounterBar = document.getElementById("card-counter-bar");
  els.cardCounterPopover = document.getElementById("card-counter-popover");

  // Celebration & Modals
  els.winCelebrationOverlay = document.getElementById("win-celebration-overlay");
  els.celebrationMult = document.getElementById("celebration-mult");
  els.celebrationTier = document.getElementById("celebration-tier");
  els.celebrationSub = document.getElementById("celebration-sub");
  els.coinFlightLayer = document.getElementById("coin-flight-layer");

  els.modalRoundOver = document.getElementById("modal-round-over");
  els.roundOverWinnerBadge = document.getElementById("round-over-winner-badge");
  els.roundOverTitle = document.getElementById("round-over-title");
  els.roundOverSubtitle = document.getElementById("round-over-subtitle");
  els.roundOverScores = document.getElementById("round-over-scores");
  els.roundOverWaitHint = document.getElementById("round-over-wait-hint");
  els.btnNextRound = document.getElementById("btn-next-round");
  els.btnModalWaiting = document.getElementById("btn-modal-waiting");
  els.btnModalLeave = document.getElementById("btn-modal-leave");

  els.modalExitGame = document.getElementById("modal-exit-game");
  els.btnExitWaiting = document.getElementById("btn-exit-waiting");
  els.btnExitLobby = document.getElementById("btn-exit-lobby");
  els.btnExitCancel = document.getElementById("btn-exit-cancel");

  els.modalSettings = document.getElementById("modal-settings");
  els.btnToggleBgm = document.getElementById("btn-toggle-bgm");
  els.btnToggleSfx = document.getElementById("btn-toggle-sfx");
  els.settingsTimerGroup = document.getElementById("settings-timer-group");
  els.btnCloseSettings = document.getElementById("btn-close-settings");

  els.modalRules = document.getElementById("modal-rules");
  els.btnCloseRules = document.getElementById("btn-close-rules");
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);

  window.setTimeout(() => {
    toast.remove();
  }, 3000);
}

function switchView(viewName) {
  state.currentView = viewName;
  els.viewLanding.classList.toggle("view--active", viewName === "landing");
  els.viewLobby.classList.toggle("view--active", viewName === "lobby");
  els.viewWaiting.classList.toggle("view--active", viewName === "waiting");
  els.viewGame.classList.toggle("view--active", viewName === "game");
  els.tableShell.classList.toggle("table-shell--landing", viewName === "landing");
  els.tableShell.classList.toggle("table-shell--game", viewName === "game");
}

function createAvatarImg(avatarId, altName, className = "avatar-img") {
  const info = getAvatarById(avatarId);
  const img = document.createElement("img");
  img.src = info.image;
  img.alt = altName || info.label;
  img.className = className;
  img.draggable = false;
  return img;
}

function setBusy(busy, actionLabel = "") {
  state.isBusy = busy;
  els.btnCreateRoom.disabled = busy;
  els.btnJoinRoom.disabled = busy;

  const createLabel = els.btnCreateRoom.querySelector("span:last-child");
  if (busy && actionLabel === "create") {
    createLabel.textContent = "Membuat...";
  } else {
    createLabel.textContent = "Buat Room";
  }

  if (busy && actionLabel === "join") {
    els.btnJoinRoom.textContent = "Masuk...";
  } else {
    els.btnJoinRoom.textContent = "Gabung";
  }
}

function renderAvatarPicker() {
  els.avatarGrid.innerHTML = "";

  AVATARS.forEach((avatar) => {
    const isSelected = avatar.id === state.selectedAvatar;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `avatar-btn${isSelected ? " is-selected" : ""}`;
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", String(isSelected));
    btn.setAttribute("aria-label", `Avatar ${avatar.label}`);

    const check = document.createElement("span");
    check.className = "avatar-check";
    check.appendChild(createSvgIcon("check"));

    const medallion = document.createElement("span");
    medallion.className = "avatar-medallion";
    medallion.style.background = avatar.gradient;
    medallion.appendChild(createAvatarImg(avatar.id, avatar.label));

    btn.append(check, medallion);
    btn.addEventListener("click", () => {
      state.selectedAvatar = avatar.id;
      renderAvatarPicker();
    });

    els.avatarGrid.appendChild(btn);
  });
}

function getValidatedName() {
  const name = els.inputPlayerName.value.trim();
  if (name.length < 2) {
    showToast("Masukkan nama pemain minimal 2 karakter.", "error");
    els.inputPlayerName.focus();
    return null;
  }
  return name;
}

function subscribeAndEnterWaitingRoom(code) {
  if (state.unsubscribeRoom) {
    state.unsubscribeRoom();
    state.unsubscribeRoom = null;
  }

  state.roomCode = code;
  els.displayRoomCode.textContent = code;
  switchView("waiting");

  state.unsubscribeRoom = subscribeToRoom(
    code,
    (room) => {
      handleRoomUpdate(room);
    },
    (error) => {
      console.error("Realtime listener error:", error);
      showToast("Koneksi terputus.", "error");
      resetToLobby();
    }
  );
}

function clearAutoPassTimer() {
  if (state.autoPassTimeout) {
    window.clearTimeout(state.autoPassTimeout);
    state.autoPassTimeout = null;
  }
  state.autoPassTurnKey = null;
}

function clearBotTimer() {
  if (state.botTimeout) {
    window.clearTimeout(state.botTimeout);
    state.botTimeout = null;
  }
  state.botTurnKey = null;
}

function clearTurnTicker() {
  if (state.turnTimerInterval) {
    window.clearInterval(state.turnTimerInterval);
    state.turnTimerInterval = null;
  }
}

function clearDropCue() {
  if (state.dropCueTimeout) {
    window.clearTimeout(state.dropCueTimeout);
    state.dropCueTimeout = null;
  }
}

function cleanupDragSession() {
  if (state.dragSession?.ghostEl) {
    state.dragSession.ghostEl.remove();
  }
  if (state.dragSession?.sourceBtn) {
    state.dragSession.sourceBtn.classList.remove("hand-tile--dragging");
  }
  state.dragSession = null;
  els.dropZoneLeft.classList.remove("drop-zone--hover");
  els.dropZoneRight.classList.remove("drop-zone--hover");
  els.dropZoneCenter.classList.remove("drop-zone--hover");
}

function resetGameTracking() {
  clearAutoPassTimer();
  clearBotTimer();
  clearTurnTicker();
  clearDropCue();
  cleanupDragSession();
  if (state.celebrationTimeout) {
    window.clearTimeout(state.celebrationTimeout);
    state.celebrationTimeout = null;
  }
  state.latestRoom = null;
  state.activeCounterPip = null;
  state.isMoveBusy = false;
  state.lastBoardLength = 0;
  state.lastTurnId = null;
  state.lastActionAt = 0;
  state.lastGameStatus = null;
  state.lastTickSecond = null;
  state.autoDiscardTurnKey = null;
  state.celebrationShownKey = null;
  els.cardCounterPopover.classList.add("hidden");
  els.winCelebrationOverlay.classList.add("hidden");
  els.modalRoundOver.classList.add("hidden");
  els.modalExitGame.classList.add("hidden");
}

function resetToLobby() {
  if (state.unsubscribeRoom) {
    state.unsubscribeRoom();
    state.unsubscribeRoom = null;
  }
  state.roomCode = null;
  state.isHost = false;
  state.playerCount = 0;
  resetGameTracking();
  switchView("lobby");
}

function handleRoomUpdate(room) {
  if (!room) {
    showToast("Room telah ditutup.", "info");
    resetToLobby();
    return;
  }

  const myId = getPlayerId();
  const playersList = room.playersList || [];
  const amISeated = playersList.some((p) => p.id === myId);

  if (!amISeated) {
    showToast("Kamu keluar dari room.", "info");
    resetToLobby();
    return;
  }

  state.isHost = room.hostId === myId;
  state.playerCount = playersList.length;
  state.latestRoom = room;

  if (room.status === "playing" && room.game) {
    if (state.currentView !== "game") {
      els.modalExitGame.classList.add("hidden");
      switchView("game");
    }
    renderGameView(room);
    return;
  }

  resetGameTracking();
  renderWaitingRoom(room);
  if (state.currentView !== "waiting") {
    switchView("waiting");
  }
}

/* =========================================================
 * WAITING ROOM
 * ========================================================= */

function renderWaitingRoom(room) {
  const myId = getPlayerId();
  const playersList = room.playersList || [];
  const seatMap = new Map();

  playersList.forEach((player, idx) => {
    const seatIdx =
      typeof player.seat === "number" && !seatMap.has(player.seat)
        ? player.seat
        : idx;
    seatMap.set(seatIdx, player);
  });

  els.displayRoomCode.textContent = room.code || state.roomCode || "----";
  els.waitingCount.textContent = `${playersList.length} / ${MAX_PLAYERS}`;

  const activeDuration = room.settings?.turnDuration || state.defaultTurnDuration;
  els.waitingTimerGroup.querySelectorAll(".timer-pill-btn").forEach((btn) => {
    const sec = Number(btn.dataset.timer);
    btn.classList.toggle("is-active", sec === activeDuration);
    btn.disabled = !state.isHost;
  });

  els.playersGrid.innerHTML = "";
  for (let seat = 0; seat < MAX_PLAYERS; seat += 1) {
    const player = seatMap.get(seat);
    const card = document.createElement("article");

    const seatTag = document.createElement("span");
    seatTag.className = "seat-number";
    seatTag.textContent = `KURSI ${seat + 1}`;
    card.appendChild(seatTag);

    if (player) {
      const isSelf = player.id === myId;
      const isPlayerHost = player.id === room.hostId;
      const avatarInfo = getAvatarById(player.avatar);

      card.className = `seat-card seat-card--occupied${isSelf ? " seat-card--self" : ""}`;

      if (isPlayerHost) {
        const hostBadge = document.createElement("span");
        hostBadge.className = "seat-host-badge";
        hostBadge.textContent = "HOST";
        card.appendChild(hostBadge);
      } else if (player.isBot) {
        const botBadge = document.createElement("span");
        botBadge.className = "seat-bot-badge";
        botBadge.textContent = "BOT";
        card.appendChild(botBadge);

        if (state.isHost) {
          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "btn-remove-bot";
          removeBtn.title = `Keluarkan ${player.name}`;
          removeBtn.setAttribute("aria-label", `Keluarkan ${player.name}`);
          removeBtn.appendChild(createSvgIcon("close"));
          removeBtn.addEventListener("click", () => handleRemoveBot(player.id));
          card.appendChild(removeBtn);
        }
      }

      const avatarCircle = document.createElement("div");
      avatarCircle.className = "seat-avatar";
      avatarCircle.style.background = avatarInfo.gradient;
      avatarCircle.appendChild(createAvatarImg(player.avatar, player.name));

      const nameEl = document.createElement("h3");
      nameEl.className = "seat-player-name";
      nameEl.textContent = player.name;

      const metaEl = document.createElement("div");
      metaEl.className = "seat-meta";
      const dot = document.createElement("span");
      dot.className = "online-dot";
      const statusText = document.createElement("span");
      statusText.textContent = player.isBot ? "Bot AI" : "Siap";
      metaEl.append(dot, statusText);

      card.append(avatarCircle, nameEl, metaEl);
    } else {
      card.className = "seat-card seat-card--empty";

      const emptyCircle = document.createElement("div");
      emptyCircle.className = "seat-avatar seat-avatar--empty";
      emptyCircle.appendChild(createSvgIcon(state.isHost ? "bot" : "plus"));

      const emptyLabel = document.createElement("p");
      emptyLabel.className = "seat-player-name";
      emptyLabel.style.color = "rgba(255, 244, 214, 0.85)";
      emptyLabel.style.fontWeight = "700";
      emptyLabel.textContent = state.isHost ? "Kosong" : "Menunggu...";

      card.append(emptyCircle, emptyLabel);

      if (state.isHost) {
        const addBotBtn = document.createElement("button");
        addBotBtn.type = "button";
        addBotBtn.className = "btn-add-bot";
        addBotBtn.appendChild(createSvgIcon("plus"));
        const span = document.createElement("span");
        span.textContent = "Tambah Bot";
        addBotBtn.appendChild(span);
        addBotBtn.addEventListener("click", handleAddBot);
        card.appendChild(addBotBtn);
      }
    }

    els.playersGrid.appendChild(card);
  }

  const canStart = state.isHost && playersList.length >= MIN_PLAYERS;
  els.btnStartGame.disabled = !canStart;

  if (state.isHost) {
    if (playersList.length < MIN_PLAYERS) {
      els.btnStartGame.textContent = "Mulai Game (Min. 2)";
      els.waitingHint.innerHTML =
        "Undang waluh pakai kode room atau tekan <strong>Tambah Bot</strong>.";
    } else {
      els.btnStartGame.textContent = "Mulai Game";
      els.waitingHint.innerHTML = "Meja siap. Tekan <strong>Mulai Game</strong>.";
    }
  } else {
    els.btnStartGame.textContent = "Menunggu Host...";
    els.waitingHint.textContent =
      playersList.length < MIN_PLAYERS
        ? "Menunggu waluh lain bergabung..."
        : "Menunggu Host memulai...";
  }
}

/* =========================================================
 * GAME TABLE RENDERING
 * ========================================================= */

function getRelativeSeats(turnOrder, myId) {
  const idx = turnOrder.indexOf(myId);
  const rotated =
    idx >= 0
      ? [...turnOrder.slice(idx), ...turnOrder.slice(0, idx)]
      : [...turnOrder];

  const mapping = {
    bottom: rotated[0] || null,
    left: null,
    top: null,
    right: null
  };

  if (rotated.length === 2) {
    mapping.top = rotated[1];
  } else if (rotated.length === 3) {
    mapping.left = rotated[1];
    mapping.right = rotated[2];
  } else if (rotated.length >= 4) {
    mapping.left = rotated[1];
    mapping.top = rotated[2];
    mapping.right = rotated[3];
  }

  return mapping;
}

function createPipHalfElement(val) {
  const half = document.createElement("div");
  half.className = "domino-half";

  const grid = document.createElement("div");
  grid.className = "pip-grid";

  const activeCells = new Set(PIP_POSITIONS[val] || []);
  for (let cell = 0; cell < 9; cell += 1) {
    const slot = document.createElement("span");
    if (activeCells.has(cell)) {
      slot.className = `pip pip--${val}`;
    }
    grid.appendChild(slot);
  }

  half.appendChild(grid);
  return half;
}

function createDominoElement(val1, val2, orientation = "v", extraClass = "") {
  const tile = document.createElement("div");
  tile.className = `domino-tile domino-tile--${orientation}${
    extraClass ? ` ${extraClass}` : ""
  }`;

  const firstHalf = createPipHalfElement(val1);
  const divider = document.createElement("div");
  divider.className = "domino-divider";
  const secondHalf = createPipHalfElement(val2);

  tile.append(firstHalf, divider, secondHalf);
  return tile;
}

function renderPlayerSeatHud(containerEl, playerId, room, game, isSelf) {
  if (!playerId) {
    containerEl.classList.add("hidden");
    containerEl.classList.remove("is-active-turn");
    containerEl.innerHTML = "";
    return;
  }

  const player = room.players?.[playerId];
  if (!player) {
    containerEl.classList.add("hidden");
    return;
  }

  containerEl.classList.remove("hidden");
  const isTurn = game.status === "playing" && game.currentTurn === playerId;
  containerEl.classList.toggle("is-active-turn", isTurn);
  containerEl.dataset.playerId = playerId;

  const avatarInfo = getAvatarById(player.avatar);
  const score = game.scores?.[playerId] ?? 0;
  const remainingCards =
    typeof game.handCounts?.[playerId] === "number"
      ? game.handCounts[playerId]
      : Array.isArray(game.hands?.[playerId])
        ? game.hands[playerId].length
        : 0;

  containerEl.innerHTML = "";

  const profileCol = document.createElement("div");
  profileCol.className = "seat-profile-col";

  if (isTurn) {
    const timerPill = document.createElement("span");
    timerPill.className = "turn-timer-pill";
    timerPill.dataset.timerPill = playerId;
    timerPill.textContent = `${game.turnDuration || DEFAULT_TURN_DURATION}d`;
    profileCol.appendChild(timerPill);
  }

  const avatarRing = document.createElement("div");
  avatarRing.className = "hud-avatar-ring";

  const avatarEl = document.createElement("div");
  avatarEl.className = "hud-avatar";
  avatarEl.style.background = avatarInfo.gradient;
  avatarEl.appendChild(createAvatarImg(player.avatar, player.name));
  avatarRing.appendChild(avatarEl);

  const nameRow = document.createElement("div");
  nameRow.className = "hud-name-row";

  const nameEl = document.createElement("span");
  nameEl.className = "hud-name";
  nameEl.textContent = player.name;
  nameRow.appendChild(nameEl);

  if (player.isBot) {
    const botTag = document.createElement("span");
    botTag.className = "hud-bot-tag";
    botTag.textContent = "BOT";
    nameRow.appendChild(botTag);
  }

  const scoreEl = document.createElement("span");
  scoreEl.className = "seat-score-pill";
  scoreEl.textContent = Number(score).toLocaleString("id-ID");

  const passEvt = game.lastPassEvent;
  if (passEvt && Date.now() - (passEvt.at || 0) < 4000) {
    if (passEvt.passerId === playerId) {
      const deltaEl = document.createElement("span");
      deltaEl.className = "score-delta-float score-delta-float--neg";
      deltaEl.textContent = `-${passEvt.amount}`;
      profileCol.appendChild(deltaEl);
    } else if (passEvt.beneficiaryId === playerId) {
      const deltaEl = document.createElement("span");
      deltaEl.className = "score-delta-float score-delta-float--pos";
      deltaEl.textContent = `+${passEvt.amount}`;
      profileCol.appendChild(deltaEl);
    }
  }

  profileCol.append(avatarRing, nameRow, scoreEl);
  containerEl.appendChild(profileCol);

  if (!isSelf) {
    const cardBadge = document.createElement("div");
    cardBadge.className = "red-card-badge";
    cardBadge.setAttribute("aria-label", `Sisa ${remainingCards} kartu`);
    cardBadge.textContent = String(remainingCards);
    containerEl.appendChild(cardBadge);
  }

  if (game.passedPlayers?.[playerId]) {
    const passBadge = document.createElement("span");
    passBadge.className = "pass-tag";
    passBadge.textContent = "Lewat";
    containerEl.appendChild(passBadge);
  }
}

function renderBoardChain(game) {
  const board = Array.isArray(game.board) ? game.board : [];
  els.boardStage.innerHTML = "";
  els.boardEmptyHint.classList.toggle("hidden", board.length > 0);

  if (board.length === 0) {
    return;
  }

  const rect = els.boardViewport.getBoundingClientRect();
  const width = rect.width || 480;
  const height = rect.height || 200;
  const layout = computeSnakeLayout(board, width, height);

  layout.tiles.forEach((item, idx) => {
    const isLatest =
      typeof item.tile.seq === "number"
        ? item.tile.seq === board.length
        : idx === board.length - 1;

    const wrap = document.createElement("div");
    wrap.className = `board-tile-wrap${isLatest ? " is-latest" : ""}`;

    wrap.style.left = `${item.x * layout.scale + layout.offsetX}px`;
    wrap.style.top = `${item.y * layout.scale + layout.offsetY}px`;
    wrap.style.transform = `scale(${layout.scale})`;

    const tileEl = createDominoElement(item.val1, item.val2, item.orientation);
    wrap.appendChild(tileEl);
    els.boardStage.appendChild(wrap);
  });
}

/* =========================================================
 * PRESS-AND-HOLD CARD COUNTER & BREAKDOWN POPOVER
 * ========================================================= */

function hideCounterPopover() {
  if (state.activeCounterPip === null) return;
  state.activeCounterPip = null;
  els.cardCounterPopover.classList.add("hidden");
  if (state.latestRoom?.game) {
    renderCardCounter(state.latestRoom.game);
  }
}

function renderCardCounter(game) {
  if (!els.cardCounterBar) return;
  const board = Array.isArray(game.board) ? game.board : [];
  const counts = computeRemainingPipCards(board);
  els.cardCounterBar.innerHTML = "";

  for (let pip = 0; pip <= 6; pip += 1) {
    const remaining = counts[pip] ?? 0;
    const isActive = state.activeCounterPip === pip;

    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = `counter-chip${remaining === 0 ? " counter-chip--zero" : ""}${
      isActive ? " is-active" : ""
    }`;
    chip.setAttribute("aria-label", `Tahan untuk rincian angka ${pip}: sisa ${remaining}`);

    const icon = document.createElement("div");
    icon.className = "counter-pip-icon";
    if (pip === 0) {
      const zeroLabel = document.createElement("span");
      zeroLabel.className = "counter-zero-dot";
      zeroLabel.textContent = "0";
      icon.appendChild(zeroLabel);
    } else {
      icon.appendChild(createPipHalfElement(pip));
    }

    const countEl = document.createElement("span");
    countEl.className = "counter-count";
    countEl.textContent = String(remaining);

    chip.append(icon, countEl);

    chip.addEventListener("contextmenu", (e) => e.preventDefault());
    chip.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      state.activeCounterPip = pip;
      renderCardCounter(game);
      renderCardCounterPopover(game);
    });
    chip.addEventListener("pointerleave", hideCounterPopover);
    chip.addEventListener("pointercancel", hideCounterPopover);
    chip.addEventListener("lostpointercapture", hideCounterPopover);

    els.cardCounterBar.appendChild(chip);
  }
}

function renderCardCounterPopover(game) {
  if (state.activeCounterPip === null || !game) {
    els.cardCounterPopover.classList.add("hidden");
    return;
  }

  const pip = state.activeCounterPip;
  const board = Array.isArray(game.board) ? game.board : [];
  const items = getPipTileBreakdown(pip, board);
  const remainingCount = items.filter((item) => !item.played).length;

  els.cardCounterPopover.innerHTML = "";
  els.cardCounterPopover.classList.remove("hidden");

  const header = document.createElement("div");
  header.className = "popover-header";
  header.textContent = `Angka ${pip} • Sisa ${remainingCount}/7`;

  const row = document.createElement("div");
  row.className = "popover-tiles-row";

  items.forEach((item) => {
    const wrap = document.createElement("div");
    wrap.className = `popover-tile-item${item.played ? " is-played" : ""}`;
    wrap.appendChild(createDominoElement(item.topVal, item.bottomVal, "v"));

    const lbl = document.createElement("span");
    lbl.className = "popover-tile-label";
    lbl.textContent = `${item.topVal}-${item.bottomVal}`;
    wrap.appendChild(lbl);

    row.appendChild(wrap);
  });

  els.cardCounterPopover.append(header, row);
}

/* =========================================================
 * AUTO-SKIP (~0.9s), TURN TIMER (15-30s) & BOT LOOP
 * ========================================================= */

function syncAutoPassTimer(game, isMyTurn, hasPlayable, myHandLen) {
  const shouldAutoPass =
    isMyTurn &&
    game.status === "playing" &&
    !hasPlayable &&
    myHandLen > 0 &&
    !state.isMoveBusy;

  if (!shouldAutoPass) {
    clearAutoPassTimer();
    return;
  }

  const boardLen = Array.isArray(game.board) ? game.board.length : 0;
  const turnKey = `${game.round || 1}:${boardLen}:${game.consecutivePasses || 0}:${game.currentTurn}`;

  if (state.autoPassTurnKey === turnKey) {
    return;
  }

  clearAutoPassTimer();
  state.autoPassTurnKey = turnKey;
  els.btnPassTurn.textContent = "Lewat...";

  state.autoPassTimeout = window.setTimeout(() => {
    clearAutoPassTimer();
    handlePassTurn();
  }, 900);
}

function syncTurnTicker(room, game, myId) {
  if (!game || game.status !== "playing") {
    clearTurnTicker();
    return;
  }

  const updateTick = () => {
    if (!state.latestRoom?.game || state.latestRoom.game.status !== "playing") {
      clearTurnTicker();
      return;
    }

    const g = state.latestRoom.game;
    const duration = g.turnDuration || DEFAULT_TURN_DURATION;
    const startedAt = g.turnStartedAt || Date.now();
    const elapsedMs = Math.max(0, Date.now() - startedAt);
    const remainingSec = Math.max(
      0,
      Math.ceil((duration * 1000 - elapsedMs) / 1000)
    );

    const activePill = document.querySelector(
      `[data-timer-pill="${g.currentTurn}"]`
    );
    if (activePill) {
      activePill.textContent = `${remainingSec}d`;
      activePill.classList.toggle("turn-timer-pill--urgent", remainingSec <= 5);
    }

    if (
      g.currentTurn === myId &&
      remainingSec <= 5 &&
      remainingSec > 0 &&
      state.lastTickSecond !== remainingSec
    ) {
      state.lastTickSecond = remainingSec;
      playTimerTick();
    }

    if (
      g.currentTurn === myId &&
      remainingSec <= 0 &&
      !state.isMoveBusy
    ) {
      const boardLen = Array.isArray(g.board) ? g.board.length : 0;
      const discardKey = `${g.round}:${boardLen}:${g.consecutivePasses || 0}:${g.currentTurn}`;
      if (state.autoDiscardTurnKey !== discardKey) {
        state.autoDiscardTurnKey = discardKey;
        triggerAutoDiscard(g, myId);
      }
    }
  };

  if (!state.turnTimerInterval) {
    state.turnTimerInterval = window.setInterval(updateTick, 250);
  }
  updateTick();
}

async function triggerAutoDiscard(game, myId) {
  const myHand = Array.isArray(game.hands?.[myId]) ? game.hands[myId] : [];
  const board = Array.isArray(game.board) ? game.board : [];
  const leftEnd = typeof game.leftEnd === "number" ? game.leftEnd : null;
  const rightEnd = typeof game.rightEnd === "number" ? game.rightEnd : null;

  const move = chooseBotMove(myHand, board, leftEnd, rightEnd);
  if (move.action === "play") {
    await executePlayTile(move.tileIndex, move.side, myId);
  } else {
    await handlePassTurn();
  }
}

function syncHostBotTurn(room, game) {
  if (!state.isHost || !game || game.status !== "playing") {
    clearBotTimer();
    return;
  }

  const activeId = game.currentTurn;
  const activePlayer = room.players?.[activeId];
  if (!activePlayer?.isBot) {
    clearBotTimer();
    return;
  }

  const boardLen = Array.isArray(game.board) ? game.board.length : 0;
  const botKey = `${game.round}:${boardLen}:${game.consecutivePasses || 0}:${activeId}`;
  if (state.botTurnKey === botKey) {
    return;
  }

  clearBotTimer();
  state.botTurnKey = botKey;

  const botHand = Array.isArray(game.hands?.[activeId]) ? game.hands[activeId] : [];
  const board = Array.isArray(game.board) ? game.board : [];
  const leftEnd = typeof game.leftEnd === "number" ? game.leftEnd : null;
  const rightEnd = typeof game.rightEnd === "number" ? game.rightEnd : null;
  const move = chooseBotMove(botHand, board, leftEnd, rightEnd);
  const maxAllowedMs = Math.max(
    1500,
    ((game.turnDuration || DEFAULT_TURN_DURATION) - 2) * 1000
  );
  const rawDelayMs =
    move.action === "pass"
      ? 1400 + Math.floor(Math.random() * 700)
      : 2200 + Math.floor(Math.random() * 1600);
  const delayMs = Math.min(maxAllowedMs, rawDelayMs);

  state.botTimeout = window.setTimeout(async () => {
    clearBotTimer();
    if (!state.latestRoom?.game || state.latestRoom.game.status !== "playing") return;
    if (state.latestRoom.game.currentTurn !== activeId) return;

    try {
      if (move.action === "play") {
        await playTile(state.roomCode, move.tileIndex, move.side, activeId);
      } else {
        await passTurn(state.roomCode, activeId);
      }
    } catch (err) {
      console.warn("[BotTurn] Gagal menjalankan aksi bot:", err);
    }
  }, delayMs);
}

/* =========================================================
 * DRAG-AND-DROP + SINGLE-SIDE CLICK
 * ========================================================= */

function updateDropZonesVisibility({ showLeft, showRight, showCenter }) {
  els.dropZoneLeft.classList.toggle("hidden", !showLeft);
  els.dropZoneRight.classList.toggle("hidden", !showRight);
  els.dropZoneCenter.classList.toggle("hidden", !showCenter);
}

function flashDualDropCue() {
  clearDropCue();
  playPickupTick();
  updateDropZonesVisibility({
    showLeft: true,
    showRight: true,
    showCenter: false
  });
  state.dropCueTimeout = window.setTimeout(() => {
    if (!state.dragSession?.dragging) {
      updateDropZonesVisibility({
        showLeft: false,
        showRight: false,
        showCenter: false
      });
    }
  }, 700);
}

function detectDropSideFromPoint(clientX, clientY, match, isEmptyBoard) {
  const checkRect = (el) => {
    if (el.classList.contains("hidden")) return false;
    const r = el.getBoundingClientRect();
    const pad = 18;
    return (
      clientX >= r.left - pad &&
      clientX <= r.right + pad &&
      clientY >= r.top - pad &&
      clientY <= r.bottom + pad
    );
  };

  if (isEmptyBoard && checkRect(els.dropZoneCenter)) {
    return "right";
  }
  if (match.canLeft && checkRect(els.dropZoneLeft)) {
    return "left";
  }
  if (match.canRight && checkRect(els.dropZoneRight)) {
    return "right";
  }

  const vp = els.boardViewport.getBoundingClientRect();
  if (
    clientX >= vp.left - 12 &&
    clientX <= vp.right + 12 &&
    clientY >= vp.top - 12 &&
    clientY <= vp.bottom + 12
  ) {
    if (isEmptyBoard) return "right";
    if (match.needsChoice) {
      return clientX < vp.left + vp.width / 2 ? "left" : "right";
    }
    return match.canLeft ? "left" : "right";
  }

  return null;
}

function attachPlayableTileEvents(btn, index, tile, match, isEmptyBoard) {
  btn.addEventListener("pointerdown", (e) => {
    if (state.isMoveBusy || e.button > 0) return;
    e.preventDefault();
    clearDropCue();

    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unavailable
    }

    const session = {
      pointerId: e.pointerId,
      index,
      tile,
      match,
      isEmptyBoard,
      startX: e.clientX,
      startY: e.clientY,
      dragging: false,
      ghostEl: null,
      sourceBtn: btn
    };
    state.dragSession = session;

    const onMove = (ev) => {
      if (!state.dragSession || ev.pointerId !== session.pointerId) return;
      const dist = Math.hypot(ev.clientX - session.startX, ev.clientY - session.startY);

      if (!session.dragging && dist > 10) {
        session.dragging = true;
        btn.classList.add("hand-tile--dragging");
        playPickupTick();

        const ghost = document.createElement("div");
        ghost.className = "drag-ghost-tile";
        ghost.appendChild(createDominoElement(tile.a, tile.b, "v"));
        document.body.appendChild(ghost);
        session.ghostEl = ghost;

        updateDropZonesVisibility({
          showLeft: !isEmptyBoard && match.canLeft,
          showRight: !isEmptyBoard && match.canRight,
          showCenter: isEmptyBoard
        });
      }

      if (session.dragging && session.ghostEl) {
        session.ghostEl.style.left = `${ev.clientX}px`;
        session.ghostEl.style.top = `${ev.clientY}px`;

        const hoverSide = detectDropSideFromPoint(
          ev.clientX,
          ev.clientY,
          match,
          isEmptyBoard
        );
        els.dropZoneLeft.classList.toggle(
          "drop-zone--hover",
          !isEmptyBoard && hoverSide === "left"
        );
        els.dropZoneRight.classList.toggle(
          "drop-zone--hover",
          !isEmptyBoard && hoverSide === "right"
        );
        els.dropZoneCenter.classList.toggle(
          "drop-zone--hover",
          isEmptyBoard && hoverSide === "right"
        );
      }
    };

    const cleanupListeners = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onCancel);
    };

    const onEnd = (ev) => {
      if (!state.dragSession || ev.pointerId !== session.pointerId) return;
      cleanupListeners();

      const wasDragging = session.dragging;
      const dropSide = wasDragging
        ? detectDropSideFromPoint(ev.clientX, ev.clientY, match, isEmptyBoard)
        : null;

      cleanupDragSession();
      updateDropZonesVisibility({
        showLeft: false,
        showRight: false,
        showCenter: false
      });

      if (wasDragging) {
        if (dropSide) {
          executePlayTile(index, dropSide);
        } else if (state.latestRoom?.game) {
          renderGameView(state.latestRoom);
        }
      } else {
        handleHandTileClick(index, match);
      }
    };

    const onCancel = (ev) => {
      if (!state.dragSession || ev.pointerId !== session.pointerId) return;
      cleanupListeners();
      cleanupDragSession();
      updateDropZonesVisibility({
        showLeft: false,
        showRight: false,
        showCenter: false
      });
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onCancel);
  });
}

function renderMyHand(room, game, myId) {
  const myHand = Array.isArray(game.hands?.[myId]) ? game.hands[myId] : [];
  const board = Array.isArray(game.board) ? game.board : [];
  const leftEnd = typeof game.leftEnd === "number" ? game.leftEnd : null;
  const rightEnd = typeof game.rightEnd === "number" ? game.rightEnd : null;
  const isMyTurn = game.status === "playing" && game.currentTurn === myId;
  const isEmptyBoard = board.length === 0;

  if (!state.dragSession?.dragging) {
    updateDropZonesVisibility({
      showLeft: false,
      showRight: false,
      showCenter: false
    });
  }

  const hasPlayable =
    isMyTurn && hasAnyPlayableTile(myHand, board, leftEnd, rightEnd);
  const showPassBtn =
    isMyTurn && game.status === "playing" && !hasPlayable && myHand.length > 0;

  els.btnPassTurn.classList.toggle("hidden", !showPassBtn);
  els.btnPassTurn.disabled = state.isMoveBusy;
  syncAutoPassTimer(game, isMyTurn, hasPlayable, myHand.length);

  els.myHand.innerHTML = "";
  myHand.forEach((tile, index) => {
    const match = getTileMatchSides(tile, board, leftEnd, rightEnd);
    const btn = document.createElement("button");
    btn.type = "button";

    let stateClass = "hand-tile--waiting";
    if (isMyTurn) {
      stateClass = match.playable ? "hand-tile--playable" : "hand-tile--dimmed";
    }

    btn.className = `hand-tile-btn ${stateClass}`;
    btn.disabled = !isMyTurn || !match.playable || state.isMoveBusy;
    btn.setAttribute("aria-label", `Kartu ${tile.a}-${tile.b}`);
    btn.appendChild(createDominoElement(tile.a, tile.b, "v"));

    if (isMyTurn && match.playable) {
      attachPlayableTileEvents(btn, index, tile, match, isEmptyBoard);
    }

    els.myHand.appendChild(btn);
  });
}

/* =========================================================
 * WIN CELEBRATION, FLYING COINS & RESULT MODAL
 * ========================================================= */

function spawnCoinCascade(winnerId) {
  els.coinFlightLayer.innerHTML = "";
  const winnerEl = document.querySelector(`[data-player-id="${winnerId}"]`);
  const wRect = winnerEl?.getBoundingClientRect();
  const targetX = wRect ? wRect.left + wRect.width / 2 : window.innerWidth / 2;
  const targetY = wRect ? wRect.top + wRect.height / 2 : window.innerHeight / 2;

  const losers = [...document.querySelectorAll("[data-player-id]")].filter(
    (el) => el.dataset.playerId !== winnerId && !el.classList.contains("hidden")
  );

  for (let i = 0; i < 14; i += 1) {
    const sourceEl = losers.length > 0 ? losers[i % losers.length] : null;
    const sRect = sourceEl?.getBoundingClientRect();
    const startX = sRect
      ? sRect.left + sRect.width / 2 + (Math.random() * 24 - 12)
      : window.innerWidth / 2 + (Math.random() * 140 - 70);
    const startY = sRect
      ? sRect.top + sRect.height / 2 + (Math.random() * 24 - 12)
      : window.innerHeight * 0.72;

    const coin = document.createElement("div");
    coin.className = "flying-coin";
    coin.style.left = `${startX}px`;
    coin.style.top = `${startY}px`;
    coin.style.setProperty("--dx", `${targetX - startX}px`);
    coin.style.setProperty("--dy", `${targetY - startY}px`);
    coin.style.animationDelay = `${(i % 5) * 65}ms`;
    els.coinFlightLayer.appendChild(coin);
  }
}

function populateRoundOverModal(room, game, myId) {
  const result = game.roundResult;
  const isMeWinner = result.winnerId === myId;
  const winnerPlayer = room.players?.[result.winnerId];
  const tier = result.winTier || { key: "single", label: "Single", multiplier: 1 };

  els.roundOverWinnerBadge.innerHTML = "";
  els.roundOverWinnerBadge.appendChild(createSvgIcon("trophy"));
  const winnerAvatarBox = document.createElement("span");
  winnerAvatarBox.className = "round-player-avatar";
  winnerAvatarBox.style.width = "36px";
  winnerAvatarBox.style.height = "36px";
  winnerAvatarBox.appendChild(createAvatarImg(winnerPlayer?.avatar, winnerPlayer?.name));
  els.roundOverWinnerBadge.appendChild(winnerAvatarBox);

  els.roundOverTitle.textContent = isMeWinner
    ? `Kamu Menang (${tier.label} ${tier.multiplier}x)!`
    : `${result.winnerName} Menang (${tier.label} ${tier.multiplier}x)!`;

  const formattedAward = Number(result.pointsAwarded || 0).toLocaleString("id-ID");
  els.roundOverSubtitle.textContent =
    result.reason === "blocked"
      ? `Gaple Mati • +${formattedAward} Poin`
      : `Domino ${tier.label} (${tier.multiplier}x) • +${formattedAward} Poin`;

  els.roundOverScores.innerHTML = "";
  const turnOrder = Array.isArray(game.turnOrder) ? game.turnOrder : [];
  turnOrder.forEach((pid) => {
    const player = room.players?.[pid];
    const pName = player?.name || "Pemain";
    const totalScore = game.scores?.[pid] ?? 0;
    const remPips = result.pipTotals?.[pid] ?? 0;
    const remCards = Array.isArray(result.remainingHands?.[pid])
      ? result.remainingHands[pid]
      : Array.isArray(game.hands?.[pid])
        ? game.hands[pid]
        : [];
    const delta =
      typeof result.roundDeltas?.[pid] === "number"
        ? result.roundDeltas[pid]
        : result.endScoreDeltas?.[pid] ?? 0;

    const row = document.createElement("div");
    row.className = `round-score-row${
      pid === result.winnerId ? " is-winner" : ""
    }`;

    const left = document.createElement("div");
    left.className = "round-player-info";
    const av = document.createElement("span");
    av.className = "round-player-avatar";
    av.appendChild(createAvatarImg(player?.avatar, pName));
    const nameSpan = document.createElement("span");
    nameSpan.className = "round-player-name";
    nameSpan.textContent = pName;
    left.append(av, nameSpan);

    const cardsList = document.createElement("div");
    cardsList.className = "mini-domino-list";
    if (remCards.length === 0) {
      const emptySpan = document.createElement("span");
      emptySpan.className = "mini-domino-empty";
      emptySpan.textContent = "Habis";
      cardsList.appendChild(emptySpan);
    } else {
      remCards.forEach((t) => {
        const chip = document.createElement("span");
        chip.className = "mini-domino-chip";
        chip.textContent = `${t.a}|${t.b}`;
        cardsList.appendChild(chip);
      });
    }

    const right = document.createElement("div");
    right.className = "round-score-meta";
    const deltaSpan = document.createElement("span");
    deltaSpan.className = `round-delta-pill ${
      delta > 0 ? "delta-pos" : delta < 0 ? "delta-neg" : "delta-zero"
    }`;
    const formattedDelta = Math.abs(delta).toLocaleString("id-ID");
    deltaSpan.textContent =
      delta > 0 ? `+${formattedDelta}` : delta < 0 ? `-${formattedDelta}` : "0";

    const totalSpan = document.createElement("span");
    totalSpan.className = "round-total-text";
    totalSpan.textContent = `Sisa ${remPips} • ${Number(totalScore).toLocaleString("id-ID")}`;

    right.append(deltaSpan, totalSpan);
    row.append(left, cardsList, right);
    els.roundOverScores.appendChild(row);
  });

  els.btnNextRound.classList.toggle("hidden", !state.isHost);
  els.btnModalWaiting.classList.toggle("hidden", !state.isHost);
  els.roundOverWaitHint.classList.toggle("hidden", state.isHost);
}

function renderRoundOverFlow(room, game, myId) {
  const show = game.status === "round_over" && Boolean(game.roundResult);
  if (!show) {
    els.winCelebrationOverlay.classList.add("hidden");
    els.modalRoundOver.classList.add("hidden");
    return;
  }

  populateRoundOverModal(room, game, myId);
  const celebKey = `${game.round || 1}:${game.roundResult.winnerId}`;

  if (state.celebrationShownKey !== celebKey) {
    state.celebrationShownKey = celebKey;
    const tier = game.roundResult.winTier || { key: "single", label: "Single", multiplier: 1 };

    els.celebrationMult.textContent = `${tier.multiplier}x`;
    els.celebrationTier.textContent = tier.label.toUpperCase();
    els.celebrationSub.textContent =
      game.roundResult.reason === "blocked"
        ? `Gaple Mati • ${game.roundResult.winnerName}`
        : `${game.roundResult.winnerName} Menang!`;

    els.modalRoundOver.classList.add("hidden");
    els.winCelebrationOverlay.classList.remove("hidden");
    spawnCoinCascade(game.roundResult.winnerId);
    playCoinCascade();

    if (state.celebrationTimeout) {
      window.clearTimeout(state.celebrationTimeout);
    }
    state.celebrationTimeout = window.setTimeout(() => {
      els.winCelebrationOverlay.classList.add("hidden");
      if (state.latestRoom?.game?.status === "round_over") {
        els.modalRoundOver.classList.remove("hidden");
      }
    }, 1850);
  } else if (els.winCelebrationOverlay.classList.contains("hidden")) {
    els.modalRoundOver.classList.remove("hidden");
  }
}

function handleGameAudioTransitions(game, myId) {
  const boardLen = Array.isArray(game.board) ? game.board.length : 0;
  const actionAt = game.lastAction?.at || 0;
  const actionType = game.lastAction?.type || "";

  if (boardLen > state.lastBoardLength) {
    playTileClack();
  } else if (actionType === "pass" && actionAt > state.lastActionAt) {
    playPassSound();
    speakPass();
  }

  if (
    game.status === "round_over" &&
    state.lastGameStatus !== "round_over"
  ) {
    playWinFanfare();
    const tier = game.roundResult?.winTier || { key: "single", label: "Single" };
    speakWinOutcome({
      tierKey: tier.key,
      tierLabel: tier.label,
      didWin: game.roundResult?.winnerId === myId
    });
  } else if (
    game.status === "playing" &&
    game.currentTurn === myId &&
    state.lastTurnId !== myId
  ) {
    playTurnChime();
  }

  state.lastBoardLength = boardLen;
  state.lastTurnId = game.currentTurn;
  state.lastActionAt = actionAt;
  state.lastGameStatus = game.status;
}

function renderGameView(room) {
  const myId = getPlayerId();
  const game = room.game;
  if (!game) return;

  const turnOrder = Array.isArray(game.turnOrder)
    ? game.turnOrder
    : (room.playersList || []).map((p) => p.id);

  els.gameRoundBadge.textContent = `${room.code} • R${game.round || 1}`;

  const activePlayerName =
    room.players?.[game.currentTurn]?.name || "Pemain";
  if (game.status === "round_over") {
    els.gameStatusBanner.textContent =
      game.lastAction?.text || "Ronde selesai";
  } else if (game.currentTurn === myId) {
    els.gameStatusBanner.textContent = "Giliran Anda";
  } else {
    els.gameStatusBanner.textContent =
      game.lastAction?.text && game.lastAction?.playerId !== game.currentTurn
        ? `${game.lastAction.text} • Giliran ${activePlayerName}`
        : `Giliran ${activePlayerName}`;
  }

  const seats = getRelativeSeats(turnOrder, myId);
  renderPlayerSeatHud(els.seatBottom, seats.bottom, room, game, true);
  renderPlayerSeatHud(els.seatLeft, seats.left, room, game, false);
  renderPlayerSeatHud(els.seatTop, seats.top, room, game, false);
  renderPlayerSeatHud(els.seatRight, seats.right, room, game, false);

  renderMyHand(room, game, myId);
  renderCardCounter(game);
  renderCardCounterPopover(game);
  renderBoardChain(game);
  renderRoundOverFlow(room, game, myId);
  handleGameAudioTransitions(game, myId);
  syncTurnTicker(room, game, myId);
  syncHostBotTurn(room, game);
}

/* =========================================================
 * ACTIONS & HANDLERS
 * ========================================================= */

async function executePlayTile(tileIndex, side, actorIdOverride = null) {
  if (!state.roomCode || state.isMoveBusy) return;
  clearAutoPassTimer();
  clearDropCue();
  state.isMoveBusy = true;
  updateDropZonesVisibility({ showLeft: false, showRight: false, showCenter: false });

  try {
    await playTile(state.roomCode, tileIndex, side, actorIdOverride);
  } catch (err) {
    console.error("[PlayTile] Error:", err);
    showToast(err.message || "Gagal menurunkan kartu.", "error");
  } finally {
    state.isMoveBusy = false;
    if (state.latestRoom?.status === "playing") {
      renderGameView(state.latestRoom);
    }
  }
}

function handleHandTileClick(index, match) {
  if (state.isMoveBusy) return;
  const game = state.latestRoom?.game;
  const board = Array.isArray(game?.board) ? game.board : [];

  if (board.length === 0) {
    executePlayTile(index, "right");
    return;
  }

  if (match.needsChoice) {
    // Dual-end card must be dragged left or right (no button selector)
    flashDualDropCue();
    return;
  }

  const side = match.canLeft ? "left" : "right";
  executePlayTile(index, side);
}

async function handlePassTurn() {
  if (!state.roomCode || state.isMoveBusy) return;
  clearAutoPassTimer();
  state.isMoveBusy = true;
  els.btnPassTurn.disabled = true;

  try {
    await passTurn(state.roomCode);
  } catch (err) {
    console.error("[PassTurn] Error:", err);
    showToast(err.message || "Gagal lewat.", "error");
  } finally {
    state.isMoveBusy = false;
  }
}

async function handleAddBot() {
  if (!state.roomCode || !state.isHost) return;
  try {
    await addBotToRoom(state.roomCode);
  } catch (err) {
    showToast(err.message || "Gagal tambah Bot.", "error");
  }
}

async function handleRemoveBot(botId) {
  if (!state.roomCode || !state.isHost) return;
  try {
    await removeBotFromRoom(state.roomCode, botId);
  } catch (err) {
    showToast(err.message || "Gagal hapus Bot.", "error");
  }
}

async function handleSetTurnDuration(seconds) {
  state.defaultTurnDuration = seconds;
  updateSettingsModalUI();

  if (state.roomCode && state.isHost && state.currentView === "waiting") {
    try {
      await setRoomTurnDuration(state.roomCode, seconds);
    } catch (err) {
      showToast(err.message || "Gagal atur waktu.", "error");
    }
  }
}

function updateAudioButtonsUI() {
  const masterMuted = isSoundMuted();
  document.querySelectorAll(".js-sound-toggle").forEach((btn) => {
    btn.classList.toggle("is-muted", masterMuted);
    btn.setAttribute("aria-pressed", String(masterMuted));
    btn.querySelectorAll(".js-sound-on").forEach((el) => el.classList.toggle("hidden", masterMuted));
    btn.querySelectorAll(".js-sound-off").forEach((el) => el.classList.toggle("hidden", !masterMuted));
  });

  const bgmOn = isBgmEnabled();
  if (els.btnGameBgm) {
    els.btnGameBgm.classList.toggle("is-muted", !bgmOn);
    els.btnGameBgm.setAttribute("aria-pressed", String(bgmOn));
    els.btnGameBgm.querySelector(".js-bgm-on")?.classList.toggle("hidden", !bgmOn);
    els.btnGameBgm.querySelector(".js-bgm-off")?.classList.toggle("hidden", bgmOn);
  }

  const sfxOn = isSfxEnabled();
  if (els.btnGameSfx) {
    els.btnGameSfx.classList.toggle("is-muted", !sfxOn);
    els.btnGameSfx.setAttribute("aria-pressed", String(sfxOn));
    els.btnGameSfx.querySelector(".js-sfx-on")?.classList.toggle("hidden", !sfxOn);
    els.btnGameSfx.querySelector(".js-sfx-off")?.classList.toggle("hidden", sfxOn);
  }
}

function updateSettingsModalUI() {
  const bgmOn = isBgmEnabled();
  els.btnToggleBgm.textContent = bgmOn ? "Aktif" : "Mati";
  els.btnToggleBgm.classList.toggle("is-off", !bgmOn);
  els.btnToggleBgm.setAttribute("aria-pressed", String(bgmOn));

  const sfxOn = isSfxEnabled();
  els.btnToggleSfx.textContent = sfxOn ? "Aktif" : "Mati";
  els.btnToggleSfx.classList.toggle("is-off", !sfxOn);
  els.btnToggleSfx.setAttribute("aria-pressed", String(sfxOn));

  els.settingsTimerGroup.querySelectorAll(".timer-pill-btn").forEach((btn) => {
    btn.classList.toggle("is-active", Number(btn.dataset.timer) === state.defaultTurnDuration);
  });
}

function handleToggleSound() {
  toggleSoundMute();
  updateAudioButtonsUI();
  updateSettingsModalUI();
}

async function handleCreateRoom() {
  if (state.isBusy) return;
  const name = getValidatedName();
  if (!name) return;

  setBusy(true, "create");
  try {
    const { code } = await createRoom({
      name,
      avatar: state.selectedAvatar,
      turnDuration: state.defaultTurnDuration
    });
    subscribeAndEnterWaitingRoom(code);
    showToast(`Room ${code} dibuat!`, "success");
  } catch (err) {
    console.error("[CreateRoom] Error:", err);
    showToast(err.message || "Gagal membuat room.", "error");
  } finally {
    setBusy(false);
  }
}

async function handleJoinRoom(event) {
  event.preventDefault();
  if (state.isBusy) return;

  const name = getValidatedName();
  if (!name) return;

  const rawCode = normalizeRoomCode(els.inputRoomCode.value);
  els.inputRoomCode.value = rawCode;
  if (!/^[A-Z]{4}$/.test(rawCode)) {
    showToast("Masukkan kode room 4 huruf (contoh: ABCD).", "error");
    els.inputRoomCode.focus();
    return;
  }

  setBusy(true, "join");
  try {
    const { code } = await joinRoom({
      code: rawCode,
      name,
      avatar: state.selectedAvatar
    });
    subscribeAndEnterWaitingRoom(code);
    showToast(`Masuk ke room ${code}!`, "success");
  } catch (err) {
    console.error("[JoinRoom] Error:", err);
    showToast(err.message || "Gagal bergabung ke room.", "error");
  } finally {
    setBusy(false);
  }
}

async function handleCopyRoomCode() {
  const code = state.roomCode || els.displayRoomCode.textContent;
  if (!code || code === "----") return;

  let copied = false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(code);
      copied = true;
    } catch {
      copied = false;
    }
  }

  if (!copied) {
    const temp = document.createElement("textarea");
    temp.value = code;
    temp.setAttribute("readonly", "");
    temp.style.position = "fixed";
    temp.style.opacity = "0";
    document.body.appendChild(temp);
    temp.select();
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    temp.remove();
  }

  if (copied) {
    els.btnCopyCode.classList.add("is-copied");
    els.copyBtnText.textContent = "Tersalin";
    window.setTimeout(() => {
      els.btnCopyCode.classList.remove("is-copied");
      els.copyBtnText.textContent = "Salin";
    }, 1600);
  } else {
    showToast("Salin manual: " + code, "error");
  }
}

async function handleLeaveRoom() {
  const code = state.roomCode;
  resetToLobby();
  if (code) {
    try {
      await leaveRoom(code);
    } catch (err) {
      console.warn("Gagal keluar room:", err);
    }
  }
}

async function handleStartGame() {
  if (!state.roomCode || !state.isHost || state.playerCount < MIN_PLAYERS) {
    return;
  }

  els.btnStartGame.disabled = true;
  els.btnStartGame.textContent = "Memulai...";
  try {
    await startGame(state.roomCode);
  } catch (err) {
    console.error("Start game error:", err);
    showToast(err.message || "Gagal memulai.", "error");
    els.btnStartGame.disabled = !(state.isHost && state.playerCount >= MIN_PLAYERS);
    els.btnStartGame.textContent = "Mulai Game";
  }
}

async function handleNextRound() {
  if (!state.roomCode || !state.isHost) return;
  els.btnNextRound.disabled = true;
  try {
    await startNextRound(state.roomCode);
  } catch (err) {
    console.error("[NextRound] Error:", err);
    showToast(err.message || "Gagal memulai ronde baru.", "error");
  } finally {
    els.btnNextRound.disabled = false;
  }
}

async function handleBackToWaiting() {
  if (!state.roomCode || !state.isHost) return;
  try {
    await returnToWaiting(state.roomCode);
  } catch (err) {
    showToast(err.message || "Gagal kembali ke ruang tunggu.", "error");
  }
}

function setupPortraitGuard() {
  const mq = window.matchMedia("(orientation: portrait) and (max-width: 900px)");
  const updateOverlay = () => {
    els.portraitWarning.classList.toggle("is-visible", mq.matches);
  };
  updateOverlay();
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", updateOverlay);
  } else if (typeof mq.addListener === "function") {
    mq.addListener(updateOverlay);
  }
  window.addEventListener("resize", updateOverlay);
}

function setupBoardResizeObserver() {
  const rerenderBoard = () => {
    if (
      state.currentView === "game" &&
      state.latestRoom?.game
    ) {
      renderGameView(state.latestRoom);
    }
  };

  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(rerenderBoard);
    ro.observe(els.boardViewport);
  }
  window.addEventListener("resize", rerenderBoard);
}

function hydrateInitialState() {
  const params = new URLSearchParams(window.location.search);
  const roomParam = params.get("room");
  if (roomParam) {
    els.inputRoomCode.value = normalizeRoomCode(roomParam)
      .replace(/[^A-Z]/g, "")
      .slice(0, 4);
    switchView("lobby");
  } else {
    switchView("landing");
  }

  if (!isDatabaseConfigured) {
    els.dbConfigBadge.classList.remove("hidden");
  }
}

function bindEvents() {
  // Unlock tropical BGM on first user gesture
  document.addEventListener(
    "pointerdown",
    () => {
      if (isBgmEnabled()) {
        startBgm();
      }
    },
    { once: true }
  );

  // Release hold-to-peek counter anywhere
  window.addEventListener("pointerup", hideCounterPopover);
  window.addEventListener("pointercancel", hideCounterPopover);

  // Landing
  els.btnLandingPlay.addEventListener("click", () => switchView("lobby"));
  els.btnLandingRules.addEventListener("click", () =>
    els.modalRules.classList.remove("hidden")
  );
  els.btnLandingRulesCard.addEventListener("click", () =>
    els.modalRules.classList.remove("hidden")
  );
  els.btnLandingSettings.addEventListener("click", () => {
    updateSettingsModalUI();
    els.modalSettings.classList.remove("hidden");
  });
  els.btnLandingSettingsCard.addEventListener("click", () => {
    updateSettingsModalUI();
    els.modalSettings.classList.remove("hidden");
  });

  // Lobby
  els.btnLobbyHome.addEventListener("click", () => switchView("landing"));
  els.btnLobbySettings.addEventListener("click", () => {
    updateSettingsModalUI();
    els.modalSettings.classList.remove("hidden");
  });
  els.inputRoomCode.addEventListener("input", () => {
    const cleaned = els.inputRoomCode.value
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, "")
      .slice(0, 4);
    if (els.inputRoomCode.value !== cleaned) {
      els.inputRoomCode.value = cleaned;
    }
  });
  els.btnCreateRoom.addEventListener("click", handleCreateRoom);
  els.formJoinRoom.addEventListener("submit", handleJoinRoom);

  // Waiting Room
  els.btnCopyCode.addEventListener("click", handleCopyRoomCode);
  els.btnLeaveRoom.addEventListener("click", handleLeaveRoom);
  els.btnStartGame.addEventListener("click", handleStartGame);
  els.waitingTimerGroup.querySelectorAll(".timer-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () =>
      handleSetTurnDuration(Number(btn.dataset.timer))
    );
  });

  // Audio toggles
  document.querySelectorAll(".js-sound-toggle").forEach((btn) => {
    btn.addEventListener("click", handleToggleSound);
  });
  els.btnGameBgm.addEventListener("click", () => {
    setBgmEnabled(!isBgmEnabled());
    updateAudioButtonsUI();
    updateSettingsModalUI();
  });
  els.btnGameSfx.addEventListener("click", () => {
    setSfxEnabled(!isSfxEnabled());
    updateAudioButtonsUI();
    updateSettingsModalUI();
  });

  // Game View
  els.btnGameSettings.addEventListener("click", () => {
    updateSettingsModalUI();
    els.modalSettings.classList.remove("hidden");
  });
  els.btnGameBack.addEventListener("click", () => {
    els.btnExitWaiting.classList.toggle("hidden", !state.isHost);
    els.modalExitGame.classList.remove("hidden");
  });
  els.btnExitCancel.addEventListener("click", () => {
    els.modalExitGame.classList.add("hidden");
  });
  els.btnExitWaiting.addEventListener("click", async () => {
    els.modalExitGame.classList.add("hidden");
    await handleBackToWaiting();
  });
  els.btnExitLobby.addEventListener("click", handleLeaveRoom);

  els.btnPassTurn.addEventListener("click", handlePassTurn);
  els.btnNextRound.addEventListener("click", handleNextRound);
  els.btnModalWaiting.addEventListener("click", handleBackToWaiting);
  els.btnModalLeave.addEventListener("click", handleLeaveRoom);

  // Settings Modal
  els.btnToggleBgm.addEventListener("click", () => {
    setBgmEnabled(!isBgmEnabled());
    updateSettingsModalUI();
    updateAudioButtonsUI();
  });
  els.btnToggleSfx.addEventListener("click", () => {
    setSfxEnabled(!isSfxEnabled());
    updateSettingsModalUI();
    updateAudioButtonsUI();
  });
  els.settingsTimerGroup.querySelectorAll(".timer-pill-btn").forEach((btn) => {
    btn.addEventListener("click", () =>
      handleSetTurnDuration(Number(btn.dataset.timer))
    );
  });
  els.btnCloseSettings.addEventListener("click", () =>
    els.modalSettings.classList.add("hidden")
  );

  // Rules Modal
  els.btnCloseRules.addEventListener("click", () =>
    els.modalRules.classList.add("hidden")
  );
}

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  hydrateInitialState();
  renderAvatarPicker();
  updateAudioButtonsUI();
  updateSettingsModalUI();
  bindEvents();
  setupPortraitGuard();
  setupBoardResizeObserver();
});
