// Garam GP — config.js
// Satu-satunya tempat angka-angka dunia balap tinggal: ukuran dunia, palet garam
// siang terik, bentuk sirkuit, daftar glider, strip surya, dan pusaran debu.
// Tidak ada logika balap di sini, hanya data yang file lain baca.

export const WORLD = { width: 3600, height: 2400 };
export const VIEW = { width: 1280, height: 800 };

// Sirkuit "Garam Crescent": loop tertutup dengan satu hairpin tajam, satu S,
// dan satu lurus panjang. Bentuknya sengaja tidak oval supaya dikenali dari
// satu screenshot (lihat minimap). Titik kontrol Catmull-Rom tertutup.
// Urutan dimulai di tengah lurus atas supaya garis start/finish (s = 0)
// jatuh di jalan lurus, bukan di tikungan.
export const TRACK_POINTS = [
  [2250, 390], [2980, 620], [3220, 1120], [2880, 1520], [3080, 1980],
  [2380, 2160], [1620, 1980], [1080, 2140], [480, 1880], [360, 1280],
  [620, 760], [1350, 430],
];
export const TRACK_HALF_WIDTH = 96;
export const TRACK_SAMPLES = 900;

// Garis start/finish ada di s = 0, di lurus bawah dekat titik kontrol pertama.
export const RACE_LAPS = 3;
export const GATE_FRACTIONS = [0.25, 0.5, 0.75];

// Strip pengisi daya surya: pecahan s di tengah strip, lebar sepanjang trek.
export const SOLAR_STRIPS = [
  { s: 0.16, label: 'CHARGE' },
  { s: 0.52, label: 'CHARGE' },
  { s: 0.86, label: 'CHARGE' },
];

// Pusaran debu: patroli bolak-balik di sekitar pecahan s tertentu.
export const DUST_DEVILS = [
  { s: 0.31, range: 0.05, speed: 0.011, radius: 58 },
  { s: 0.44, range: 0.04, speed: 0.014, radius: 52 },
  { s: 0.68, range: 0.06, speed: 0.010, radius: 60 },
  { s: 0.93, range: 0.04, speed: 0.016, radius: 50 },
];

export const PALETTE = {
  salt: '#f2ecdd',
  saltShadow: '#e4dcc4',
  saltSparkle: '#fffdf4',
  sky: '#bfe3f5',
  sun: '#fff3b0',
  trackEdge: '#33383f',
  track: '#7e8593',
  trackInner: '#969daa',
  curbRed: '#d9392b',
  curbWhite: '#f5f2e8',
  lineWhite: '#f7f5ec',
  solarGold: '#ffc21c',
  solarPanel: '#1d3a6e',
  solarPanelLine: '#3f6db3',
  dust: '#c8a06a',
  dustDark: '#a67c44',
  ink: '#20242b',
  inkSoft: '#4a4f58',
  hudPanel: 'rgba(16, 20, 28, 0.82)',
  hudAccent: '#ffc21c',
  hudGood: '#37d67a',
  hudBad: '#ff5a4e',
};

// 8 glider: pemain + 7 rival. Siluet beda-beda (dart / wide / long) supaya
// juri bisa membedakan mobil dari bentuknya, bukan cuma warnanya.
export const GLIDERS = [
  { name: 'RENDRA', color: '#12b8e6', dark: '#0a7ea3', shape: 'dart', player: true },
  { name: 'SOLARIS', color: '#f5b301', dark: '#a87c00', shape: 'wide' },
  { name: 'BARA', color: '#e8481c', dark: '#9c2c0e', shape: 'dart' },
  { name: 'KILAT', color: '#7b4dff', dark: '#4d28b8', shape: 'long' },
  { name: 'CAKRA', color: '#2fbf4a', dark: '#1c7a2e', shape: 'wide' },
  { name: 'NUSA', color: '#e83e8c', dark: '#a11f5e', shape: 'long' },
  { name: 'SENJA', color: '#ff7a1a', dark: '#b34d00', shape: 'dart' },
  { name: 'GARUDA', color: '#2456e6', dark: '#16368f', shape: 'wide' },
];

export const PHYSICS = {
  accel: 620,        // unit/detik^2 saat gas penuh
  brake: 980,        // unit/detik^2 saat rem
  reverseAccel: 320,
  drag: 0.55,        // hambatan udara per detik
  offTrackDrag: 2.4, // hambatan ekstra di luar trek
  maxSpeed: 940,     // unit/detik (tanpa nitro)
  nitroBoost: 520,   // tambahan kecepatan saat nitro
  nitroDrain: 34,    // baterai/detik saat nitro
  throttleDrain: 2.2,// baterai/detik saat gas
  stripCharge: 46,   // baterai/detik di atas strip surya
  lowBatteryCap: 420,// kecepatan maks saat baterai habis
  steer: 2.3,        // radian/detik di kecepatan penuh
  driftGrip: 0.86,   // sisa arah lama saat drift (1 = tidak ada drift)
  spinTime: 0.85,    // detik kehilangan kendali kena pusaran debu
};

export const VOLUME_BANNER = '1 SALT FLAT \u00b7 8 GLIDER \u00b7 3 LAP \u00b7 NITRO SURYA';
export const RACE_TITLE = 'GARAM GP \u2014 SALT FLAT SOLAR SPRINT';
export const OBJECTIVE = 'FINISH 3 LAP \u2014 FIRST WINS THE SALT';
export const WEATHER = 'SIANG TERIK 38\u00b0C \u00b7 MATAHARI TERIK \u00b7 ANGIN GARAM';
