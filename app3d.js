/* Blokino — screens, input, scoring and sound. The board is drawn in 3D by
   scene3d.js; the rules come from engine.js (unchanged). */
import { createBoard3D } from './scene3d.js';
import { applyTheme, currentTheme } from './theme.js';

applyTheme(currentTheme());

const E = window.BlokinoEngine;
const A = window.BlokinoAudio;
const N = E.SIZE;
const BEST_KEY = 'blokino.best.v1';
const SFX_KEY = 'blokino.sfx.v1';
const MUSIC_KEY = 'blokino.music.v1';

const $ = (id) => document.getElementById(id);

const state = {
  board: E.emptyBoard(),
  tray: [null, null, null],
  score: 0,
  best: 0,
  busy: false,
  over: false
};

let view = null;
let canvas = null;
let toastTimer = null;

function load(key, def) {
  try { const v = localStorage.getItem(key); return v === null ? def : v; } catch (e) { return def; }
}
function store(key, v) { try { localStorage.setItem(key, v); } catch (e) {} }

function hueFor(id) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
  return h % 6;
}

function withSize(p) {
  let w = 0, h = 0;
  for (const cell of p.cells) {
    if (cell[1] + 1 > w) w = cell[1] + 1;
    if (cell[0] + 1 > h) h = cell[0] + 1;
  }
  p.w = w; p.h = h; p.hue = hueFor(p.id);
  return p;
}

function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1900);
}

function show(id) {
  document.querySelectorAll('.screen').forEach((s) => {
    s.classList.toggle('active', s.id === id);
    s.setAttribute('aria-hidden', s.id === id ? 'false' : 'true');
  });
  if (id === 'game' && view) {
    requestAnimationFrame(() => view.resize());
  }
}

function updateScore(add) {
  state.score += add || 0;
  $('score').textContent = state.score;
  $('hudBest').textContent = 'أفضل ' + Math.max(state.best, state.score);
}

/* ---------------- game ---------------- */
function newGame() {
  state.board = E.emptyBoard();
  state.tray = E.newTray(state.board).map(withSize);
  state.score = 0;
  state.busy = false;
  state.over = false;
  $('over').classList.remove('show');
  updateScore(0);
  view.setBoard(state.board);
  view.setTray(state.tray);
  view.start();
}

function place(idx, row, col) {
  const piece = state.tray[idx];
  if (!piece) return;
  state.busy = true;
  const res = E.commit(state.board, piece, row, col);

  // keep each cell's colour on the board
  for (const cell of res.cells) res.board[cell[0]][cell[1]] = piece.hue + 1;
  state.board = res.board;
  state.tray[idx] = null;

  const sc = E.scoreFor(piece.cells.length, res.lines);
  const animated = new Set(res.cells.map((c) => c[0] * N + c[1]));
  view.setBoard(state.board, animated);
  view.setTray(state.tray);
  updateScore(sc.base);
  A.place();
  $('score').classList.add('pop');
  setTimeout(() => $('score').classList.remove('pop'), 140);

  if (res.lines > 0) {
    setTimeout(() => {
      view.burst(res.cleared, piece.hue);
      A.clear(res.lines);
      if (res.lines > 1) showCombo(res.lines);
      updateScore(sc.bonus);
      setTimeout(() => {
        view.setBoard(state.board);
        afterMove();
      }, 320);
    }, 130);
  } else {
    setTimeout(afterMove, 150);
  }
}

function showCombo(lines) {
  const el = document.createElement('div');
  el.className = 'combo show';
  el.textContent = 'كومبو ×' + lines;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1050);
}

function afterMove() {
  if (state.tray.every((t) => !t)) {
    state.tray = E.newTray(state.board).map(withSize);
    view.setTray(state.tray);
  }
  state.busy = false;
  if (!E.anyMove(state.board, state.tray.filter(Boolean))) gameOver();
}

function gameOver() {
  state.over = true;
  A.gameover();
  if (state.score > state.best) { state.best = state.score; store(BEST_KEY, state.best); }
  $('finalScore').textContent = state.score;
  $('record').textContent = state.score >= state.best && state.score > 0 ? '★ رقم قياسي جديد' : 'أفضل نتيجة ' + state.best;
  setTimeout(() => $('over').classList.add('show'), 280);
}

