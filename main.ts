// Garam GP — main.ts (Node 22, standard library only)
// Program penyerahan: menyalin game/ dan screenshots/ dari repo ini ke /output
// (atau MAKEFUN_OUTPUT_DIR di luar grader) lalu menulis /output/dossier.json
// dengan buildDossier dari vendor/makefun-game.ts (salinan kit, tak diubah).
// Dijalankan dua kali oleh grader; kedua jalan harus menulis byte yang sama,
// jadi program ini tidak memakai waktu, acak, atau apa pun yang berubah.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { closeSync, openSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Cap yang dipakai scorer (lihat RULES.txt): dossier dibatasi 160 KiB teks,
// maksimal 4 screenshot @ 256 KiB, game/ maksimal 993 entri dan 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, err));
  process.exitCode = 1;
}

// Laporan penolakan lokal: memeriksa ulang cap-cap utama supaya penyebab
// kegagalan terbaca tanpa harus menunggu grader. buildDossier sendiri
// berhenti di penolakan pertama; fungsi ini mendaftar semuanya.
function refusalReport(dir: string, err: Error): string {
  const lines: string[] = [`main.ts: dossier.json tidak ditulis: ${err.message}`];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  let entries = 0;
  let bytes = 0;
  const walk = (path: string) => {
    for (const e of readdirSync(path, { withFileTypes: true })) {
      entries++;
      const p = join(path, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.isFile()) bytes += lstatSync(p).size;
      else lines.push(`dossier: game/${p.slice(gameDir.length + 1)} bukan file biasa`);
    }
  };
  try {
    walk(gameDir);
  } catch {
    lines.push('dossier: game/ tidak bisa dibaca');
  }
  if (entries > 993) lines.push(`dossier cap: game/ punya ${entries} entri (maks 993)`);
  if (bytes > 50331648) lines.push(`dossier cap: game/ berukuran ${bytes} byte (maks 50331648)`);
  const index = join(gameDir, 'index.html');
  if (!existsSync(index)) lines.push('dossier: game/index.html hilang');
  else if (lstatSync(index).size > 1048576) lines.push('dossier cap: game/index.html di atas 1 MiB');
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) lines.push('dossier: screenshots/ kosong');
    if (shots.length > 4) lines.push(`dossier cap: screenshots/ punya ${shots.length} file (maks 4)`);
    for (const name of shots) {
      const p = join(shotsDir, name);
      const size = lstatSync(p).size;
      if (size > 262144) lines.push(`dossier cap: screenshots/${name} ${size} byte (maks 262144)`);
      const fd = openSync(p, 'r');
      const head = Buffer.alloc(8);
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) lines.push(`dossier: screenshots/${name} bukan PNG atau JPEG`);
    }
  } catch {
    lines.push('dossier: screenshots/ tidak bisa dibaca');
  }
  return lines.join('\n');
}
