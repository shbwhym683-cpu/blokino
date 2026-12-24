/* Blokino — game engine (pure logic, no DOM). Works in browser and node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BlokinoEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SIZE = 8;

  // Piece catalogue: each piece is a list of [row, col] cells, normalised so the
  // smallest row and col are 0. weight = relative chance of appearing.
  function norm(cells) {
    var mr = Infinity, mc = Infinity, i;
    for (i = 0; i < cells.length; i++) {
      if (cells[i][0] < mr) mr = cells[i][0];
      if (cells[i][1] < mc) mc = cells[i][1];
    }
    return cells.map(function (c) { return [c[0] - mr, c[1] - mc]; });
  }
  function P(id, cells, weight) { return { id: id, cells: norm(cells), weight: weight }; }

  var SHAPES = [
    // dots and short bars
    P('dot', [[0, 0]], 3),
    P('bar2h', [[0, 0], [0, 1]], 9),
    P('bar2v', [[0, 0], [1, 0]], 9),
    P('bar3h', [[0, 0], [0, 1], [0, 2]], 8),
    P('bar3v', [[0, 0], [1, 0], [2, 0]], 8),
    P('bar4h', [[0, 0], [0, 1], [0, 2], [0, 3]], 5),
    P('bar4v', [[0, 0], [1, 0], [2, 0], [3, 0]], 5),
    P('bar5h', [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], 2),
    P('bar5v', [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0]], 2),
    // squares
    P('sq2', [[0, 0], [0, 1], [1, 0], [1, 1]], 9),
    P('sq3', [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]], 2),
    // corners (L of three)
    P('cor1', [[0, 0], [1, 0], [1, 1]], 7),
    P('cor2', [[0, 1], [1, 0], [1, 1]], 7),
    P('cor3', [[0, 0], [0, 1], [1, 0]], 7),
    P('cor4', [[0, 0], [0, 1], [1, 1]], 7),
    // big L (five cells)
    P('L5a', [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]], 3),
    P('L5b', [[0, 0], [0, 1], [0, 2], [1, 0], [2, 0]], 3),
    P('L5c', [[0, 0], [0, 1], [0, 2], [1, 2], [2, 2]], 3),
    P('L5d', [[0, 2], [1, 2], [2, 0], [2, 1], [2, 2]], 3),
    // T shapes
    P('T4a', [[0, 0], [0, 1], [0, 2], [1, 1]], 5),
    P('T4b', [[0, 1], [1, 0], [1, 1], [2, 1]], 5),
    P('T4c', [[0, 0], [1, 0], [1, 1], [1, 2]], 5),
    P('T4d', [[0, 0], [1, 0], [1, 1], [2, 0]], 5),
    // Z and S
    P('Z4a', [[0, 0], [0, 1], [1, 1], [1, 2]], 4),
    P('Z4b', [[0, 1], [0, 2], [1, 0], [1, 1]], 4),
    P('Z4c', [[0, 1], [1, 0], [1, 1], [2, 0]], 4),
    P('Z4d', [[0, 0], [1, 0], [1, 1], [2, 1]], 4),
    // diagonals
    P('dia3', [[0, 0], [1, 1], [2, 2]], 3),
    P('dia3b', [[0, 2], [1, 1], [2, 0]], 3),
    P('dia2', [[0, 0], [1, 1]], 3),
    P('dia2b', [[0, 1], [1, 0]], 3),
    // small plus
    P('plus', [[0, 1], [1, 0], [1, 1], [1, 2], [2, 1]], 3)
  ];

  var TOTAL_WEIGHT = SHAPES.reduce(function (s, p) { return s + p.weight; }, 0);

  function emptyBoard() {
    var b = [], r, c, row;
    for (r = 0; r < SIZE; r++) { row = []; for (c = 0; c < SIZE; c++) row.push(0); b.push(row); }
    return b;
  }

  function cloneBoard(b) { return b.map(function (row) { return row.slice(); }); }

  function shapeById(id) {
    for (var i = 0; i < SHAPES.length; i++) if (SHAPES[i].id === id) return SHAPES[i];
    return null;
  }

  // Weighted random piece. rnd is a function returning [0,1).
  function randomPiece(rnd) {
    rnd = rnd || Math.random;
    var roll = rnd() * TOTAL_WEIGHT, i, p;
    for (i = 0; i < SHAPES.length; i++) {
      p = SHAPES[i];
      roll -= p.weight;
      if (roll <= 0) return { id: p.id, cells: p.cells.map(function (c) { return c.slice(); }) };
    }
    p = SHAPES[0];
    return { id: p.id, cells: p.cells.map(function (c) { return c.slice(); }) };
  }

  function pieceCells(piece, r, c) {
    return piece.cells.map(function (d) { return [d[0] + r, d[1] + c]; });
  }

  function fits(board, piece, r, c) {
    if (!piece) return false;
    for (var i = 0; i < piece.cells.length; i++) {
      var rr = r + piece.cells[i][0], cc = c + piece.cells[i][1];
      if (rr < 0 || rr >= SIZE || cc < 0 || cc >= SIZE) return false;
      if (board[rr][cc]) return false;
    }
    return true;
  }

  function anyPlacement(board, piece) {
    for (var r = 0; r < SIZE; r++) for (var c = 0; c < SIZE; c++) if (fits(board, piece, r, c)) return true;
    return false;
  }

  function anyMove(board, pieces) {
    for (var i = 0; i < pieces.length; i++) if (pieces[i] && anyPlacement(board, pieces[i])) return true;
    return false;
  }

  // Returns {board, cells, rows, cols, lines}
  function commit(board, piece, r, c) {
    var nb = cloneBoard(board), cells = pieceCells(piece, r, c), i;
    for (i = 0; i < cells.length; i++) nb[cells[i][0]][cells[i][1]] = 1;

    var rows = [], cols = [], rr, cc, full;
    for (rr = 0; rr < SIZE; rr++) {
      full = true;
      for (cc = 0; cc < SIZE; cc++) if (!nb[rr][cc]) { full = false; break; }
      if (full) rows.push(rr);
    }
    for (cc = 0; cc < SIZE; cc++) {
      full = true;
      for (rr = 0; rr < SIZE; rr++) if (!nb[rr][cc]) { full = false; break; }
      if (full) cols.push(cc);
    }
    var cleared = [];
    rows.forEach(function (row) {
      for (cc = 0; cc < SIZE; cc++) { if (nb[row][cc]) { cleared.push([row, cc]); nb[row][cc] = 0; } }
    });
    cols.forEach(function (col) {
      for (rr = 0; rr < SIZE; rr++) { if (nb[rr][col]) { cleared.push([rr, col]); nb[rr][col] = 0; } }
    });

    return { board: nb, cells: cells, rows: rows, cols: cols, lines: rows.length + cols.length, cleared: cleared };
  }

  // Score for one placement: one point per placed cell, then a line bonus that
  // grows with the number of lines cleared at once (the combo).
  function scoreFor(cellCount, lines) {
    var base = cellCount;
    var bonus = 0;
    if (lines > 0) bonus = 10 * lines * lines;
    return { base: base, bonus: bonus, total: base + bonus };
  }

  // A fresh set of three pieces. Guarantees the set is playable on the given
  // board at least once (re-rolls up to 40 times) so the player is never handed
  // three pieces that all fail on a board that still has room.
  function newTray(board, rnd) {
    rnd = rnd || Math.random;
    var attempt, tray, i;
    for (attempt = 0; attempt < 40; attempt++) {
      tray = [];
      for (i = 0; i < 3; i++) tray.push(randomPiece(rnd));
      if (!board || anyMove(board, tray)) return tray;
    }
    return tray;
  }

  return {
    SIZE: SIZE,
    SHAPES: SHAPES,
    emptyBoard: emptyBoard,
    cloneBoard: cloneBoard,
    shapeById: shapeById,
    randomPiece: randomPiece,
    newTray: newTray,
    fits: fits,
    anyPlacement: anyPlacement,
    anyMove: anyMove,
    commit: commit,
    scoreFor: scoreFor
  };
});
