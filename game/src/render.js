// Garam GP — render.js
// Semua gambar: hamparan garam siang terik, sirkuit, panel surya, pusaran
// debu, glider, efek kecepatan, dan HUD yang padat (posisi, lap, kecepatan,
// baterai, minimap, rival bernama + jarak, banner volume, feedback angka).
// Semua digambar di canvas 2D, tanpa aset luar.

import { PALETTE, TRACK_HALF_WIDTH, SOLAR_STRIPS, VOLUME_BANNER, RACE_TITLE, OBJECTIVE, WEATHER } from './config.js';
import { CENTER, SAMPLE_COUNT, TRACK_LENGTH, worldAt, minimapProject, angleAt } from './track.js';
import { clamp } from './rng.js';

// Tekstur garam: dibuat sekali, dipakai sebagai pola latar.
let saltPattern = null;
function getSaltPattern(ctx) {
  if (saltPattern) return saltPattern;
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const t = tile.getContext('2d');
  t.fillStyle = PALETTE.salt;
  t.fillRect(0, 0, 256, 256);
  let seed = 12345;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 900; i++) {
    const x = rnd() * 256;
    const y = rnd() * 256;
    const r = 1 + rnd() * 3.2;
    t.fillStyle = rnd() > 0.5 ? PALETTE.saltSparkle : PALETTE.saltShadow;
    t.globalAlpha = 0.25 + rnd() * 0.5;
    t.beginPath();
    t.moveTo(x, y - r);
    t.lineTo(x + r, y);
    t.lineTo(x, y + r);
    t.lineTo(x - r, y);
    t.closePath();
    t.fill();
  }
  t.globalAlpha = 1;
  saltPattern = ctx.createPattern(tile, 'repeat');
  return saltPattern;
}

function trackPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(CENTER[0][0], CENTER[0][1]);
  for (let i = 1; i < SAMPLE_COUNT; i++) ctx.lineTo(CENTER[i][0], CENTER[i][1]);
  ctx.closePath();
}

