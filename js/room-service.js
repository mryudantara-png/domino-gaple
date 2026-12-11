import {
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  onDisconnect,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.5/firebase-database.js";
import { db, isDatabaseConfigured } from "./firebase-config.js";
import {
  DEFAULT_TURN_DURATION,
  MAX_TURN_DURATION,
  MIN_TURN_DURATION,
  PASS_PENALTY,
  STARTING_SCORE,
  WIN_TIERS,
  classifyWinTier,
  dealHands,
  evaluateRoundEnd,
  findFirstPlayer,
  hasAnyPlayableTile,
  placeTileOnBoard
} from "./game-logic.js";

export const MAX_PLAYERS = 4;
export const MIN_PLAYERS = 2;

const CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const BOT_NAMES = ["Bot Koko", "Bot Sinta", "Bot Jaka", "Bot Raka"];

// Per-tab in-memory unique player ID (zero localStorage/sessionStorage usage)
const TAB_PLAYER_ID = (() => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `p_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `p_${time}_${rand}`;
})();

export function getPlayerId() {
  return TAB_PLAYER_ID;
}

export function normalizeRoomCode(code) {
  return String(code ?? "").trim().toUpperCase();
}

export function clampTurnDuration(seconds) {
  const num = Number(seconds);
  if (!Number.isFinite(num)) return DEFAULT_TURN_DURATION;
  return Math.min(MAX_TURN_DURATION, Math.max(MIN_TURN_DURATION, Math.round(num)));
}

function getRoomPath(roomCode) {
  return `rooms/${roomCode}`;
}

function getPlayerPath(roomCode, playerId) {
  return `rooms/${roomCode}/players/${playerId}`;
}

function assertDbReady() {
  if (!isDatabaseConfigured || !db) {
    throw new Error(
      "Database belum terhubung. Tempelkan link Firebase Realtime Database ke js/firebase-config.js terlebih dahulu."
    );
  }
}

function generateRoomCode() {
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    const index = Math.floor(Math.random() * CODE_ALPHABET.length);
    code += CODE_ALPHABET[index];
  }
  return code;
}

function registerPlayerDisconnect(roomCode, playerId) {
  const playerRef = ref(db, getPlayerPath(roomCode, playerId));
  return onDisconnect(playerRef).remove();
}

/**
 * Create a new room in Firebase Realtime Database at `rooms/${roomCode}`
 * and seat the host at seat 0.
 * @param {{name: string, avatar: string, turnDuration?: number}} profile
 * @returns {Promise<{code: string, playerId: string}>}
 */
export async function createRoom({ name, avatar, turnDuration = DEFAULT_TURN_DURATION }) {
  assertDbReady();
  const playerId = getPlayerId();
  const cleanName = name.trim();

  let selectedCode = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generateRoomCode();
    const roomPath = getRoomPath(candidate);
    const roomRef = ref(db, roomPath);

    try {
      const snap = await get(roomRef);
      if (!snap.exists()) {
        selectedCode = candidate;
        break;
      }
    } catch (err) {
      console.error(`[Firebase] Gagal memeriksa kode room di path "${roomPath}":`, err);
      throw new Error(
        `Gagal mengakses Firebase (${err.code || err.message || "unknown error"}).`
      );
    }
  }

  if (!selectedCode) {
    throw new Error("Gagal membuat kode room unik. Silakan coba lagi.");
  }

  const roomPath = getRoomPath(selectedCode);
  const roomRef = ref(db, roomPath);

  try {
    await set(roomRef, {
      code: selectedCode,
      hostId: playerId,
      status: "waiting",
      maxPlayers: MAX_PLAYERS,
      settings: {
        turnDuration: clampTurnDuration(turnDuration)
      },
      createdAt: serverTimestamp(),
      players: {
        [playerId]: {
          id: playerId,
          name: cleanName,
          avatar,
          isBot: false,
          seat: 0,
          joinedAt: Date.now()
        }
      }
    });
  } catch (err) {
    console.error(`[Firebase] Gagal menyimpan room baru di path "${roomPath}":`, err);
    throw new Error(
      `Gagal membuat room di Firebase (${err.code || err.message || "unknown error"}).`
    );
  }

  await registerPlayerDisconnect(selectedCode, playerId);
  return { code: selectedCode, playerId };
}

/**
 * Join an existing waiting room in Firebase Realtime Database at `rooms/${roomCode}`.
 * @param {{code: string, name: string, avatar: string}} params
 * @returns {Promise<{code: string, playerId: string}>}
 */
export async function joinRoom({ code, name, avatar }) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  if (!/^[A-Z]{4}$/.test(roomCode)) {
    throw new Error("Kode room harus terdiri dari 4 huruf kapital.");
  }

  const playerId = getPlayerId();
  const cleanName = name.trim();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  let snapshot;
  try {
    snapshot = await get(roomRef);
  } catch (err) {
    console.error(`[Firebase] Gagal membaca data room di path "${roomPath}":`, err);
    throw new Error(
      `Gagal membaca data dari Firebase (${err.code || err.message || "unknown error"}).`
    );
  }

  if (!snapshot.exists()) {
    console.warn(`[Firebase] Data room kosong di path "${roomPath}"`);
    throw new Error("Room tidak ditemukan.");
  }

  const roomData = snapshot.val();
  if (roomData.status !== "waiting") {
    throw new Error("Permainan di room ini sudah dimulai.");
  }

  const players = roomData.players ? { ...roomData.players } : {};
  const existingPlayer = players[playerId];

  if (!existingPlayer && Object.keys(players).length >= MAX_PLAYERS) {
    throw new Error("Room sudah penuh (maksimal 4 pemain).");
  }

  let assignedSeat = 0;
  if (existingPlayer && typeof existingPlayer.seat === "number") {
    assignedSeat = existingPlayer.seat;
  } else {
    const takenSeats = new Set(
      Object.values(players).map((p) => Number(p.seat))
    );
    for (let s = 0; s < MAX_PLAYERS; s += 1) {
      if (!takenSeats.has(s)) {
        assignedSeat = s;
        break;
      }
    }
  }

  const playerPath = getPlayerPath(roomCode, playerId);
  const playerRef = ref(db, playerPath);

  try {
    await set(playerRef, {
      id: playerId,
      name: cleanName,
      avatar,
      isBot: false,
      seat: assignedSeat,
      joinedAt: existingPlayer?.joinedAt || Date.now()
    });
  } catch (err) {
    console.error(`[Firebase] Gagal menulis data pemain di path "${playerPath}":`, err);
    throw new Error(
      `Gagal bergabung ke room (${err.code || err.message || "unknown error"}).`
    );
  }

  if (!roomData.hostId || !players[roomData.hostId]) {
    try {
      await update(roomRef, { hostId: playerId });
    } catch (err) {
      console.error(`[Firebase] Gagal memperbarui hostId di path "${roomPath}":`, err);
    }
  }

  try {
    const verifySnap = await get(roomRef);
    if (verifySnap.exists()) {
      const updatedPlayers = Object.values(verifySnap.val().players || {});
      if (updatedPlayers.length > MAX_PLAYERS) {
        updatedPlayers.sort((a, b) => {
          const diff = (a.joinedAt || 0) - (b.joinedAt || 0);
          return diff !== 0 ? diff : String(a.id).localeCompare(String(b.id));
        });
        const myRank = updatedPlayers.findIndex((p) => p.id === playerId);
        if (myRank >= MAX_PLAYERS) {
          await remove(playerRef);
          throw new Error("Room sudah penuh (maksimal 4 pemain).");
        }
      }
    }
  } catch (err) {
    if (err.message === "Room sudah penuh (maksimal 4 pemain).") {
      throw err;
    }
    console.error(`[Firebase] Gagal memverifikasi kapasitas room di path "${roomPath}":`, err);
  }

  await registerPlayerDisconnect(roomCode, playerId);
  return { code: roomCode, playerId };
}

/**
 * Update room turn duration setting (Host only, 15-30 seconds).
 * @param {string} code
 * @param {number} seconds
 */
export async function setRoomTurnDuration(code, seconds) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const myId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  const snap = await get(roomRef);
  if (!snap.exists()) return;
  const roomData = snap.val();
  if (roomData.hostId !== myId) {
    throw new Error("Hanya Host yang dapat mengatur waktu giliran.");
  }

  const duration = clampTurnDuration(seconds);
  await update(ref(db, `${roomPath}/settings`), { turnDuration: duration });
}

/**
 * Add an AI Bot player to an empty seat in the waiting room (Host only).
 * @param {string} code
 */
export async function addBotToRoom(code) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const myId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  let snap;
  try {
    snap = await get(roomRef);
  } catch (err) {
    console.error(`[Firebase] Gagal membaca room saat tambah bot "${roomPath}":`, err);
    throw new Error(`Gagal membaca Firebase (${err.code || err.message || "error"}).`);
  }

  if (!snap.exists()) {
    throw new Error("Room tidak ditemukan.");
  }

  const roomData = snap.val();
  if (roomData.hostId !== myId) {
    throw new Error("Hanya Host yang dapat menambahkan Bot.");
  }
  if (roomData.status !== "waiting") {
    throw new Error("Tidak bisa menambah Bot saat permainan berjalan.");
  }

  const players = roomData.players || {};
  if (Object.keys(players).length >= MAX_PLAYERS) {
    throw new Error("Meja sudah penuh (maksimal 4 pemain).");
  }

  const takenSeats = new Set(Object.values(players).map((p) => Number(p.seat)));
  let freeSeat = 0;
  for (let s = 0; s < MAX_PLAYERS; s += 1) {
    if (!takenSeats.has(s)) {
      freeSeat = s;
      break;
    }
  }

  const usedNames = new Set(Object.values(players).map((p) => p.name));
  const botName =
    BOT_NAMES.find((n) => !usedNames.has(n)) || `Bot ${freeSeat + 1}`;
  const botId = `bot_${Date.now().toString(36)}_${freeSeat}`;

  try {
    await set(ref(db, getPlayerPath(roomCode, botId)), {
      id: botId,
      name: botName,
      avatar: "bot",
      isBot: true,
      seat: freeSeat,
      joinedAt: Date.now()
    });
  } catch (err) {
    console.error(`[Firebase] Gagal menambahkan Bot di path "${roomPath}":`, err);
    throw new Error(`Gagal menambahkan Bot (${err.code || err.message || "error"}).`);
  }
}

/**
 * Remove a Bot player from the waiting room (Host only).
 * @param {string} code
 * @param {string} botId
 */
export async function removeBotFromRoom(code, botId) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const myId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  const snap = await get(roomRef);
  if (!snap.exists()) return;

  const roomData = snap.val();
  if (roomData.hostId !== myId) {
    throw new Error("Hanya Host yang dapat mengeluarkan Bot.");
  }

  const target = roomData.players?.[botId];
  if (!target || !target.isBot) return;

  try {
    await remove(ref(db, getPlayerPath(roomCode, botId)));
  } catch (err) {
    console.error(`[Firebase] Gagal menghapus Bot "${botId}":`, err);
    throw new Error(`Gagal mengeluarkan Bot (${err.code || err.message || "error"}).`);
  }
}

/**
 * Subscribe to real-time updates for a room at `rooms/${roomCode}`.
 * Automatically recovers host ownership to the earliest human player if host disconnected.
 */
export function subscribeToRoom(code, onRoomUpdate, onError) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);
  const myPlayerId = getPlayerId();

  return onValue(
    roomRef,
    (snapshot) => {
      if (!snapshot.exists()) {
        onRoomUpdate(null);
        return;
      }

      const room = snapshot.val();
      const playersMap = room.players || {};
      const playersList = Object.values(playersMap).sort((a, b) => {
        if (a.seat !== b.seat) return a.seat - b.seat;
        return (a.joinedAt || 0) - (b.joinedAt || 0);
      });

      const humanPlayers = playersList.filter((p) => !p.isBot);
      if (humanPlayers.length > 0 && !playersMap[room.hostId]) {
        const earliestHuman = [...humanPlayers].sort(
          (a, b) => (a.joinedAt || 0) - (b.joinedAt || 0)
        )[0];
        if (earliestHuman && earliestHuman.id === myPlayerId) {
          update(roomRef, { hostId: myPlayerId }).catch((err) => {
            console.error("[Firebase] Gagal memulihkan host:", err);
          });
        }
      }

      onRoomUpdate({
        ...room,
        playersList
      });
    },
    (error) => {
      console.error(`[Firebase] Gagal mendengarkan update room "${roomPath}":`, error);
      if (onError) onError(error);
    }
  );
}

/**
 * Leave a room cleanly, cancelling onDisconnect and reassigning host or deleting empty/bot-only rooms.
 * @param {string} code
 */
export async function leaveRoom(code) {
  const roomCode = normalizeRoomCode(code);
  if (!isDatabaseConfigured || !db || !roomCode) return;

  const playerId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const playerPath = getPlayerPath(roomCode, playerId);
  const roomRef = ref(db, roomPath);
  const playerRef = ref(db, playerPath);

  try {
    await onDisconnect(playerRef).cancel();
  } catch (err) {
    console.error("[Firebase] Gagal membatalkan onDisconnect:", err);
  }

  try {
    await remove(playerRef);
    const snap = await get(roomRef);
    if (!snap.exists()) return;

    const roomData = snap.val();
    const players = roomData.players || {};
    const remainingHumans = Object.values(players).filter((p) => !p.isBot);

    if (remainingHumans.length === 0) {
      await remove(roomRef);
      return;
    }

    if (roomData.hostId === playerId || !players[roomData.hostId]) {
      remainingHumans.sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
      await update(roomRef, { hostId: remainingHumans[0].id });
    }
  } catch (err) {
    console.error(`[Firebase] Gagal keluar dari room di path "${roomPath}":`, err);
  }
}

function buildNewRoundGame(roomData, roundNumber, existingScores = {}) {
  const playersMap = roomData.players || {};
  const turnOrder = Object.values(playersMap)
    .sort((a, b) => {
      if (a.seat !== b.seat) return a.seat - b.seat;
      return (a.joinedAt || 0) - (b.joinedAt || 0);
    })
    .map((p) => p.id);

  const { hands, handCounts } = dealHands(turnOrder);
  const starter = findFirstPlayer(turnOrder, hands);

  const scores = {};
  const roundScoreDeltas = {};
  turnOrder.forEach((pid) => {
    scores[pid] =
      typeof existingScores?.[pid] === "number"
        ? existingScores[pid]
        : STARTING_SCORE;
    roundScoreDeltas[pid] = 0;
  });

  const starterName = playersMap[starter.playerId]?.name || "Pemain";
  const tileLabel = `${starter.tile.a}-${starter.tile.b}`;
  const turnDuration = clampTurnDuration(roomData.settings?.turnDuration);

  return {
    round: roundNumber,
    status: "playing",
    turnOrder,
    currentTurn: starter.playerId,
    turnDuration,
    turnStartedAt: Date.now(),
    startingTile: starter.tile,
    leftEnd: null,
    rightEnd: null,
    board: [],
    hands,
    handCounts,
    scores,
    roundScoreDeltas,
    lastPlayPlayerId: null,
    passedPlayers: {},
    lastPassEvent: null,
    consecutivePasses: 0,
    lastAction: {
      type: "start",
      playerId: starter.playerId,
      playerName: starterName,
      text: starter.isDouble
        ? `${starterName} mulai duluan (Balak ${tileLabel})`
        : `${starterName} mulai duluan (${tileLabel})`,
      at: Date.now()
    },
    roundResult: null
  };
}

export async function startGame(code) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const playerId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  let snap;
  try {
    snap = await get(roomRef);
  } catch (err) {
    console.error(`[Firebase] Gagal membaca room saat memulai game "${roomPath}":`, err);
    throw new Error(
      `Gagal membaca data dari Firebase (${err.code || err.message || "unknown error"}).`
    );
  }

  if (!snap.exists()) {
    throw new Error("Room tidak ditemukan.");
  }

  const roomData = snap.val();
  if (roomData.hostId !== playerId) {
    throw new Error("Hanya Host yang dapat memulai permainan.");
  }
  if (roomData.status !== "waiting") {
    throw new Error("Permainan sudah dimulai.");
  }

  const count = Object.keys(roomData.players || {}).length;
  if (count < MIN_PLAYERS) {
    throw new Error(`Minimal ${MIN_PLAYERS} pemain untuk memulai permainan.`);
  }

  const game = buildNewRoundGame(roomData, 1, roomData.game?.scores);

  try {
    await update(roomRef, {
      status: "playing",
      startedAt: serverTimestamp(),
      game
    });
  } catch (err) {
    console.error(`[Firebase] Gagal mengubah status game di path "${roomPath}":`, err);
    throw new Error(
      `Gagal memulai permainan (${err.code || err.message || "unknown error"}).`
    );
  }
}

export async function startNextRound(code) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const playerId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  let snap;
  try {
    snap = await get(roomRef);
  } catch (err) {
    console.error(`[Firebase] Gagal membaca room saat memulai ronde baru "${roomPath}":`, err);
    throw new Error(
      `Gagal membaca data dari Firebase (${err.code || err.message || "unknown error"}).`
    );
  }

  if (!snap.exists()) {
    throw new Error("Room tidak ditemukan.");
  }

  const roomData = snap.val();
  if (roomData.hostId !== playerId) {
    throw new Error("Hanya Host yang dapat memulai ronde berikutnya.");
  }

  const nextRound = (roomData.game?.round || 1) + 1;
  const game = buildNewRoundGame(roomData, nextRound, roomData.game?.scores);

  try {
    await update(roomRef, {
      status: "playing",
      game
    });
  } catch (err) {
    console.error(`[Firebase] Gagal menyimpan ronde baru di path "${roomPath}":`, err);
    throw new Error(
      `Gagal memulai ronde berikutnya (${err.code || err.message || "unknown error"}).`
    );
  }
}

/**
 * Play a domino tile onto the chosen side ("left" or "right").
 * Supports both the local human player and Host-controlled Bot actors.
 */
export async function playTile(code, tileIndex, side, actorIdOverride = null) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const myId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  let snap;
  try {
    snap = await get(roomRef);
  } catch (err) {
    console.error(`[Firebase] Gagal membaca room saat jalan kartu "${roomPath}":`, err);
    throw new Error(
      `Gagal membaca data dari Firebase (${err.code || err.message || "unknown error"}).`
    );
  }

  if (!snap.exists()) {
    throw new Error("Room tidak ditemukan.");
  }

  const roomData = snap.val();
  const game = roomData.game;
  if (!game || game.status !== "playing") {
    throw new Error("Permainan belum berjalan atau ronde sudah berakhir.");
  }

  const actorId = actorIdOverride || myId;
  const isHostControllingBot =
    actorId !== myId &&
    roomData.hostId === myId &&
    roomData.players?.[actorId]?.isBot === true;

  if (actorId !== myId && !isHostControllingBot) {
    throw new Error("Aksi tidak diizinkan.");
  }
  if (game.currentTurn !== actorId) {
    throw new Error("Belum giliran pemain tersebut.");
  }

  const turnOrder = Array.isArray(game.turnOrder) ? game.turnOrder : [];
  const rawHands = game.hands || {};
  const normalizedHands = {};
  turnOrder.forEach((pid) => {
    normalizedHands[pid] = Array.isArray(rawHands[pid]) ? [...rawHands[pid]] : [];
  });

  const actorHand = normalizedHands[actorId] || [];
  if (tileIndex < 0 || tileIndex >= actorHand.length) {
    throw new Error("Kartu tidak valid.");
  }

  const tile = actorHand.splice(tileIndex, 1)[0];
  const currentBoard = Array.isArray(game.board) ? game.board : [];
  const prevLeftEnd = typeof game.leftEnd === "number" ? game.leftEnd : null;
  const prevRightEnd = typeof game.rightEnd === "number" ? game.rightEnd : null;

  const {
    board: nextBoard,
    leftEnd,
    rightEnd
  } = placeTileOnBoard(
    currentBoard,
    prevLeftEnd,
    prevRightEnd,
    tile,
    side,
    actorId
  );

  normalizedHands[actorId] = actorHand;
  const handCounts = { ...(game.handCounts || {}) };
  turnOrder.forEach((pid) => {
    handCounts[pid] = (normalizedHands[pid] || []).length;
  });

  const scores = { ...(game.scores || {}) };
  const roundScoreDeltas = { ...(game.roundScoreDeltas || {}) };
  turnOrder.forEach((pid) => {
    if (typeof scores[pid] !== "number") scores[pid] = STARTING_SCORE;
    if (typeof roundScoreDeltas[pid] !== "number") roundScoreDeltas[pid] = 0;
  });

  const playerName = roomData.players?.[actorId]?.name || "Pemain";

  let nextStatus = "playing";
  let nextTurn = game.currentTurn;
  let roundResult = null;
  let actionText = `${playerName} menurunkan ${tile.a}-${tile.b}`;

  if (actorHand.length === 0) {
    nextStatus = "round_over";
    const winTier = classifyWinTier(tile, prevLeftEnd, prevRightEnd, "domino");
    roundResult = evaluateRoundEnd(
      "domino",
      actorId,
      turnOrder,
      normalizedHands,
      roomData.players,
      winTier
    );
    turnOrder.forEach((pid) => {
      const delta = roundResult.endScoreDeltas?.[pid] || 0;
      scores[pid] = (scores[pid] || 0) + delta;
      roundScoreDeltas[pid] = (roundScoreDeltas[pid] || 0) + delta;
    });
    roundResult.roundDeltas = roundScoreDeltas;
    actionText = `${playerName} ${winTier.label}! (+${roundResult.pointsAwarded.toLocaleString("id-ID")} Poin)`;
  } else {
    const idx = turnOrder.indexOf(actorId);
    nextTurn = turnOrder[(idx + 1) % turnOrder.length];
  }

  const nextGame = {
    ...game,
    status: nextStatus,
    currentTurn: nextTurn,
    turnStartedAt: Date.now(),
    board: nextBoard,
    leftEnd,
    rightEnd,
    hands: normalizedHands,
    handCounts,
    scores,
    roundScoreDeltas,
    lastPlayPlayerId: actorId,
    passedPlayers: {},
    lastPassEvent: null,
    consecutivePasses: 0,
    lastAction: {
      type: actorHand.length === 0 ? "win" : "play",
      playerId: actorId,
      playerName,
      text: actionText,
      at: Date.now()
    },
    roundResult
  };

  try {
    await set(ref(db, `${roomPath}/game`), nextGame);
  } catch (err) {
    console.error(`[Firebase] Gagal menyimpan langkah kartu di path "${roomPath}/game":`, err);
    throw new Error(
      `Gagal mengirim langkah ke Firebase (${err.code || err.message || "unknown error"}).`
    );
  }
}

/**
 * Pass turn when the active player has no matching tile.
 * Supports both local human player and Host-controlled Bot actors.
 */
export async function passTurn(code, actorIdOverride = null) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const myId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  let snap;
  try {
    snap = await get(roomRef);
  } catch (err) {
    console.error(`[Firebase] Gagal membaca room saat pass "${roomPath}":`, err);
    throw new Error(
      `Gagal membaca data dari Firebase (${err.code || err.message || "unknown error"}).`
    );
  }

  if (!snap.exists()) {
    throw new Error("Room tidak ditemukan.");
  }

  const roomData = snap.val();
  const game = roomData.game;
  if (!game || game.status !== "playing") {
    throw new Error("Permainan belum berjalan atau ronde sudah berakhir.");
  }

  const actorId = actorIdOverride || myId;
  const isHostControllingBot =
    actorId !== myId &&
    roomData.hostId === myId &&
    roomData.players?.[actorId]?.isBot === true;

  if (actorId !== myId && !isHostControllingBot) {
    throw new Error("Aksi tidak diizinkan.");
  }
  if (game.currentTurn !== actorId) {
    throw new Error("Belum giliran pemain tersebut.");
  }

  const turnOrder = Array.isArray(game.turnOrder) ? game.turnOrder : [];
  const rawHands = game.hands || {};
  const normalizedHands = {};
  turnOrder.forEach((pid) => {
    normalizedHands[pid] = Array.isArray(rawHands[pid]) ? [...rawHands[pid]] : [];
  });

  const actorHand = normalizedHands[actorId] || [];
  const currentBoard = Array.isArray(game.board) ? game.board : [];
  const leftEnd = typeof game.leftEnd === "number" ? game.leftEnd : null;
  const rightEnd = typeof game.rightEnd === "number" ? game.rightEnd : null;

  if (hasAnyPlayableTile(actorHand, currentBoard, leftEnd, rightEnd)) {
    throw new Error("Masih ada kartu yang bisa dimainkan.");
  }

  const consecutivePasses = (game.consecutivePasses || 0) + 1;
  const scores = { ...(game.scores || {}) };
  const roundScoreDeltas = { ...(game.roundScoreDeltas || {}) };
  turnOrder.forEach((pid) => {
    if (typeof scores[pid] !== "number") scores[pid] = STARTING_SCORE;
    if (typeof roundScoreDeltas[pid] !== "number") roundScoreDeltas[pid] = 0;
  });

  const idx = turnOrder.indexOf(actorId);
  const fallbackPrevId =
    turnOrder.length > 0
      ? turnOrder[(idx - 1 + turnOrder.length) % turnOrder.length]
      : null;
  const beneficiaryId =
    game.lastPlayPlayerId && game.lastPlayPlayerId !== actorId
      ? game.lastPlayPlayerId
      : fallbackPrevId && fallbackPrevId !== actorId
        ? fallbackPrevId
        : null;

  scores[actorId] = (scores[actorId] || 0) - PASS_PENALTY;
  roundScoreDeltas[actorId] = (roundScoreDeltas[actorId] || 0) - PASS_PENALTY;

  if (beneficiaryId) {
    scores[beneficiaryId] = (scores[beneficiaryId] || 0) + PASS_PENALTY;
    roundScoreDeltas[beneficiaryId] =
      (roundScoreDeltas[beneficiaryId] || 0) + PASS_PENALTY;
  }

  const passedPlayers = { ...(game.passedPlayers || {}), [actorId]: true };
  const lastPassEvent = {
    passerId: actorId,
    beneficiaryId,
    amount: PASS_PENALTY,
    at: Date.now()
  };

  const playerName = roomData.players?.[actorId]?.name || "Pemain";
  const beneficiaryName = beneficiaryId
    ? roomData.players?.[beneficiaryId]?.name || "Pemain"
    : "";

  let nextStatus = "playing";
  let nextTurn = game.currentTurn;
  let roundResult = null;
  let actionText = beneficiaryId
    ? `${playerName} Lewat (-${PASS_PENALTY}) -> ${beneficiaryName} (+${PASS_PENALTY})`
    : `${playerName} Lewat (-${PASS_PENALTY})`;

  if (consecutivePasses >= turnOrder.length) {
    nextStatus = "round_over";
    roundResult = evaluateRoundEnd(
      "blocked",
      null,
      turnOrder,
      normalizedHands,
      roomData.players,
      WIN_TIERS.single
    );
    turnOrder.forEach((pid) => {
      const delta = roundResult.endScoreDeltas?.[pid] || 0;
      scores[pid] = (scores[pid] || 0) + delta;
      roundScoreDeltas[pid] = (roundScoreDeltas[pid] || 0) + delta;
    });
    roundResult.roundDeltas = roundScoreDeltas;
    actionText = `Gaple Mati! ${roundResult.winnerName} menang (+${roundResult.pointsAwarded.toLocaleString("id-ID")} Poin)`;
  } else {
    nextTurn = turnOrder[(idx + 1) % turnOrder.length];
  }

  const nextGame = {
    ...game,
    status: nextStatus,
    currentTurn: nextTurn,
    turnStartedAt: Date.now(),
    scores,
    roundScoreDeltas,
    passedPlayers,
    lastPassEvent,
    consecutivePasses,
    lastAction: {
      type: nextStatus === "round_over" ? "win" : "pass",
      playerId: actorId,
      playerName,
      text: actionText,
      at: Date.now()
    },
    roundResult
  };

  try {
    await set(ref(db, `${roomPath}/game`), nextGame);
  } catch (err) {
    console.error(`[Firebase] Gagal menyimpan pass di path "${roomPath}/game":`, err);
    throw new Error(
      `Gagal mengirim aksi lewat (${err.code || err.message || "unknown error"}).`
    );
  }
}

export async function returnToWaiting(code) {
  assertDbReady();
  const roomCode = normalizeRoomCode(code);
  const playerId = getPlayerId();
  const roomPath = getRoomPath(roomCode);
  const roomRef = ref(db, roomPath);

  let snap;
  try {
    snap = await get(roomRef);
  } catch (err) {
    console.error(`[Firebase] Gagal membaca room di path "${roomPath}":`, err);
    throw new Error(
      `Gagal membaca data dari Firebase (${err.code || err.message || "unknown error"}).`
    );
  }

  if (!snap.exists()) return;

  const data = snap.val();
  if (data.hostId !== playerId) {
    throw new Error("Hanya Host yang dapat kembali ke ruang tunggu.");
  }

  try {
    await update(roomRef, {
      status: "waiting",
      game: null
    });
  } catch (err) {
    console.error(`[Firebase] Gagal kembali ke ruang tunggu di path "${roomPath}":`, err);
    throw new Error(
      `Gagal kembali ke ruang tunggu (${err.code || err.message || "unknown error"}).`
    );
  }
}
