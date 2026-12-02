// Garam GP — track.js
// Geometri sirkuit: sampel spline Catmull-Rom tertutup dari TRACK_POINTS,
// panjang total, garis tengah, jarak mobil ke trek, gerbang lap, dan proyeksi
// minimap. Semua posisi balap dinyatakan sebagai pecahan s di [0, 1).

import { TRACK_POINTS, TRACK_SAMPLES, TRACK_HALF_WIDTH, GATE_FRACTIONS } from './config.js';
import { clamp } from './rng.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sampel garis tengah: array [x, y, angle] sepanjang loop, merata.
export const CENTER = [];
{
  const n = TRACK_POINTS.length;
  const per = TRACK_SAMPLES / n;
  for (let i = 0; i < n; i++) {
    const p0 = TRACK_POINTS[(i - 1 + n) % n];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % n];
    const p3 = TRACK_POINTS[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, k / per);
      CENTER.push([x, y, 0]);
    }
  }
  for (let i = 0; i < CENTER.length; i++) {
    const a = CENTER[i];
    const b = CENTER[(i + 1) % CENTER.length];
    a[2] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
}

export const SAMPLE_COUNT = CENTER.length;

// Panjang kumulatif per sampel, untuk mengubah pecahan s jadi jarak meter.
export const CUMULATIVE = [0];
for (let i = 1; i <= SAMPLE_COUNT; i++) {
  const a = CENTER[i - 1];
  const b = CENTER[i % SAMPLE_COUNT];
  CUMULATIVE.push(CUMULATIVE[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
}
export const TRACK_LENGTH = CUMULATIVE[SAMPLE_COUNT];

export function pointAt(s) {
  const f = ((s % 1) + 1) % 1;
  const idx = Math.floor(f * SAMPLE_COUNT) % SAMPLE_COUNT;
  return CENTER[idx];
}

export function angleAt(s) {
  return pointAt(s)[2];
}

// Posisi dunia dari pecahan s + offset lateral (positif = kiri arah jalan).
export function worldAt(s, lateral) {
  const [x, y, a] = pointAt(s);
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  return [x + nx * lateral, y + ny * lateral, a];
}

// Sampel terdekat dari (x, y), dicari di sekitar tebakan terakhir supaya murah.
// Mengembalikan { index, dist, lateral, s }.
export function nearestOnTrack(x, y, hintIndex) {
  const span = 90;
  let best = -1;
  let bestD = Infinity;
  const start = hintIndex == null ? 0 : hintIndex - span;
  const end = hintIndex == null ? SAMPLE_COUNT : hintIndex + span;
  for (let k = start; k < end; k++) {
    const i = ((k % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
    const p = CENTER[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // Kalau tebakan jauh (misal teleport saat shot), cari seluruh trek.
  if (bestD > 400 * 400) {
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const p = CENTER[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  const p = CENTER[best];
  const nx = -Math.sin(p[2]);
  const ny = Math.cos(p[2]);
  const lateral = (x - p[0]) * nx + (y - p[1]) * ny;
  return { index: best, dist: Math.sqrt(bestD), lateral, s: best / SAMPLE_COUNT };
}

export function isOnTrack(x, y, hintIndex) {
  const near = nearestOnTrack(x, y, hintIndex);
  return { ...near, onTrack: near.dist <= TRACK_HALF_WIDTH + 14 };
}

// Gerbang lap yang harus dilewati berurutan sebelum garis finish dihitung.
export function gateIndexFor(s) {
  for (let g = GATE_FRACTIONS.length - 1; g >= 0; g--) {
    if (s >= GATE_FRACTIONS[g]) return g;
  }
  return -1;
}

// Kotak pembatas trek, untuk proyeksi minimap.
export const TRACK_BOUNDS = (() => {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of CENTER) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
})();

// Proyeksi titik dunia ke kotak minimap (x, y, lebar, tinggi).
export function minimapProject(wx, wy, box) {
  const b = TRACK_BOUNDS;
  const sx = box.w / (b.maxX - b.minX);
  const sy = box.h / (b.maxY - b.minY);
  const scale = Math.min(sx, sy);
  const ox = box.x + (box.w - (b.maxX - b.minX) * scale) / 2;
  const oy = box.y + (box.h - (b.maxY - b.minY) * scale) / 2;
  return [ox + (wx - b.minX) * scale, oy + (wy - b.minY) * scale];
}

export function clampLateral(v) {
  return clamp(v, -TRACK_HALF_WIDTH + 30, TRACK_HALF_WIDTH - 30);
}
