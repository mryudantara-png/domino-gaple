const SHORT = 30;
const LONG = 60;
const GAP = 2;

/**
 * Compute a serpentine zig-zag layout for the domino chain so it automatically
 * turns at horizontal table edges and scales uniformly to fit the viewport.
 *
 * @param {Array<{leftVal: number, rightVal: number, isDouble: boolean, seq?: number}>} board
 * @param {number} containerW
 * @param {number} containerH
 */
export function computeSnakeLayout(board, containerW, containerH) {
  if (!Array.isArray(board) || board.length === 0) {
    return {
      tiles: [],
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      leftAnchor: null,
      rightAnchor: null
    };
  }

  const safeW = Math.max(280, containerW || 460);
  const safeH = Math.max(140, containerH || 200);
  const rowLimit = Math.max(360, Math.min(520, Math.round(safeW * 0.9)));

  const placed = [];
  let dir = 1; // 1 = left-to-right, -1 = right-to-left
  let cursorX = 0;
  let rowY = LONG / 2;
  let prevWasCorner = false;
  let prevRect = null;
  let lastDir = 1;

  for (let i = 0; i < board.length; i += 1) {
    const t = board[i];
    const wouldExceedRight = dir === 1 && cursorX + LONG > rowLimit;
    const wouldExceedLeft = dir === -1 && cursorX - LONG < 0;
    const isCorner = i > 0 && !prevWasCorner && (wouldExceedRight || wouldExceedLeft);

    let item;
    if (isCorner) {
      const x = dir === 1 ? prevRect.x + prevRect.width - SHORT : prevRect.x;
      const y = prevRect.y + prevRect.height + GAP;
      item = {
        index: i,
        tile: t,
        x,
        y,
        width: SHORT,
        height: LONG,
        orientation: "v",
        val1: t.leftVal,
        val2: t.rightVal,
        isCorner: true,
        rowDir: dir
      };

      lastDir = dir;
      dir = -dir;
      const nextRowTop = y + LONG + GAP;
      rowY = nextRowTop + SHORT / 2;
      cursorX = dir === -1 ? x + SHORT : x;
      prevWasCorner = true;
    } else {
      const standCrosswise = Boolean(t.isDouble) && !prevWasCorner;
      if (standCrosswise) {
        const x = dir === 1 ? cursorX : cursorX - SHORT;
        const y = rowY - LONG / 2;
        item = {
          index: i,
          tile: t,
          x,
          y,
          width: SHORT,
          height: LONG,
          orientation: "v",
          val1: t.leftVal,
          val2: t.rightVal,
          isCorner: false,
          rowDir: dir
        };
        cursorX += dir * (SHORT + GAP);
      } else {
        const x = dir === 1 ? cursorX : cursorX - LONG;
        const y = rowY - SHORT / 2;
        item = {
          index: i,
          tile: t,
          x,
          y,
          width: LONG,
          height: SHORT,
          orientation: "h",
          val1: dir === 1 ? t.leftVal : t.rightVal,
          val2: dir === 1 ? t.rightVal : t.leftVal,
          isCorner: false,
          rowDir: dir
        };
        cursorX += dir * (LONG + GAP);
      }
      lastDir = dir;
      prevWasCorner = false;
    }

    placed.push(item);
    prevRect = item;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of placed) {
    if (p.x < minX) minX = p.x;
    if (p.x + p.width > maxX) maxX = p.x + p.width;
    if (p.y < minY) minY = p.y;
    if (p.y + p.height > maxY) maxY = p.y + p.height;
  }

  const boxW = Math.max(1, maxX - minX);
  const boxH = Math.max(1, maxY - minY);
  const padX = 56;
  const padY = 30;
  const rawScale = Math.min(
    (safeW - padX) / boxW,
    (safeH - padY) / boxH
  );
  const scale = Math.min(1.05, Math.max(0.4, rawScale));

  const renderedW = boxW * scale;
  const renderedH = boxH * scale;
  const offsetX = (safeW - renderedW) / 2 - minX * scale;
  const offsetY = (safeH - renderedH) / 2 - minY * scale;

  const first = placed[0];
  const last = placed[placed.length - 1];

  const leftAnchor = {
    x: first.x * scale + offsetX - 18,
    y: (first.y + first.height / 2) * scale + offsetY
  };

  let rightAnchor;
  if (last.isCorner) {
    rightAnchor = {
      x: (last.x + last.width / 2) * scale + offsetX,
      y: (last.y + last.height) * scale + offsetY + 18
    };
  } else if (lastDir === 1) {
    rightAnchor = {
      x: (last.x + last.width) * scale + offsetX + 18,
      y: (last.y + last.height / 2) * scale + offsetY
    };
  } else {
    rightAnchor = {
      x: last.x * scale + offsetX - 18,
      y: (last.y + last.height / 2) * scale + offsetY
    };
  }

  return {
    tiles: placed,
    scale,
    offsetX,
    offsetY,
    leftAnchor,
    rightAnchor
  };
}
