export const STARTING_SCORE = 10000;
export const BASE_BET = 1000;
export const PASS_PENALTY = 500;
export const DEFAULT_TURN_DURATION = 20;
export const MIN_TURN_DURATION = 15;
export const MAX_TURN_DURATION = 30;

export const WIN_TIERS = {
  single: { key: "single", label: "Single", multiplier: 1 },
  double: { key: "double", label: "Double", multiplier: 2 },
  triple: { key: "triple", label: "Triple", multiplier: 3 },
  quartet: { key: "quartet", label: "Quartet", multiplier: 4 },
  quintet: { key: "quintet", label: "Quintet", multiplier: 5 }
};

/**
 * Generate the standard 28-tile double-six domino deck (0-0 through 6-6).
 * @returns {Array<{a: number, b: number}>}
 */
export function createFullDeck() {
  const deck = [];
  for (let a = 0; a <= 6; a += 1) {
    for (let b = a; b <= 6; b += 1) {
      deck.push({ a, b });
    }
  }
  return deck;
}

/**
 * Return a Fisher-Yates shuffled copy of a deck.
 * @template T
 * @param {T[]} deck
 * @returns {T[]}
 */
export function shuffleDeck(deck) {
  const copy = [...deck];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Shuffle 28 tiles and deal 7 tiles to each player in turnOrder.
 * @param {string[]} turnOrder
 * @returns {{hands: Record<string, Array<{a: number, b: number}>>, handCounts: Record<string, number>}}
 */
export function dealHands(turnOrder) {
  const shuffled = shuffleDeck(createFullDeck());
  const hands = {};
  const handCounts = {};

  turnOrder.forEach((playerId, idx) => {
    const hand = shuffled.slice(idx * 7, (idx + 1) * 7);
    hands[playerId] = hand;
    handCounts[playerId] = hand.length;
  });

  return { hands, handCounts };
}

/**
 * Find the starting player: highest double (6-6 down to 0-0),
 * falling back to the highest pip-sum tile if no doubles were dealt.
 * @param {string[]} turnOrder
 * @param {Record<string, Array<{a: number, b: number}>>} hands
 * @returns {{playerId: string, tile: {a: number, b: number}, isDouble: boolean}}
 */
export function findFirstPlayer(turnOrder, hands) {
  for (let val = 6; val >= 0; val -= 1) {
    for (const playerId of turnOrder) {
      const hand = hands[playerId] || [];
      const match = hand.find((t) => t.a === val && t.b === val);
      if (match) {
        return { playerId, tile: { ...match }, isDouble: true };
      }
    }
  }

  let bestPlayer = turnOrder[0];
  let bestTile = (hands[bestPlayer] || [])[0] || { a: 0, b: 0 };
  let bestSum = -1;

  for (const playerId of turnOrder) {
    const hand = hands[playerId] || [];
    for (const t of hand) {
      const sum = t.a + t.b;
      if (
        sum > bestSum ||
        (sum === bestSum && Math.max(t.a, t.b) > Math.max(bestTile.a, bestTile.b))
      ) {
        bestSum = sum;
        bestPlayer = playerId;
        bestTile = { ...t };
      }
    }
  }

  return {
    playerId: bestPlayer,
    tile: bestTile,
    isDouble: bestTile.a === bestTile.b
  };
}

/**
 * Check which ends of the board a given tile can attach to.
 * @param {{a: number, b: number}} tile
 * @param {Array} board
 * @param {number | null} leftEnd
 * @param {number | null} rightEnd
 * @returns {{canLeft: boolean, canRight: boolean, playable: boolean, needsChoice: boolean}}
 */
export function getTileMatchSides(tile, board, leftEnd, rightEnd) {
  if (!board || board.length === 0) {
    return {
      canLeft: true,
      canRight: true,
      playable: true,
      needsChoice: false
    };
  }

  const canLeft = tile.a === leftEnd || tile.b === leftEnd;
  const canRight = tile.a === rightEnd || tile.b === rightEnd;
  return {
    canLeft,
    canRight,
    playable: canLeft || canRight,
    needsChoice: canLeft && canRight
  };
}

/**
 * Return true if the hand contains at least one playable tile.
 * @param {Array<{a: number, b: number}>} hand
 * @param {Array} board
 * @param {number | null} leftEnd
 * @param {number | null} rightEnd
 * @returns {boolean}
 */
export function hasAnyPlayableTile(hand, board, leftEnd, rightEnd) {
  if (!Array.isArray(hand) || hand.length === 0) return false;
  return hand.some(
    (tile) => getTileMatchSides(tile, board, leftEnd, rightEnd).playable
  );
}

/**
 * Place a tile onto the board chain on the requested side ("left" or "right").
 * Maintains chain invariant: board[i].rightVal === board[i + 1].leftVal.
 * @param {Array} board
 * @param {number | null} leftEnd
 * @param {number | null} rightEnd
 * @param {{a: number, b: number}} tile
 * @param {"left" | "right"} side
 * @param {string} playerId
 */
export function placeTileOnBoard(board, leftEnd, rightEnd, tile, side, playerId) {
  const currentBoard = Array.isArray(board) ? board : [];
  const nextSeq = currentBoard.length + 1;

  if (currentBoard.length === 0) {
    const placedTile = {
      leftVal: tile.a,
      rightVal: tile.b,
      isDouble: tile.a === tile.b,
      playedBy: playerId,
      seq: nextSeq
    };
    return {
      board: [placedTile],
      leftEnd: placedTile.leftVal,
      rightEnd: placedTile.rightVal,
      placedTile
    };
  }

  const activeLeft =
    typeof leftEnd === "number" ? leftEnd : currentBoard[0].leftVal;
  const activeRight =
    typeof rightEnd === "number"
      ? rightEnd
      : currentBoard[currentBoard.length - 1].rightVal;

  if (side === "left") {
    let leftVal;
    let rightVal;
    if (tile.b === activeLeft) {
      leftVal = tile.a;
      rightVal = tile.b;
    } else if (tile.a === activeLeft) {
      leftVal = tile.b;
      rightVal = tile.a;
    } else {
      throw new Error("Kartu tidak cocok dengan ujung kiri meja.");
    }

    const placedTile = {
      leftVal,
      rightVal,
      isDouble: tile.a === tile.b,
      playedBy: playerId,
      seq: nextSeq
    };
    return {
      board: [placedTile, ...currentBoard],
      leftEnd: placedTile.leftVal,
      rightEnd: activeRight,
      placedTile
    };
  }

  if (side === "right") {
    let leftVal;
    let rightVal;
    if (tile.a === activeRight) {
      leftVal = tile.a;
      rightVal = tile.b;
    } else if (tile.b === activeRight) {
      leftVal = tile.b;
      rightVal = tile.a;
    } else {
      throw new Error("Kartu tidak cocok dengan ujung kanan meja.");
    }

    const placedTile = {
      leftVal,
      rightVal,
      isDouble: tile.a === tile.b,
      playedBy: playerId,
      seq: nextSeq
    };
    return {
      board: [...currentBoard, placedTile],
      leftEnd: activeLeft,
      rightEnd: placedTile.rightVal,
      placedTile
    };
  }

  throw new Error("Pilihan sisi meja tidak valid.");
}

/**
 * Classify Higgs Domino QQ win tier (Single 1x through Quintet 5x) based on closing tile & board ends.
 * @param {{a: number, b: number} | null} closingTile
 * @param {number | null} prevLeftEnd
 * @param {number | null} prevRightEnd
 * @param {"domino" | "blocked"} reason
 * @returns {{key: string, label: string, multiplier: number}}
 */
export function classifyWinTier(closingTile, prevLeftEnd, prevRightEnd, reason) {
  if (
    reason === "blocked" ||
    !closingTile ||
    prevLeftEnd === null ||
    prevRightEnd === null
  ) {
    return WIN_TIERS.single;
  }

  const isDouble = closingTile.a === closingTile.b;
  const isZeroDouble = closingTile.a === 0 && closingTile.b === 0;
  const matchesLeft =
    closingTile.a === prevLeftEnd || closingTile.b === prevLeftEnd;
  const matchesRight =
    closingTile.a === prevRightEnd || closingTile.b === prevRightEnd;
  const matchedBoth = matchesLeft && matchesRight;
  const bothEndsZero = prevLeftEnd === 0 && prevRightEnd === 0;

  if (isZeroDouble && bothEndsZero) {
    return WIN_TIERS.quintet;
  }
  if (isZeroDouble || (isDouble && matchedBoth && prevLeftEnd === prevRightEnd)) {
    return WIN_TIERS.quartet;
  }
  if (!isDouble && matchedBoth && prevLeftEnd !== prevRightEnd) {
    return WIN_TIERS.triple;
  }
  if (isDouble) {
    return WIN_TIERS.double;
  }
  return WIN_TIERS.single;
}

/**
 * Compute how many unplayed tiles still contain each pip value (0..6) outside the board.
 * @param {Array<{leftVal: number, rightVal: number}>} board
 * @returns {Record<number, number>}
 */
export function computeRemainingPipCards(board) {
  const counts = { 0: 7, 1: 7, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7 };
  if (!Array.isArray(board)) return counts;

  for (const tile of board) {
    if (typeof tile.leftVal === "number" && counts[tile.leftVal] !== undefined) {
      counts[tile.leftVal] = Math.max(0, counts[tile.leftVal] - 1);
    }
    if (
      typeof tile.rightVal === "number" &&
      tile.rightVal !== tile.leftVal &&
      counts[tile.rightVal] !== undefined
    ) {
      counts[tile.rightVal] = Math.max(0, counts[tile.rightVal] - 1);
    }
  }

  return counts;
}

/**
 * Return the 7 domino tile descriptors containing `pipValue` (0..6) and whether each is already on the board.
 * @param {number} pipValue
 * @param {Array<{leftVal: number, rightVal: number}>} board
 * @returns {Array<{a: number, b: number, topVal: number, bottomVal: number, played: boolean}>}
 */
export function getPipTileBreakdown(pipValue, board) {
  const playedSet = new Set();
  if (Array.isArray(board)) {
    for (const t of board) {
      const low = Math.min(t.leftVal, t.rightVal);
      const high = Math.max(t.leftVal, t.rightVal);
      playedSet.add(`${low}-${high}`);
    }
  }

  const list = [];
  for (let other = 0; other <= 6; other += 1) {
    const a = Math.min(pipValue, other);
    const b = Math.max(pipValue, other);
    list.push({
      a,
      b,
      topVal: pipValue,
      bottomVal: other,
      played: playedSet.has(`${a}-${b}`)
    });
  }
  return list;
}

/**
 * Sum all pips remaining in a hand.
 * @param {Array<{a: number, b: number}>} hand
 * @returns {number}
 */
export function sumHandPips(hand) {
  if (!Array.isArray(hand)) return 0;
  return hand.reduce((total, t) => total + t.a + t.b, 0);
}

/**
 * Evaluate round winner, remaining cards, and Bet x Multiplier score deltas.
 * @param {"domino" | "blocked"} reason
 * @param {string | null} winnerIdOverride
 * @param {string[]} turnOrder
 * @param {Record<string, Array<{a: number, b: number}>>} hands
 * @param {Record<string, {name?: string}>} playersMap
 * @param {{key: string, label: string, multiplier: number} | null} [winTierOverride]
 */
export function evaluateRoundEnd(
  reason,
  winnerIdOverride,
  turnOrder,
  hands,
  playersMap,
  winTierOverride = null
) {
  const pipTotals = {};
  const remainingHands = {};
  turnOrder.forEach((pid) => {
    const hand = Array.isArray(hands[pid]) ? hands[pid] : [];
    remainingHands[pid] = hand.map((t) => ({ a: t.a, b: t.b }));
    pipTotals[pid] = sumHandPips(hand);
  });

  let winnerId = winnerIdOverride;
  if (reason === "blocked" || !winnerId) {
    winnerId = turnOrder[0];
    let bestPips = Infinity;
    let bestCardCount = Infinity;

    for (const pid of turnOrder) {
      const pips = pipTotals[pid];
      const cardCount = remainingHands[pid].length;
      if (
        pips < bestPips ||
        (pips === bestPips && cardCount < bestCardCount)
      ) {
        bestPips = pips;
        bestCardCount = cardCount;
        winnerId = pid;
      }
    }
  }

  const winTier = winTierOverride || WIN_TIERS.single;
  const betPerOpponent = BASE_BET * winTier.multiplier;
  const endScoreDeltas = {};
  let pointsAwarded = 0;

  for (const pid of turnOrder) {
    if (pid !== winnerId) {
      endScoreDeltas[pid] = -betPerOpponent;
      pointsAwarded += betPerOpponent;
    }
  }
  endScoreDeltas[winnerId] = pointsAwarded;

  const winnerName = playersMap?.[winnerId]?.name || "Pemain";

  return {
    reason,
    winnerId,
    winnerName,
    winTier,
    pointsAwarded,
    pipTotals,
    remainingHands,
    endScoreDeltas
  };
}

/**
 * Pick the best legal move for a Bot or auto-discard timeout.
 * @param {Array<{a: number, b: number}>} hand
 * @param {Array} board
 * @param {number | null} leftEnd
 * @param {number | null} rightEnd
 * @returns {{action: "pass"} | {action: "play", tileIndex: number, side: "left" | "right"}}
 */
export function chooseBotMove(hand, board, leftEnd, rightEnd) {
  if (!Array.isArray(hand) || hand.length === 0) {
    return { action: "pass" };
  }

  const candidates = [];
  hand.forEach((tile, idx) => {
    const match = getTileMatchSides(tile, board, leftEnd, rightEnd);
    if (!match.playable) return;

    const sides =
      !board || board.length === 0
        ? ["right"]
        : [
            ...(match.canLeft ? ["left"] : []),
            ...(match.canRight ? ["right"] : [])
          ];

    sides.forEach((side) => {
      const isDouble = tile.a === tile.b ? 12 : 0;
      const pipWeight = tile.a + tile.b;
      const remainingPips = new Set();
      hand.forEach((other, oIdx) => {
        if (oIdx !== idx) {
          remainingPips.add(other.a);
          remainingPips.add(other.b);
        }
      });
      const score = isDouble + pipWeight + remainingPips.size * 2;
      candidates.push({ tileIndex: idx, side, score });
    });
  });

  if (candidates.length === 0) {
    return { action: "pass" };
  }

  candidates.sort((a, b) => b.score - a.score);
  return {
    action: "play",
    tileIndex: candidates[0].tileIndex,
    side: candidates[0].side
  };
}
