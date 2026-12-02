// Garam GP — main.js
// Lingkaran game: hitung mundur → balapan → finish. Menggerakkan pemain,
// rival AI, pusaran debu, kamera, dan efek; merakit "view" untuk render.js.
// Dimulai dari ?shot= untuk screenshot, atau dari grid untuk pemain manusia.

import { VIEW, GLIDERS, RACE_LAPS, DUST_DEVILS } from './config.js';
import { TRACK_LENGTH } from './track.js';
import { createInput, driveInput } from './input.js';
import { makeCar, updateCar, updateLap, onSolarStrip } from './physics.js';
import { makeRivalBrains, rivalInput, racePositions, gapAlongTrack } from './rivals.js';
import { drawWorld, drawHUD } from './render.js';
import { gridCars, applyShot } from './shots.js';
import { worldAt } from './track.js';
import { clamp, lerp, mulberry32 } from './rng.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 1);
const rnd = mulberry32(seed * 7919 + 13);

// ---- state ----
const state = {
  phase: 'countdown', // countdown | racing | finished
  countdown: 3.0,
  countText: '3',
  raceTime: 0,
  cars: gridCars(),
  floaters: [],
  skids: [],
  confetti: [],
  devils: [],
  cam: { x: 0, y: 0, scale: 0.85 },
  camScale: 0.85,
  camFocus: 'player',
  time: 0,
  finishTitle: '',
  finishSub: '',
  standings: [],
  frozen: false, // mode shot: dunia diam supaya screenshot stabil
};

for (const def of DUST_DEVILS) {
  state.devils.push({
    ...def,
    phase: rnd() * Math.PI * 2,
    x: 0, y: 0,
    baseS: def.s,
  });
}

const player = state.cars[0];
const brains = makeRivalBrains(state.cars);
let lastPositions = racePositions(state.cars);

function moveDevils(dt) {
  for (const devil of state.devils) {
    const s = devil.baseS + Math.sin(state.time * devil.speed * 2 + devil.phase) * devil.range;
    const [x, y] = worldAt(s, Math.sin(state.time * 0.7 + devil.phase) * 30);
    devil.x = x;
    devil.y = y;
  }
}

function addFloater(text, x, y, color) {
  state.floaters.push({ text, x, y, life: 1, color });
}

function updateCamera(dt) {
  const targetScale = state.camScale;
  state.cam.scale = lerp(state.cam.scale, targetScale, Math.min(1, dt * 3));
  let fx;
  let fy;
  if (state.camFocus === 'grid') {
    [fx, fy] = worldAt(0.985, 0);
  } else {
    fx = player.x;
    fy = player.y;
  }
  state.cam.x = lerp(state.cam.x, fx, Math.min(1, dt * 5));
  state.cam.y = lerp(state.cam.y, fy, Math.min(1, dt * 5));
}

