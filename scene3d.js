/* Blokino — 3D board view (three.js r160, module). Draws the tray, the board
   sockets, the cubes and the shard bursts. Rules live in engine.js. */
import * as THREE from './three.module.min.js';
import { currentTheme } from './theme.js';

const N = 8;
const CUBE_H = 0.86;
const FACE = 0.94;

const THEME = currentTheme();
const PALETTE = THEME.palette;

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// A soft bevelled block: rounded square extruded upwards with a small bevel.
function blockGeometry(size, depth, radius, bevel, height) {
  const shape = roundedRect(size, height || size, radius);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 5,
    steps: 1
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

export function createBoard3D(canvas, opts = {}) {
  const onFrame = opts.onFrame || null;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);
  const LOOK = new THREE.Vector3(0, -0.3, 1.2);
  const AIM = new THREE.Vector3(0, -3.0, 1.2);
  const DIR = new THREE.Vector3(0, 0.86, 0.62).normalize();
  camera.position.copy(LOOK).addScaledVector(DIR, 20);
  camera.lookAt(AIM);

  // lights
  const hemi = new THREE.HemisphereLight(0xffffff, 0x3a2a5e, 0.95);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(5.5, 13, 7.5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -7;
  key.shadow.camera.right = 7;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -9;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 40;
  key.shadow.bias = -0.0012;
  key.shadow.radius = 2.5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(THEME.rim, THEME.rimI || 0.55);
  rim.position.set(-6, 5, -7);
  scene.add(rim);

  // ---------- tray (the board shell) ----------
  const trayMat = new THREE.MeshStandardMaterial({ color: THEME.tray, roughness: 0.85, metalness: 0.05 });
  const trayGeo = blockGeometry(10.2, 0.7, 0.6, 0.09, 13.8);
  const tray = new THREE.Mesh(trayGeo, trayMat);
  tray.position.set(0, -0.82, 1.2);
  tray.receiveShadow = true;
  scene.add(tray);

  // carved sockets
  const socketGeo = blockGeometry(0.9, 0.12, 0.16, 0.03);
  const socketMat = new THREE.MeshStandardMaterial({ color: THEME.socket, roughness: 0.95, metalness: 0 });
  const sockets = new THREE.InstancedMesh(socketGeo, socketMat, N * N);
  const m4 = new THREE.Matrix4();
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      m4.makeTranslation(c - 3.5, -0.12, r - 3.5);
      sockets.setMatrixAt(r * N + c, m4);
    }
  }
  sockets.receiveShadow = true;
  scene.add(sockets);

  // ---------- cubes ----------
  const cubeGeo = blockGeometry(FACE, CUBE_H, 0.17, 0.055);
  const cubeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: THEME.cube.roughness, metalness: THEME.cube.metalness });
  const cubes = new THREE.InstancedMesh(cubeGeo, cubeMat, N * N);
  cubes.castShadow = true;
  cubes.receiveShadow = true;
  cubes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cubes.count = 0;
  scene.add(cubes);

  // ---------- tray pieces ----------
  const PIECE_CAP = 15;
  const pieceMesh = new THREE.InstancedMesh(cubeGeo, cubeMat.clone(), PIECE_CAP);
  pieceMesh.castShadow = true;
  pieceMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  pieceMesh.count = 0;
  scene.add(pieceMesh);

  // ---------- ghost preview ----------
  const ghostGeo = blockGeometry(0.9, 0.06, 0.16, 0.02);
  const ghostMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false });
  const ghost = new THREE.InstancedMesh(ghostGeo, ghostMat, 25);
  ghost.count = 0;
  scene.add(ghost);

  // ---------- shards ----------
  const SHARD_CAP = 120;
  const shardGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
  const shardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.1 });
  const shards = new THREE.InstancedMesh(shardGeo, shardMat, SHARD_CAP);
  shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  shards.count = 0;
  scene.add(shards);
  const shardState = [];

  const color = new THREE.Color();
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3();
  const tmpS = new THREE.Vector3();

  let board = null;
  let trayPieces = [];
  let anim = { running: false, t: 0 };

  function cellPos(r, c) { return { x: c - 3.5, z: r - 3.5 }; }

  function setBoard(b, animateCells) {
    board = b;
    let i = 0;
    const hues = new Map();
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!b[r][c]) continue;
        const hue = (b[r][c] - 1) % PALETTE.length;
        const p = cellPos(r, c);
        const h = animateCells && animateCells.has(r * N + c) ? 1 : 0;
        tmpM.makeTranslation(p.x, h * 0.9, p.z);
        cubes.setMatrixAt(i, tmpM);
        cubes.setColorAt(i, color.set(PALETTE[hue][1]));
        i++;
      }
    }
    cubes.count = i;
    cubes.instanceMatrix.needsUpdate = true;
    if (cubes.instanceColor) cubes.instanceColor.needsUpdate = true;
    start();
  }

  const SLOT_Z = 6.0;
  function slotX(s) { return (1 - s) * 2.95; }
  // pieces keep their own cell size but are shrunk to fit a 3-unit slot, so
  // three pieces can never overlap however wide they are
  function trayScale(p) { return Math.min(1, 2.9 / p.w, 2.3 / p.h); }

  // pieces: [{cells,w,h,hue}|null]
  function setTray(pieces) {
    trayPieces = pieces;
    let i = 0;
    for (let s = 0; s < pieces.length; s++) {
      const p = pieces[s];
      if (!p) continue;
      const k = trayScale(p);
      const sx = slotX(s), sz = SLOT_Z;
      for (const cell of p.cells) {
        tmpV.set(
          sx + (cell[1] - (p.w - 1) / 2) * k,
          0.55 * k,
          sz + (cell[0] - (p.h - 1) / 2) * k
        );
        tmpS.set(k, k, k);
        tmpM.compose(tmpV, tmpQ.identity(), tmpS);
        pieceMesh.setMatrixAt(i, tmpM);
        pieceMesh.setColorAt(i, color.set(PALETTE[p.hue % PALETTE.length][1]));
        i++;
      }
    }
    pieceMesh.count = i;
    pieceMesh.instanceMatrix.needsUpdate = true;
    if (pieceMesh.instanceColor) pieceMesh.instanceColor.needsUpdate = true;
    start();
  }

  // ---------- pointer -> board cell ----------
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  function pointOnBoard(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, hit)) return null;
    return hit;
  }

  function pickSlot(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    ray.setFromCamera(ndc, camera);
    // three slot anchors as small invisible spheres in screen space
    let best = null, bestD = 999;
    for (let s = 0; s < trayPieces.length; s++) {
      if (!trayPieces[s]) continue;
      tmpV.set(slotX(s), 0.55, SLOT_Z).project(camera);
      const sx = (tmpV.x * 0.5 + 0.5) * rect.width + rect.left;
      const sy = (-tmpV.y * 0.5 + 0.5) * rect.height + rect.top;
      const d = Math.hypot(sx - clientX, sy - clientY);
      if (d < bestD) { bestD = d; best = s; }
    }
    return bestD < 150 ? best : null;
  }

  // drag visuals: reuse the piece mesh slots for the lifted piece
  let dragState = null;

  function beginDrag(idx, clientX, clientY) {
    const p = trayPieces[idx];
    if (!p) return;
    dragState = { idx, piece: p, row: null, col: null, valid: false, x: 0, z: 0 };
    moveDrag(clientX, clientY);
  }

  function moveDrag(clientX, clientY) {
    if (!dragState) return { row: null, col: null, valid: false };
    const hit = pointOnBoard(clientX, clientY);
    if (!hit) return { row: null, col: null, valid: false };
    const p = dragState.piece;
    const cx = hit.x - ((p.w - 1) / 2) * 1;
    const cz = hit.z - ((p.h - 1) / 2) * 1;
    const col = Math.round(cx + 3.5);
    const row = Math.round(cz + 3.5);
    dragState.row = row; dragState.col = col;
    dragState.x = cx; dragState.z = cz;

    // lift the dragged cells in the piece mesh
    let i = 0;
    for (let s = 0; s < trayPieces.length; s++) {
      const q = trayPieces[s];
      if (!q || s === dragState.idx) continue;
      const k = trayScale(q), sx = slotX(s), sz = SLOT_Z;
      for (const cell of q.cells) {
        tmpV.set(sx + (cell[1] - (q.w - 1) / 2) * k, 0.55 * k, sz + (cell[0] - (q.h - 1) / 2) * k);
        tmpS.set(k, k, k);
        tmpM.compose(tmpV, tmpQ.identity(), tmpS);
        pieceMesh.setMatrixAt(i, tmpM);
        pieceMesh.setColorAt(i, color.set(PALETTE[q.hue % PALETTE.length][1]));
        i++;
      }
    }
    for (const cell of p.cells) {
      tmpM.makeTranslation(dragState.x + cell[1], 1.55, dragState.z + cell[0]);
      pieceMesh.setMatrixAt(i, tmpM);
      pieceMesh.setColorAt(i, color.set(PALETTE[p.hue % PALETTE.length][1]));
      i++;
    }
    pieceMesh.count = i;
    pieceMesh.instanceMatrix.needsUpdate = true;
    if (pieceMesh.instanceColor) pieceMesh.instanceColor.needsUpdate = true;

    // ghost
    const valid = !!board && fits(board, p, row, col);
    dragState.valid = valid;
    let g = 0;
    for (const cell of p.cells) {
      const rr = row + cell[0], cc = col + cell[1];
      if (rr >= 0 && rr < N && cc >= 0 && cc < N) {
        tmpM.makeTranslation(cc - 3.5, -0.02, rr - 3.5);
        ghost.setMatrixAt(g++, tmpM);
      }
    }
    ghost.count = g;
    ghost.instanceMatrix.needsUpdate = true;
    ghostMat.color.set(valid ? 0xffffff : 0xff5577);
    ghostMat.opacity = valid ? 0.34 : 0.3;
    start();
    return { row, col, valid };
  }

  function fits(b, p, r, c) {
    for (const cell of p.cells) {
      const rr = r + cell[0], cc = c + cell[1];
      if (rr < 0 || rr >= N || cc < 0 || cc >= N) return false;
      if (b[rr][cc]) return false;
    }
    return true;
  }

  function endDrag() {
    const d = dragState;
    dragState = null;
    ghost.count = 0;
    ghost.instanceMatrix.needsUpdate = true;
    return d ? { idx: d.idx, row: d.row, col: d.col, valid: d.valid } : null;
  }

  function cancelDrag() {
    dragState = null;
    ghost.count = 0;
    ghost.instanceMatrix.needsUpdate = true;
  }

  // ---------- shards ----------
  function burst(cells, hue) {
    const col = PALETTE[(hue || 0) % PALETTE.length][1];
    shardState.length = 0;
    let i = 0;
    for (const [r, c] of cells) {
      const p = cellPos(r, c);
      for (let k = 0; k < 3 && i < SHARD_CAP; k++) {
        shardState.push({
          x: p.x + (Math.random() - 0.5) * 0.5,
          y: 0.5 + Math.random() * 0.4,
          z: p.z + (Math.random() - 0.5) * 0.5,
          vx: (Math.random() - 0.5) * 6,
          vy: 3 + Math.random() * 4,
          vz: (Math.random() - 0.5) * 6,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 8,
          life: 1
        });
        i++;
      }
    }
    shards.count = shardState.length;
    for (let k = 0; k < shardState.length; k++) shards.setColorAt(k, color.set(col));
    if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
    start();
  }

  function updateShards(dt) {
    if (!shardState.length) { shards.count = 0; return; }
    let alive = 0;
    for (let i = 0; i < shardState.length; i++) {
      const s = shardState[i];
      if (s.life <= 0) continue;
      s.vy -= 18 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      s.rot += s.vr * dt;
      if (s.y < -0.1) { s.y = -0.1; s.vy *= -0.35; s.vx *= 0.6; s.vz *= 0.6; }
      s.life -= dt * 1.4;
      const k = Math.max(0.001, s.life);
      tmpQ.setFromAxisAngle(new THREE.Vector3(0.3, 0.8, 0.5).normalize(), s.rot);
      tmpV.set(s.x, s.y, s.z);
      tmpS.set(k, k, k);
      tmpM.compose(tmpV, tmpQ, tmpS);
      shards.setMatrixAt(alive++, tmpM);
    }
    shards.count = alive;
    shards.instanceMatrix.needsUpdate = true;
    if (!alive) shardState.length = 0;
  }

  // ---------- render loop ----------
  let last = 0;
  let running = false;
  let pending = [];

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    updateShards(dt);
    // gentle idle float on tray pieces
    const t = now / 1000;
    renderer.render(scene, camera);
    if (shardState.length) requestAnimationFrame(loop);
    else {
      running = false;
      if (onFrame) onFrame();
    }
  }

  function resize() {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth;
    const h = canvas.clientHeight || canvas.parentElement.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    camera.fov = 52;
    camera.updateProjectionMatrix();
    // fit board width and board+tray depth on any screen shape
    const tanV = Math.tan((camera.fov * Math.PI) / 360);
    const dW = 5.7 / (tanV * aspect);
    const dH = 4.9 / tanV;
    const d = Math.max(dW, dH) * 1.0;
    camera.position.copy(LOOK).addScaledVector(DIR, d);
    camera.lookAt(AIM);
    camera.updateProjectionMatrix();
    start();
  }

  function project(x, y, z) {
    const rect = canvas.getBoundingClientRect();
    tmpV.set(x, y, z).project(camera);
    return {
      x: (tmpV.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-tmpV.y * 0.5 + 0.5) * rect.height + rect.top
    };
  }

  return {
    cellScreen(r, c) { return project(c - 3.5, 0.2, r - 3.5); },
    slotScreen(i) { return project(slotX(i), 0.55, SLOT_Z); },
    resize,
    setBoard,
    setTray,
    pickSlot,
    beginDrag,
    moveDrag,
    endDrag,
    cancelDrag,
    burst,
    start,
    render: () => { renderer.render(scene, camera); },
    debug: () => ({ ghost: ghost.count, pieceInstances: pieceMesh.count, traySlots: trayPieces.filter(Boolean).length, cubes: cubes.count, drag: !!dragState }),
    dispose() { renderer.dispose(); }
  };
}
