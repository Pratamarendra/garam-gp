// Garam GP — physics.js
// Fisika satu glider: gas, rem, setir, drift, nitro, baterai, keluar trek,
// tabrakan pusaran debu, dan isi ulang di strip surya. Dipakai pemain dan AI.

import { PHYSICS, TRACK_HALF_WIDTH, SOLAR_STRIPS } from './config.js';
import { clamp, angleDiff } from './rng.js';
import { nearestOnTrack, pointAt } from './track.js';

export function makeCar(glider, s, lateral) {
  const [x, y, a] = pointAt(s);
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  return {
    glider,
    name: glider.name,
    x: x + nx * lateral,
    y: y + ny * lateral,
    angle: a,
    speed: 0,
    // Arah gerak sebenarnya (beda dari angle saat drift).
    velAngle: a,
    battery: 100,
    nitro: false,
    drifting: false,
    spin: 0,          // detik tersisa kehilangan kendali
    spinImmune: 0,    // detik kebal pusaran debu setelah kena spin
    offTrack: false,
    hint: Math.floor(s * 900),
    s,
    prevS: s,
    lap: 1,
    lapStarted: false, // grid ada tepat sebelum garis: lewatan pertama = start, bukan lap
    gate: -1,         // gerbang terakhir yang dilewati di lap ini
    progress: s,      // lap * 1 + s, untuk posisi balapan
    finished: false,
    finishTime: 0,
    driftScore: 0,
    chargeFlash: 0,
  };
}

// Apakah mobil sedang di atas salah satu strip surya (pecahan s dekat strip
// dan masih di atas trek). Dipakai render (strip menyala) dan isi baterai.
export function onSolarStrip(car) {
  for (const strip of SOLAR_STRIPS) {
    let d = Math.abs(car.s - strip.s);
    if (d > 0.5) d = 1 - d;
    if (d < 0.012 && Math.abs(car.lateral ?? 0) < TRACK_HALF_WIDTH) return strip;
  }
  return null;
}

// Input: { throttle: 0..1, brake: 0..1, steer: -1..1, nitro: bool }.
// dt dalam detik. Mengembalikan event sekali jalan (untuk feedback angka).
export function updateCar(car, input, dt, devils) {
  const events = [];
  const near = nearestOnTrack(car.x, car.y, car.hint);
  car.hint = near.index;
  car.s = near.s;
  car.lateral = near.lateral;
  car.offTrack = near.dist > TRACK_HALF_WIDTH + 14;

  if (car.spin > 0) {
    car.spin -= dt;
    car.speed = Math.max(0, car.speed - 700 * dt);
  } else {
    const wantNitro = input.nitro && car.battery > 1 && input.throttle > 0;
    car.nitro = wantNitro;
    const top = car.battery <= 0
      ? PHYSICS.lowBatteryCap
      : PHYSICS.maxSpeed + (wantNitro ? PHYSICS.nitroBoost : 0);
    if (input.throttle > 0) {
      car.speed += PHYSICS.accel * input.throttle * dt;
      car.battery = Math.max(0, car.battery - PHYSICS.throttleDrain * dt);
    }
    if (input.brake > 0) {
      if (car.speed > 40) car.speed -= PHYSICS.brake * input.brake * dt;
      else car.speed -= PHYSICS.reverseAccel * input.brake * dt;
    }
    if (wantNitro) {
      car.battery = Math.max(0, car.battery - PHYSICS.nitroDrain * dt);
    }
    // Hambatan: udara selalu, garam kasar saat keluar trek.
    let drag = PHYSICS.drag + (car.offTrack ? PHYSICS.offTrackDrag : 0);
    car.speed -= car.speed * drag * dt;
    if (car.speed < -260) car.speed = -260;
    if (car.speed > top) car.speed = Math.max(top, car.speed - 900 * dt);

    // Setir: makin cepat makin tajam, tapi di kecepatan rendah tetap bisa.
    const steerAuthority = clamp(Math.abs(car.speed) / 320, 0.25, 1);
    const hardTurn = Math.abs(input.steer) > 0.75 && Math.abs(car.speed) > 480;
    car.drifting = hardTurn;
    const turnRate = PHYSICS.steer * steerAuthority * input.steer;
    car.angle += turnRate * dt * (car.speed >= 0 ? 1 : -1);
    if (car.drifting) {
      // Drift: arah gerak tertinggal dari arah hidung mobil, muncul bekas ban.
      car.velAngle += angleDiff(car.angle, car.velAngle) * (1 - PHYSICS.driftGrip) * 8 * dt;
      car.driftScore += Math.abs(turnRate) * dt * 14;
      if (car.driftScore > 60) {
        events.push({ type: 'drift', text: `+${Math.round(car.driftScore)} DRIFT`, x: car.x, y: car.y });
        car.driftScore = 0;
      }
    } else {
      car.velAngle += angleDiff(car.angle, car.velAngle) * 10 * dt;
    }
  }

  car.x += Math.cos(car.velAngle) * car.speed * dt;
  car.y += Math.sin(car.velAngle) * car.speed * dt;

  // Strip surya: isi baterai + nitro terasa, dengan kilau sekali jalan.
  const strip = onSolarStrip(car);
  if (strip && car.speed > 30) {
    const before = car.battery;
    car.battery = Math.min(100, car.battery + PHYSICS.stripCharge * dt);
    car.chargeFlash = 0.25;
    if (car.battery - before > 0 && Math.floor(car.battery / 20) !== Math.floor(before / 20)) {
      events.push({ type: 'charge', text: 'CHARGE +20', x: car.x, y: car.y - 40 });
    }
  }
  if (car.chargeFlash > 0) car.chargeFlash -= dt;

  // Pusaran debu: tabrakan memutar mobil dan memotong kecepatan.
  // Setelah kena spin, mobil kebal 2,5 detik supaya bisa kabur dari jalurnya.
  if (car.spinImmune > 0) car.spinImmune -= dt;
  for (const devil of devils) {
    const d = Math.hypot(car.x - devil.x, car.y - devil.y);
    if (d < devil.radius + 26 && car.spin <= 0 && car.spinImmune <= 0) {
      car.spin = PHYSICS.spinTime;
      car.spinImmune = 2.5;
      car.speed *= 0.45;
      events.push({ type: 'dust', text: 'DUST DEVIL! -30', x: car.x, y: car.y - 50 });
    }
  }
  return events;
}

// Gerbang lap: naikkan lap saat melewati garis finish setelah semua gerbang.
export function updateLap(car, raceTime) {
  const gate = (() => {
    const f = [0.25, 0.5, 0.75];
    for (let g = 2; g >= 0; g--) if (car.s >= f[g]) return g;
    return -1;
  })();
  if (gate > car.gate) car.gate = gate;
  // Melewati s=0 (dari 0.98 ke 0.02) setelah semua gerbang = satu lap penuh.
  // Lewatan pertama setelah start tidak dihitung: itu garis start-nya.
  if (car.gate === 2 && car.s < 0.06 && car.prevS > 0.9) {
    if (!car.lapStarted) {
      car.lapStarted = true;
      car.gate = -1;
    } else {
      car.lap += 1;
      car.gate = -1;
    }
    car.prevS = car.s;
    car.progress = (car.lap - 1) + car.s;
    return car.lapStarted && car.lap > 1 ? 'lap' : 'start';
  }
  car.prevS = car.s;
  car.progress = (car.lap - 1) + car.s;
  return null;
}
