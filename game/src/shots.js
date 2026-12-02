// Garam GP — shots.js
// State skrip untuk screenshot: ?shot=start|overtake|charge|podium (&seed=1).
// Setiap shot menaruh mobil, lap, kecepatan, dan feedback angka di momen yang
// berbeda — semuanya render asli dari kode game yang sama, bukan gambar tempel.
// Tanpa ?shot, game berjalan normal dari hitung mundur.

import { GLIDERS } from './config.js';
import { worldAt } from './track.js';
import { makeCar } from './physics.js';
import { mulberry32 } from './rng.js';

// Susun 8 glider di grid start: 2 kolom, pemain di baris belakang (posisi 8)
// supaya shot 1 menunjukkan rombongan lengkap di garis finish.
export function gridCars() {
  const cars = [];
  const lanes = [-42, 42];
  for (let i = 0; i < GLIDERS.length; i++) {
    const row = Math.floor(i / 2);
    const col = i % 2;
    // Baris 0 (pemain + SOLARIS) paling belakang: pemain start dari 8/8.
    // Kolom kiri (-42) sedikit lebih belakang dari kolom kanan.
    const s = 0.985 - (3 - row) * 0.008 - (col === 0 ? 0.002 : 0);
    const car = makeCar(GLIDERS[i], s, lanes[col]);
    car.number = i + 1;
    car.progress = (car.lap - 1) + s;
    cars.push(car);
  }
  return cars;
}

// Pindahkan satu mobil ke pecahan s + lateral tertentu dengan kecepatan.
export function placeCar(car, s, lateral, speedKmh) {
  const [x, y, a] = worldAt(s, lateral);
  car.x = x;
  car.y = y;
  car.angle = a;
  car.velAngle = a;
  car.speed = speedKmh / 0.42;
  car.s = s;
  car.prevS = s;
  car.lateral = lateral;
  car.lapStarted = car.lap > 1;
  car.hint = Math.floor(s * 900);
  car.progress = (car.lap - 1) + s;
}