function formatClock(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const d = Math.floor((t % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${d}`;
}

function formatRaceTime(t) {
  const m = Math.floor(t / 60);
  const s = (t % 60).toFixed(1);
  return `${m}:${s.padStart(4, '0')}`;
}

function nearRivals() {
  const { order, pos } = lastPositions;
  const myPos = pos.get(player);
  const rows = [];
  const ahead = order[myPos - 2];
  const behind = order[myPos];
  if (ahead) {
    rows.push({
      name: ahead.name,
      color: ahead.glider.color,
      gap: Math.max(1, Math.round(gapAlongTrack(player, ahead, TRACK_LENGTH))),
      where: 'DI DEPAN',
    });
  }
  if (behind) {
    rows.push({
      name: behind.name,
      color: behind.glider.color,
      gap: Math.max(1, Math.round(gapAlongTrack(behind, player, TRACK_LENGTH))),
      where: 'DI BELAKANG',
    });
  }
  // Rival ketiga: yang paling dekat di luar dua itu.
  for (const car of order) {
    if (car === player || car === ahead || car === behind) continue;
    rows.push({
      name: car.name,
      color: car.glider.color,
      gap: Math.max(1, Math.round(Math.abs(gapAlongTrack(player, car, TRACK_LENGTH)))),
      where: car.progress > player.progress ? 'DI DEPAN' : 'DI BELAKANG',
    });
    break;
  }
  return rows.slice(0, 3);
}

function buildLabels() {
  const labels = new Map();
  // Saat hitung mundur, layar tengah milik angka besar: tanpa label dunia.
  if (state.phase !== 'racing') return labels;
  const { order, pos } = lastPositions;
  const myPos = pos.get(player);
  const ahead = order[myPos - 2];
  if (ahead) {
    const gap = Math.max(1, Math.round(gapAlongTrack(player, ahead, TRACK_LENGTH)));
    labels.set(ahead, `${ahead.name} ${gap} m`);
  }
  const devil = state.devils.find((d) => Math.hypot(d.x - player.x, d.y - player.y) < 320);
  if (devil && state.phase === 'racing') {
    const gap = Math.max(1, Math.round(Math.hypot(devil.x - player.x, devil.y - player.y)));
    labels.set(player, `DUST DEVIL ${gap} m!`);
  }
  return labels;
}

function buildStandings() {
  const order = [...state.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  return order.map((car) => ({
    name: car.name,
    color: car.glider.color,
    time: car.finished ? formatRaceTime(car.finishTime) : `LAP ${Math.min(car.lap, 3)}/3`,
  }));
}

function step(dt) {
  state.time += dt;
  moveDevils(dt);

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const n = Math.ceil(state.countdown);
    state.countText = state.countdown <= 0.2 ? 'GO!' : String(Math.max(1, n));
    if (state.countdown <= 0) {
      state.phase = 'racing';
    }
    updateCamera(dt);
    return;
  }

  if (state.phase === 'racing') {
    state.raceTime += dt;
    const events = updateCar(player, driveInput(input), dt, state.devils);
    for (const e of events) addFloater(e.text, e.x, e.y, e.type === 'charge' ? '#37d67a' : e.type === 'dust' ? '#ff5a4e' : '#ffc21c');
    if (player.drifting && Math.abs(player.speed) > 400) {
      const back = 24;
      const bx = player.x - Math.cos(player.angle) * back;
      const by = player.y - Math.sin(player.angle) * back;
      state.skids.push({ x1: bx, y1: by, x2: bx + Math.cos(player.angle) * 14, y2: by + Math.sin(player.angle) * 14, life: 1 });
    }
    for (const brain of brains) {
      const car = brain.car;
      if (car.finished) continue;
      const eventsAI = updateCar(car, rivalInput(brain, player.progress, state.devils, dt), dt, state.devils);
      void eventsAI;
    }
    for (const car of state.cars) {
      if (car.finished) continue;
      const lapEvent = updateLap(car, state.raceTime);
      if (lapEvent === 'lap' && car === player) {
        addFloater(`LAP ${Math.min(car.lap, 3)}/3`, car.x, car.y - 70, '#ffffff');
      }
      if (car.lap > RACE_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = state.raceTime;
        if (car === player) {
          state.phase = 'finished';
          const myPos = racePositions(state.cars).pos.get(player);
          state.finishTitle = myPos === 1 ? 'JUARA 1 \u2014 GARAM GP!' : `FINISH \u2014 POSISI ${myPos}/8`;
          state.finishSub = `RENDRA ${formatRaceTime(car.finishTime)} \u00b7 3 LAP \u00b7 NITRO SURYA`;
          state.standings = buildStandings();
        }
      }
    }
    lastPositions = racePositions(state.cars);
    if (input.restart) {
      location.reload();
    }
  }

  if (state.phase === 'finished') {
    for (const brain of brains) {
      const car = brain.car;
      if (car.finished) continue;
      updateCar(car, rivalInput(brain, player.progress, state.devils, dt), dt, state.devils);
      updateLap(car, state.raceTime);
      if (car.lap > RACE_LAPS && !car.finished) {
        car.finished = true;
        car.finishTime = state.raceTime + 2 + Math.random() * 6;
      }
    }
    state.standings = buildStandings();
    for (const p of state.confetti) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    if (input.restart) location.reload();
  }

  // Efek memudar.
  for (const f of state.floaters) f.life -= dt * 0.7;
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const s of state.skids) s.life -= dt * 0.25;
  state.skids = state.skids.filter((s) => s.life > 0);
  updateCamera(dt);
}

function render() {
  const strip = onSolarStrip(player);
  const view = {
    width: VIEW.width,
    height: VIEW.height,
    cam: state.cam,
    time: state.time,
    cars: state.cars,
    player,
    positions: lastPositions,
    devils: state.devils,
    floaters: state.floaters,
    skids: state.skids,
    confetti: state.confetti,
    labels: buildLabels(),
    nearRivals: nearRivals(),
    playerOnStrip: strip,
    phase: state.phase,
    countText: state.countText,
    clock: formatClock(state.raceTime),
    finishTitle: state.finishTitle,
    finishSub: state.finishSub,
    standings: state.standings,
  };
  drawWorld(ctx, view);
  drawHUD(ctx, view);
}

// ---- mulai ----
if (shot) {
  // Mode screenshot: susun state skrip, lalu bekukan satu frame.
  applyShot(state, shot);
  state.frozen = true;
  // Hitung ulang posisi + klasemen dari state skrip (bukan dari grid awal).
  lastPositions = racePositions(state.cars);
  if (state.phase === 'finished') state.standings = buildStandings();
  // Kamera langsung ke target supaya frame pertama sudah benar.
  updateCamera(1);
  // Pusaran debu harus punya posisi sebelum frame pertama.
  moveDevils(0.001);
  state.time = 1.0;
  moveDevils(0);
  render();
  // Paparkan state untuk verifikasi otomatis.
  window.__garamGP = { state, player, shot };
} else {
  const [gx, gy] = worldAt(0.985, 0);
  state.cam.x = gx;
  state.cam.y = gy;
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  window.__garamGP = { state, player };
}