/* ---------------- input ---------------- */
function bindPointer() {
  let dragging = null;

  canvas.addEventListener('pointerdown', (ev) => {
    if (state.busy || state.over) return;
    A.unlock();
    const idx = view.pickSlot(ev.clientX, ev.clientY);
    if (idx === null) return;
    ev.preventDefault();
    dragging = { idx, id: ev.pointerId };
    view.beginDrag(idx, ev.clientX, ev.clientY);
    A.pick();
    canvas.setPointerCapture(ev.pointerId);
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!dragging || ev.pointerId !== dragging.id) return;
    ev.preventDefault();
    view.moveDrag(ev.clientX, ev.clientY);
  });

  const finish = (ev) => {
    if (!dragging || ev.pointerId !== dragging.id) return;
    const d = dragging;
    dragging = null;
    const res = view.endDrag();
    if (!res || !res.valid || res.row === null || res.col === null) {
      if (res) A.invalid();
      view.setTray(state.tray);
      return;
    }
    place(d.idx, res.row, res.col);
  };

  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', (ev) => {
    if (!dragging) return;
    dragging = null;
    view.cancelDrag();
    view.setTray(state.tray);
  });
}

/* ---------------- settings ---------------- */
function initSettings() {
  const sfxOn = load(SFX_KEY, '1') !== '0';
  const musicOn = load(MUSIC_KEY, '1') !== '0';
  A.setSfx(sfxOn);
  A.setMusic(musicOn);
  syncToggles();

  $('toggleSfx').addEventListener('click', () => {
    const on = !A.sfxEnabled();
    A.setSfx(on);
    store(SFX_KEY, on ? '1' : '0');
    syncToggles();
    if (on) A.pick();
  });
  $('toggleMusic').addEventListener('click', () => {
    const on = !A.musicEnabled();
    A.setMusic(on);
    store(MUSIC_KEY, on ? '1' : '0');
    syncToggles();
  });
  $('btnGear').addEventListener('click', () => {
    $('settings').classList.add('show');
    syncToggles();
  });
  $('btnCloseSettings').addEventListener('click', () => $('settings').classList.remove('show'));
}

function syncToggles() {
  $('toggleSfx').classList.toggle('on', A.sfxEnabled());
  $('toggleSfx').setAttribute('aria-checked', A.sfxEnabled() ? 'true' : 'false');
  $('toggleMusic').classList.toggle('on', A.musicEnabled());
  $('toggleMusic').setAttribute('aria-checked', A.musicEnabled() ? 'true' : 'false');
}

/* ---------------- boot ---------------- */
function boot() {
  canvas = $('board3d');
  view = createBoard3D(canvas);

  state.best = parseInt(load(BEST_KEY, '0'), 10) || 0;
  $('homeBest').textContent = state.best;
  $('hudBest').textContent = 'أفضل ' + state.best;

  $('btnClassic').addEventListener('click', () => {
    A.unlock();
    show('game');
    newGame();
    A.startMusic();
  });
  $('btnAdventure').addEventListener('click', () => toast('المغامرة جاية في التحديث اللي بعده'));
  $('btnBack').addEventListener('click', () => {
    if (state.score > state.best) { state.best = state.score; store(BEST_KEY, state.best); }
    state.over = true;
    state.busy = false;
    $('over').classList.remove('show');
    $('homeBest').textContent = state.best;
    A.stopMusic();
    show('home');
  });
  $('btnAgain').addEventListener('click', () => {
    $('over').classList.remove('show');
    newGame();
  });
  $('btnHome').addEventListener('click', () => {
    $('over').classList.remove('show');
    $('homeBest').textContent = state.best;
    A.stopMusic();
    show('home');
  });

  bindPointer();
  initSettings();
  view.resize();
  window.addEventListener('resize', () => view.resize());
  window.addEventListener('orientationchange', () => setTimeout(() => view.resize(), 250));

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  window.__bk = { state, E, view, newGame, afterMove, show };
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