export function applyShot(state, shot) {
  const rnd = mulberry32(20261203);
  const cars = state.cars;
  const player = cars[0];
  state.floaters = [];
  state.skids = [];
  state.confetti = [];
  state.phase = 'racing';
  state.raceTime = 0;

  if (shot === 'start') {
    // Grid start di tempat: pakai mobil yang sudah ada (jangan ganti array,
    // supaya referensi pemain di main.js tetap berlaku).
    const lanes = [-42, 42];
    for (let i = 0; i < cars.length; i++) {
      const row = Math.floor(i / 2);
      const col = i % 2;
      const s = 0.985 - (3 - row) * 0.008 - (col === 0 ? 0.002 : 0);
      placeCar(cars[i], s, lanes[col], 0);
      cars[i].number = i + 1;
      cars[i].lap = 1;
      cars[i].gate = -1;
      cars[i].progress = s;
    }
    state.phase = 'countdown';
    state.countdown = 0.4; // lampu 3-2-1 hampir habis: angka "2" membeku
    state.countText = '2';
    state.raceTime = 0;
    state.camScale = 0.62;
    state.camFocus = 'grid';
    return;
  }

  if (shot === 'overtake') {
    // Lap 2/3, tikungan hairpin (s ~0.36): pemain menyalip SOLARIS dari dalam,
    // drift membekas, garis kecepatan, feedback +100 OVERTAKE.
    player.lap = 2;
    player.gate = 1;
    placeCar(player, 0.365, -30, 640);
    player.progress = 1.365;
    const solaris = cars[1];
    solaris.lap = 2;
    solaris.gate = 1;
    placeCar(solaris, 0.368, 28, 600);
    solaris.progress = 1.368;
    cars[2].lap = 2; placeCar(cars[2], 0.352, -55, 590); cars[2].progress = 1.352;
    cars[3].lap = 2; placeCar(cars[3], 0.34, 40, 580); cars[3].progress = 1.34;
    cars[4].lap = 2; placeCar(cars[4], 0.375, 55, 560); cars[4].progress = 1.375;
    cars[5].lap = 2; placeCar(cars[5], 0.33, -20, 550); cars[5].progress = 1.33;
    cars[6].lap = 2; placeCar(cars[6], 0.325, 10, 540); cars[6].progress = 1.325;
    cars[7].lap = 2; placeCar(cars[7], 0.318, -45, 530); cars[7].progress = 1.318;
    player.drifting = true;
    for (let i = 0; i < 14; i++) {
      const [x, y] = worldAt(0.365 - i * 0.0012, -30 + i * 1.5);
      state.skids.push({ x1: x - 8, y1: y - 8, x2: x + 8, y2: y + 8, life: 0.9 - i * 0.04 });
    }
    state.floaters.push(
      { text: '+100 OVERTAKE', x: player.x, y: player.y - 70, life: 0.9, color: '#ffc21c' },
      { text: '+45 DRIFT', x: player.x - 60, y: player.y + 60, life: 0.8, color: '#ffffff' },
    );
    state.raceTime = 74.2;
    state.camScale = 0.85;
    state.camFocus = 'player';
    return;
  }

  if (shot === 'charge') {
    // Lap 3/3, pemain di atas strip surya kedua (s 0.52), baterai mengisi,
    // pusaran debu 15 m di depan, posisi 2/8.
    player.lap = 3;
    player.gate = 2;
    player.battery = 46;
    placeCar(player, 0.52, 0, 700);
    player.progress = 2.52;
    const solaris = cars[1];
    solaris.lap = 3;
    solaris.gate = 2;
    placeCar(solaris, 0.535, -35, 720);
    solaris.progress = 2.535;
    cars[2].lap = 3; placeCar(cars[2], 0.5, 45, 690); cars[2].progress = 2.5;
    cars[3].lap = 3; placeCar(cars[3], 0.488, -40, 670); cars[3].progress = 2.488;
    cars[4].lap = 3; placeCar(cars[4], 0.478, 20, 660); cars[4].progress = 2.478;
    cars[5].lap = 3; placeCar(cars[5], 0.47, -55, 640); cars[5].progress = 2.47;
    cars[6].lap = 3; placeCar(cars[6], 0.462, 30, 630); cars[6].progress = 2.462;
    cars[7].lap = 3; placeCar(cars[7], 0.455, -10, 620); cars[7].progress = 2.455;
    player.chargeFlash = 0.25;
    state.floaters.push(
      { text: 'CHARGE +20', x: player.x, y: player.y - 70, life: 0.9, color: '#37d67a' },
      { text: '+NITRO', x: player.x + 40, y: player.y + 60, life: 0.8, color: '#ff9d00' },
    );
    state.raceTime = 148.6;
    state.camScale = 0.85;
    state.camFocus = 'player';
    return;
  }

  if (shot === 'podium') {
    // Finish: pemain juara 1 melewati garis finish, konfeti, klasemen akhir.
    // Lap pemain jadi 4 (sudah melewati finish lap 3) supaya progress paling besar.
    player.lap = 4;
    player.gate = 2;
    placeCar(player, 0.004, -20, 780);
    player.progress = 3.004;
    player.finished = true;
    player.finishTime = 182.4;
    const solaris = cars[1];
    solaris.lap = 3;
    solaris.gate = 2;
    placeCar(solaris, 0.996, 30, 740);
    solaris.progress = 2.996;
    solaris.finished = true;
    solaris.finishTime = 183.1;
    cars[2].lap = 3; placeCar(cars[2], 0.988, -45, 720); cars[2].progress = 2.988; cars[2].finished = true; cars[2].finishTime = 184.8;
    cars[3].lap = 3; placeCar(cars[3], 0.982, 40, 700); cars[3].progress = 2.982; cars[3].finished = true; cars[3].finishTime = 186.2;
    cars[4].lap = 3; placeCar(cars[4], 0.975, -15, 690); cars[4].progress = 2.975; cars[4].finished = true; cars[4].finishTime = 188.5;
    cars[5].lap = 3; placeCar(cars[5], 0.968, 50, 680); cars[5].progress = 2.968; cars[5].finished = true; cars[5].finishTime = 190.1;
    cars[6].lap = 3; placeCar(cars[6], 0.962, -50, 670); cars[6].progress = 2.962; cars[6].finished = true; cars[6].finishTime = 191.7;
    cars[7].lap = 3; placeCar(cars[7], 0.955, 15, 660); cars[7].progress = 2.955; cars[7].finished = true; cars[7].finishTime = 193.4;
    state.phase = 'finished';
    state.finishTitle = 'JUARA 1 \u2014 GARAM GP!';
    state.finishSub = 'RENDRA MENANG 182.4 DETIK \u00b7 3 LAP \u00b7 NITRO SURYA';
    for (let i = 0; i < 120; i++) {
      state.confetti.push({
        x: player.x - 300 + rnd() * 600,
        y: player.y - 260 + rnd() * 320,
        vx: (rnd() - 0.5) * 40,
        vy: 30 + rnd() * 60,
        color: ['#ffc21c', '#12b8e6', '#e8481c', '#37d67a', '#f5b301'][i % 5],
        life: 1,
      });
    }
    state.raceTime = 182.4;
    state.camScale = 0.8;
    state.camFocus = 'player';
    return;
  }
}
