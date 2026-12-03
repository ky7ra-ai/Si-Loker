// Validasi www/data/jobs.json. Dipakai lokal dan di CI sebelum APK dibangun.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = process.argv[2] || join(root, 'www', 'data', 'jobs.json');

const STATUS = new Set(['aktif', 'ditutup']);
const REQUIRED = [
  'id', 'title', 'company', 'category', 'city', 'province',
  'lat', 'lng', 'location_precision', 'salary', 'type', 'work_mode',
  'education', 'experience', 'requirements', 'posted', 'source', 'url',
  'status', 'checked',
];

const errors = [];
let data;
try {
  data = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`Gagal membaca ${file}: ${e.message}`);
  process.exit(1);
}

if (!data || !Array.isArray(data.jobs)) {
  console.error('jobs.json harus berisi { "jobs": [ ... ] }');
  process.exit(1);
}

const ids = new Set();
data.jobs.forEach((j, i) => {
  const tag = `jobs[${i}] (${j && j.id})`;
  for (const k of REQUIRED) {
    if (j[k] === undefined || j[k] === null || j[k] === '') errors.push(`${tag}: field "${k}" kosong`);
  }
  if (ids.has(j.id)) errors.push(`${tag}: id duplikat`);
  ids.add(j.id);
  if (!STATUS.has(j.status)) errors.push(`${tag}: status harus "aktif" atau "ditutup"`);
  if (typeof j.lat !== 'number' || j.lat < -11.5 || j.lat > 6.5) errors.push(`${tag}: lat di luar Indonesia`);
  if (typeof j.lng !== 'number' || j.lng < 94 || j.lng > 141.5) errors.push(`${tag}: lng di luar Indonesia`);
  if (!/^https:\/\//.test(j.url || '')) errors.push(`${tag}: url harus https`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(j.posted || '')) errors.push(`${tag}: posted harus YYYY-MM-DD`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(j.checked || '')) errors.push(`${tag}: checked harus YYYY-MM-DD`);
  if (!Array.isArray(j.requirements) || j.requirements.length === 0) errors.push(`${tag}: requirements harus array berisi`);
});

if (errors.length) {
  console.error(`jobs.json TIDAK VALID (${errors.length} masalah):`);
  errors.forEach((e) => console.error(' - ' + e));
  process.exit(1);
}

const aktif = data.jobs.filter((j) => j.status === 'aktif').length;
console.log(`jobs.json valid: ${data.jobs.length} lowongan (${aktif} aktif, ${data.jobs.length - aktif} arsip).`);