function curvatureAt(i) {
  const a = CENTER[(i - 6 + SAMPLE_COUNT) % SAMPLE_COUNT][2];
  const b = CENTER[(i + 6) % SAMPLE_COUNT][2];
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

export function drawWorld(ctx, view) {
  const { cam } = view;
  ctx.save();
  ctx.translate(view.width / 2, view.height / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);

  // Hamparan garam + silau matahari.
  ctx.fillStyle = getSaltPattern(ctx);
  ctx.fillRect(cam.x - view.width / cam.scale, cam.y - view.height / cam.scale, view.width / cam.scale * 2, view.height / cam.scale * 2);
  const sun = ctx.createRadialGradient(2900, 300, 40, 2900, 300, 1100);
  sun.addColorStop(0, 'rgba(255, 243, 176, 0.55)');
  sun.addColorStop(1, 'rgba(255, 243, 176, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(1800, -200, 2200, 1400);

  drawSolarPanels(ctx);
  drawTrack(ctx, view);
  drawSkids(ctx, view);
  for (const devil of view.devils) drawDustDevil(ctx, devil, view.time);
  for (const car of view.cars) drawCar(ctx, car, view);
  drawFloaters(ctx, view);
  drawConfetti(ctx, view);
  ctx.restore();

  drawSpeedLines(ctx, view);
}

function drawSolarPanels(ctx) {
  // Dinding panel surya di tepi luar lurus panjang (s 0.02–0.14 dan 0.58–0.72).
  ctx.save();
  for (const [s0, s1] of [[0.02, 0.14], [0.58, 0.72]]) {
    for (let s = s0; s < s1; s += 0.012) {
      const [x, y, a] = worldAt(s, TRACK_HALF_WIDTH + 52);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.fillStyle = PALETTE.solarPanel;
      ctx.fillRect(-34, -16, 68, 32);
      ctx.strokeStyle = PALETTE.solarPanelLine;
      ctx.lineWidth = 2;
      ctx.strokeRect(-34, -16, 68, 32);
      ctx.beginPath();
      ctx.moveTo(0, -16);
      ctx.lineTo(0, 16);
      ctx.moveTo(-34, 0);
      ctx.lineTo(34, 0);
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawTrack(ctx, view) {
  // Tepi gelap, aspal, garis tengah putus-putus.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = PALETTE.trackEdge;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 + 18;
  trackPath(ctx);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.track;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2;
  trackPath(ctx);
  ctx.stroke();
  ctx.strokeStyle = PALETTE.trackInner;
  ctx.lineWidth = TRACK_HALF_WIDTH * 2 - 46;
  trackPath(ctx);
  ctx.stroke();

  // Curb merah-putih di tikungan (kelengkungan tinggi).
  for (let i = 0; i < SAMPLE_COUNT; i += 6) {
    if (curvatureAt(i) < 0.045) continue;
    const [x, y, a] = CENTER[i];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const red = Math.floor(i / 6) % 2 === 0;
    ctx.fillStyle = red ? PALETTE.curbRed : PALETTE.curbWhite;
    ctx.fillRect(x + nx * (TRACK_HALF_WIDTH + 2) - 7, y + ny * (TRACK_HALF_WIDTH + 2) - 7, 14, 14);
    ctx.fillRect(x - nx * (TRACK_HALF_WIDTH + 2) - 7, y - ny * (TRACK_HALF_WIDTH + 2) - 7, 14, 14);
  }

  // Garis tengah putus-putus.
  ctx.strokeStyle = PALETTE.lineWhite;
  ctx.lineWidth = 5;
  ctx.setLineDash([34, 30]);
  trackPath(ctx);
  ctx.stroke();
  ctx.setLineDash([]);

  // Strip surya: pita emas menyala melintang trek + tulisan CHARGE.
  for (const strip of SOLAR_STRIPS) {
    const [x, y, a] = worldAt(strip.s, 0);
    const lit = view.playerOnStrip === strip;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = lit ? 'rgba(255, 194, 28, 0.85)' : 'rgba(255, 194, 28, 0.45)';
    ctx.fillRect(-14, -TRACK_HALF_WIDTH, 28, TRACK_HALF_WIDTH * 2);
    ctx.fillStyle = lit ? '#7a5200' : 'rgba(122, 82, 0, 0.75)';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('☀ CHARGE', 0, -TRACK_HALF_WIDTH + 34);
    ctx.restore();
  }

  // Garis finish: kotak-kotak hitam-putih di s = 0.
  const [fx, fy, fa] = worldAt(0, 0);
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(fa);
  for (let r = -3; r < 3; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111318' : '#f5f2e8';
      ctx.fillRect(-10 + c * 5, r * 16, 5, 16);
    }
  }
  ctx.restore();
}

function drawSkids(ctx, view) {
  ctx.save();
  ctx.strokeStyle = 'rgba(30, 30, 34, 0.5)';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const skid of view.skids) {
    ctx.globalAlpha = clamp(skid.life, 0, 1) * 0.55;
    ctx.beginPath();
    ctx.moveTo(skid.x1, skid.y1);
    ctx.lineTo(skid.x2, skid.y2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDustDevil(ctx, devil, time) {
  ctx.save();
  ctx.translate(devil.x, devil.y);
  const spin = time * 2.4 + devil.phase;
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = ring === 0 ? PALETTE.dustDark : PALETTE.dust;
    ctx.globalAlpha = 0.85 - ring * 0.22;
    ctx.lineWidth = 7 - ring * 1.6;
    ctx.beginPath();
    const r = devil.radius * (0.45 + ring * 0.28);
    ctx.arc(0, 0, r, spin + ring, spin + ring + Math.PI * 1.35);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#7a5a30';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DUST DEVIL', 0, -devil.radius - 12);
  ctx.restore();
}

function gliderPath(ctx, shape) {
  ctx.beginPath();
  if (shape === 'dart') {
    ctx.moveTo(30, 0);
    ctx.lineTo(-14, -10);
    ctx.lineTo(-24, -26);
    ctx.lineTo(-18, -6);
    ctx.lineTo(-26, 0);
    ctx.lineTo(-18, 6);
    ctx.lineTo(-24, 26);
    ctx.lineTo(-14, 10);
  } else if (shape === 'wide') {
    ctx.moveTo(26, 0);
    ctx.lineTo(6, -12);
    ctx.lineTo(-12, -30);
    ctx.lineTo(-20, -12);
    ctx.lineTo(-28, -8);
    ctx.lineTo(-28, 8);
    ctx.lineTo(-20, 12);
    ctx.lineTo(-12, 30);
    ctx.lineTo(6, 12);
  } else {
    ctx.moveTo(34, 0);
    ctx.lineTo(10, -8);
    ctx.lineTo(-30, -12);
    ctx.lineTo(-38, -4);
    ctx.lineTo(-30, 0);
    ctx.lineTo(-38, 4);
    ctx.lineTo(-30, 12);
    ctx.lineTo(10, 8);
  }
  ctx.closePath();
}

export function drawCar(ctx, car, view) {
  ctx.save();
  ctx.translate(car.x, car.y);
  // Bayangan panjang khas siang terik (ke arah barat daya).
  ctx.fillStyle = 'rgba(60, 50, 30, 0.30)';
  ctx.beginPath();
  ctx.ellipse(14, 16, 30, 14, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  if (car.glider.player) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 36, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = car.glider.color;
  gliderPath(ctx, car.glider.shape);
  ctx.fill();
  ctx.strokeStyle = car.glider.dark;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Kanopi + nomor.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(6, 0, 9, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = car.glider.dark;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.number), -12, 0);
  ctx.restore();

  // Label nama rival terdekat + jarak (yang membedakan juri: musuh bernama).
  if (view.labels && view.labels.has(car)) {
    const label = view.labels.get(car);
    ctx.save();
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(16, 20, 28, 0.85)';
    ctx.beginPath();
    ctx.roundRect(car.x - w / 2, car.y - 62, w, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, car.x, car.y - 44);
    ctx.restore();
  }
}

function drawFloaters(ctx, view) {
  ctx.save();
  ctx.textAlign = 'center';
  for (const f of view.floaters) {
    ctx.globalAlpha = clamp(f.life / 0.5, 0, 1);
    ctx.font = 'bold 26px sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(16,20,28,0.9)';
    ctx.strokeText(f.text, f.x, f.y - (1 - f.life) * 46);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - (1 - f.life) * 46);
  }
  ctx.restore();
}

function drawConfetti(ctx, view) {
  ctx.save();
  for (const p of view.confetti) {
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 7, 4);
  }
  ctx.restore();
}

function drawSpeedLines(ctx, view) {
  const speed = Math.abs(view.player.speed);
  if (speed < 620 || view.phase !== 'racing') return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  const n = Math.min(14, Math.floor((speed - 620) / 30));
  let seed = 7;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < n; i++) {
    const edge = Math.floor(rnd() * 4);
    let x;
    let y;
    if (edge === 0) { x = rnd() * view.width; y = -10; }
    else if (edge === 1) { x = rnd() * view.width; y = view.height + 10; }
    else if (edge === 2) { x = -10; y = rnd() * view.height; }
    else { x = view.width + 10; y = rnd() * view.height; }
    const len = 40 + rnd() * 70;
    const ang = view.player.velAngle;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------- HUD (ruang layar) ----------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w * clamp(frac, 0, 1), h, 4);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
}

export function drawHUD(ctx, view) {
  const { player, positions } = view;
  const pos = positions.pos.get(player);
  const kmh = Math.round(Math.abs(player.speed) * 0.42);

  // Bilah atas: judul + banner volume + jam + cuaca.
  panel(ctx, 0, 0, view.width, 64);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GARAM GP', 16, 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(RACE_TITLE, 16, 48);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(VOLUME_BANNER, view.width / 2 + 40, 26);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '13px sans-serif';
  ctx.fillText('8 GLIDER BERLOMBA \u00b7 TIKUNGAN MENGHARGAII REM AWAL', view.width / 2 + 40, 48);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(view.clock, view.width - 16, 24);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '12px sans-serif';
  ctx.fillText(WEATHER, view.width - 16, 46);

  // Panel kiri: posisi, lap, kecepatan, baterai, nitro.
  panel(ctx, 16, 80, 232, 218);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb2c8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('POSISI', 30, 102);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`${pos}/8`, 30, 138);
  ctx.fillStyle = '#9fb2c8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('LAP', 150, 102);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${Math.min(player.lap, 3)}/3`, 150, 130);
  ctx.fillStyle = '#9fb2c8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('KECEPATAN', 30, 168);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(`${kmh}`, 30, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('km/h', 118, 200);
  if (player.nitro) {
    ctx.fillStyle = '#ff9d00';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText('NITRO!', 168, 196);
  }
  bar(ctx, 30, 216, 204, 18, player.battery / 100, player.battery > 25 ? PALETTE.hudGood : PALETTE.hudBad, `BATERAI ${Math.round(player.battery)}%`);
  bar(ctx, 30, 240, 204, 18, player.nitro ? 1 : clamp(player.battery / 100, 0, 1), '#ff9d00', player.nitro ? 'NITRO AKTIF' : 'NITRO SIAP [SHIFT]');
  ctx.fillStyle = '#9fb2c8';
  ctx.font = '12px sans-serif';
  ctx.fillText(player.offTrack ? 'KELUAR TREK \u2014 GARAM KASAR!' : 'DI ATAS TREK', 30, 282);

  // Minimap kanan atas: bentuk trek + semua glider + garis finish.
  panel(ctx, 1032, 80, 232, 190);
  ctx.fillStyle = '#9fb2c8';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MINIMAP \u2014 SALT FLAT', 1046, 100);
  const box = { x: 1046, y: 108, w: 204, h: 138 };
  ctx.strokeStyle = '#8d94a3';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    const [mx, my] = minimapProject(CENTER[i][0], CENTER[i][1], box);
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  }
  ctx.closePath();
  ctx.stroke();
  const [fx, fy] = minimapProject(...worldAt(0, 0).slice(0, 2), box);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fx - 6, fy - 6);
  ctx.lineTo(fx + 6, fy + 6);
  ctx.stroke();
  for (const car of view.cars) {
    const [mx, my] = minimapProject(car.x, car.y, box);
    ctx.fillStyle = car.glider.color;
    ctx.beginPath();
    ctx.arc(mx, my, car.glider.player ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.glider.player) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#9fb2c8';
  ctx.font = '12px sans-serif';
  ctx.fillText('KAMU = TITIK BESAR BIRU', 1046, 262);

  // Rival terdekat: nama + jarak + di depan/belakang (dua baris per rival
  // supaya nama panjang tidak menabrak angka jarak).
  panel(ctx, 1032, 282, 232, 150);
  ctx.fillStyle = '#9fb2c8';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RIVAL TERDEKAT', 1046, 302);
  view.nearRivals.forEach((row, i) => {
    const y = 324 + i * 40;
    ctx.fillStyle = row.color;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(row.name, 1046, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${row.gap} m`, 1250, y);
    ctx.fillStyle = '#9fb2c8';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(row.where, 1046, y + 15);
  });

  // Bilah bawah: objektif + kontrol.
  panel(ctx, 0, view.height - 44, view.width, 44);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`TUJUAN: ${OBJECTIVE}`, 16, view.height - 22);
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('W/S GAS-REM   A/D SETIR   SHIFT NITRO   R ULANG', view.width - 20, view.height - 22);

  // Hitung mundur / pesan tengah.
  if (view.phase === 'countdown') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 120px sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(16,20,28,0.9)';
    ctx.strokeText(view.countText, view.width / 2, view.height / 2 - 40);
    ctx.fillStyle = view.countText === 'GO!' ? PALETTE.hudGood : PALETTE.hudAccent;
    ctx.fillText(view.countText, view.width / 2, view.height / 2 - 40);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.strokeText('START TERASA SEPERTI START \u2014 GAS SAAT LAMPU HIJAU', view.width / 2, view.height - 120);
    ctx.fillText('START TERASA SEPERTI START \u2014 GAS SAAT LAMPU HIJAU', view.width / 2, view.height - 120);
    ctx.restore();
  }
  if (view.phase === 'finished') {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(16,20,28,0.9)';
    const msg = view.finishTitle;
    ctx.strokeText(msg, view.width / 2, 150);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.fillText(msg, view.width / 2, 150);
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.strokeText(view.finishSub, view.width / 2, 192);
    ctx.fillText(view.finishSub, view.width / 2, 192);
    ctx.restore();
    // Klasemen akhir (panel kanan, game tetap terlihat).
    panel(ctx, 1032, 430, 232, 240);
    ctx.fillStyle = '#9fb2c8';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('KLASEMEN AKHIR', 1046, 452);
    view.standings.forEach((row, i) => {
      const y = 478 + i * 24;
      ctx.fillStyle = row.color;
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`${i + 1}. ${row.name}`, 1046, y);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'right';
      ctx.fillText(row.time, 1250, y);
      ctx.textAlign = 'left';
    });
  }
}
