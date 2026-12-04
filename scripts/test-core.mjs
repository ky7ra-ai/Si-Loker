// Tes logika inti (tanpa jaringan). Jalankan: npm test
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const Core = require(join(root, 'www/js/core.js'));
const Cities = require(join(root, 'www/js/cities.js'));

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('  ok  ' + name); }
  catch (e) { console.error('FAIL  ' + name + '\n      ' + e.message); process.exitCode = 1; }
}

// ---------- kota ----------
t('kota: mengenali lokasi dari teks iklan', () => {
  assert.equal(Cities.findInText('Jakarta Selatan, Daerah Khusus Ibukota Jakarta').name, 'Jakarta Selatan');
  assert.equal(Cities.findInText('Balikpapan, East Kalimantan, Indonesia').name, 'Balikpapan');
  assert.equal(Cities.findInText('South Tangerang, Banten').name, 'Tangerang Selatan');
  assert.equal(Cities.findInText('Kota Surakarta').name, 'Surakarta');
  assert.equal(Cities.findInText('Mars colony'), null);
});
t('kota: "Bali" tidak salah cocok dengan Balikpapan', () => {
  assert.equal(Cities.findInText('Balikpapan').name, 'Balikpapan');
  assert.equal(Cities.findInText('Bali').name, 'Denpasar');
});
t('kota: terdekat dari koordinat GPS', () => {
  const n = Cities.nearest(-1.27, 116.83);
  assert.equal(n.city.name, 'Balikpapan');
  assert.ok(n.km < 5);
});
t('kota: saran pencarian', () => {
  assert.equal(Cities.search('bali')[0].name, 'Balikpapan');
  assert.ok(Cities.search('jak').length >= 5);
});

// ---------- skill ----------
t('skill: ekstraksi dari teks lowongan', () => {
  const s = Core.extractSkills('Menguasai Microsoft Excel, teliti, komunikatif, dan bisa bekerja dalam tim. Kasir.');
  for (const x of ['Microsoft Excel', 'Ketelitian', 'Komunikasi', 'Kerja Sama Tim', 'Kasir']) assert.ok(s.includes(x), x);
});
t('skill: "java" tidak cocok dengan "javascript"', () => {
  const s = Core.extractSkills('Pengalaman JavaScript dan React');
  assert.ok(s.includes('JavaScript') && s.includes('React'));
  assert.ok(!s.includes('Java'));
});
t('skill: kata bebas pengguna dibakukan', () => {
  assert.equal(Core.canonSkill('mahir excel').name, 'Microsoft Excel');
  assert.equal(Core.canonSkill('ms excel').name, 'Microsoft Excel');
  assert.equal(Core.canonSkill('desain').name, 'Desain Grafis');
  const c = Core.canonSkill('merajut');
  assert.equal(c.custom, true);
  assert.equal(c.name, 'Merajut');
});

// ---------- pendidikan, pengalaman ----------
t('pendidikan: jenjang minimal dari teks', () => {
  assert.equal(Core.eduRankFromText('SMA/SMK/sederajat'), 3);
  assert.equal(Core.eduRankFromText('D3/D4 (header) / SMA-SMK dan D1 (deskripsi)'), 3);
  assert.equal(Core.eduRankFromText('S1 (diutamakan Ekonomi)'), 5);
  assert.equal(Core.eduRankFromText('D3/D4'), 4);
  assert.equal(Core.eduRankFromText('tidak disebut'), null);
});
t('pengalaman: tahun yang diminta', () => {
  assert.equal(Core.expYearsFromText('Minimal 2 tahun'), 2);
  assert.equal(Core.expYearsFromText('1-3 tahun'), 1);
  assert.equal(Core.expYearsFromText('Tidak wajib'), 0);
  assert.equal(Core.expYearsFromText('Tidak konsisten di iklan'), null);
});
t('profil: usia dan lama pengalaman', () => {
  assert.equal(Core.ageFrom('2000-12-05', new Date('2026-12-04T00:00:00')), 25);
  assert.equal(Core.ageFrom('2000-12-04', new Date('2026-12-04T00:00:00')), 26);
  assert.equal(Core.yearsOfExperience([{ startYear: 2020, endYear: 2023 }, { startYear: 2023, current: true }], 2026), 6);
});

// ---------- waktu & uang ----------
t('waktu: format relatif Indonesia', () => {
  const now = new Date('2026-12-04T12:00:00Z');
  assert.equal(Core.timeAgo('2026-12-04T10:00:00Z', now), '2 jam lalu');
  assert.equal(Core.timeAgo('2026-12-01T12:00:00Z', now), '3 hari lalu');
  assert.equal(Core.timeAgo('2026-09-04T12:00:00Z', now), '3 bulan lalu');
});
t('uang: format gaji', () => {
  assert.equal(Core.fmtSalary(4500000, 6000000, 'IDR', 'MONTH'), 'Rp 4.500.000 - Rp 6.000.000 /bulan');
  assert.equal(Core.fmtSalary(45, 60, 'USD', 'HOUR'), 'USD 45 - USD 60 /jam');
  assert.equal(Core.fmtSalary(null, null, 'IDR', 'MONTH'), '');
});

// ---------- normalizer sumber (bentuk respons dari dokumentasi) ----------
t('jooble: normalisasi', () => {
  const j = Core.fromJooble({
    id: 123, title: 'Staff <b>Admin</b>', location: 'Balikpapan', snippet: 'Menguasai &nbsp;Excel dan <b>teliti</b>.',
    salary: 'Rp 4.000.000', source: 'loker.id', type: 'Full-time', link: 'https://example.com/j/123', company: 'PT Contoh', updated: '2026-12-03T06:34:41.1470000'
  });
  assert.equal(j.id, 'jooble-123');
  assert.equal(j.title, 'Staff Admin');
  assert.equal(j.city, 'Balikpapan');
  assert.equal(j.province, 'Kalimantan Timur');
  assert.ok(Math.abs(j.lat - -1.2654) < 0.001);
  assert.equal(j.type, 'Full-time');
  assert.ok(j.skills.includes('Microsoft Excel'));
  assert.equal(j.category, 'Administrasi');
  assert.ok(!/<b>/.test(j.description));
  assert.equal(j.status, 'aktif');
});
t('jsearch: normalisasi dengan sorotan & gaji', () => {
  const j = Core.fromJSearch({
    job_id: 'abc123', job_title: 'Customer Service', employer_name: 'Bank Contoh', job_publisher: 'LinkedIn',
    job_apply_link: 'https://example.com/apply', job_description: 'Melayani nasabah.', job_is_remote: false,
    job_city: 'Bandung', job_state: 'Jawa Barat', job_country: 'ID', job_latitude: -6.9, job_longitude: 107.6,
    job_posted_at_datetime_utc: '2026-12-03T00:00:00.000Z', job_min_salary: 5000000, job_max_salary: 6500000,
    job_salary_currency: 'IDR', job_salary_period: 'MONTH', job_employment_type: 'FULLTIME',
    job_highlights: { Qualifications: ['Minimal D3', 'Komunikatif'], Responsibilities: ['Melayani nasabah'], Benefits: ['BPJS'] }
  });
  assert.equal(j.id, 'jsearch-abc123');
  assert.equal(j.source, 'JSearch · LinkedIn');
  assert.equal(j.location_precision, 'alamat');
  assert.equal(j.salary, 'Rp 5.000.000 - Rp 6.500.000 /bulan');
  assert.deepEqual(j.requirements, ['Minimal D3', 'Komunikatif']);
  assert.equal(j.category, 'Layanan Pelanggan');
  assert.equal(j.type, 'Full-time');
});
t('jsearch: tanpa koordinat memakai pusat kota; remote tanpa titik', () => {
  const a = Core.fromJSearch({ job_id: '1', job_title: 'Admin', employer_name: 'X', job_city: 'Medan', job_latitude: null, job_longitude: null });
  assert.equal(a.location_precision, 'kota');
  assert.ok(a.lat > 3 && a.lat < 4);
  const b = Core.fromJSearch({ job_id: '2', job_title: 'Dev', employer_name: 'Y', job_is_remote: true });
  assert.equal(b.lat, null);
  assert.equal(b.work_mode, 'Remote');
});
t('remotive: normalisasi & penyaring lokasi', () => {
  const r = { id: 99, url: 'https://remotive.com/remote-jobs/x/99', title: 'Frontend Developer', company_name: 'Acme', category: 'Software Development',
    job_type: 'full_time', publication_date: '2026-12-03T10:22:11', candidate_required_location: 'Worldwide', salary: '$50k', description: '<p>Build <b>React</b> apps</p><ul><li>JavaScript</li></ul>' };
  const j = Core.fromRemotive(r);
  assert.equal(j.work_mode, 'Remote');
  assert.equal(j.lat, null);
  assert.equal(j.category, 'Teknologi');
  assert.ok(j.skills.includes('React') && j.skills.includes('JavaScript'));
  assert.ok(j.description.includes('• JavaScript'));
  assert.ok(Core.remotiveEligible(r));
  assert.ok(!Core.remotiveEligible({ candidate_required_location: 'USA Only' }));
});
t('html: dibersihkan jadi teks polos', () => {
  const s = Core.stripHtml('<script>alert(1)</script><p>Halo&nbsp;&amp; <b>dunia</b></p>');
  assert.ok(!/</.test(s));
  assert.ok(s.includes('Halo & dunia'));
});
t('dedupe: pilih yang aktif/lebih lengkap', () => {
  const a = Core.finalizeJob({ id: 'a', title: 'Admin', company: 'PT X', city: 'Medan', status: 'ditutup' });
  const b = Core.finalizeJob({ id: 'b', title: 'ADMIN', company: 'pt x', city: 'medan', status: 'aktif' });
  const out = Core.dedupe([a, b]);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, 'b');
});

// ---------- pencocokan dengan data nyata di jobs.json ----------
const data = JSON.parse(readFileSync(join(root, 'www/data/jobs.json'), 'utf8'));
const jobs = data.jobs.map(Core.fromStatic);
const byId = Object.fromEntries(jobs.map((j) => [j.id, j]));

const adminProfile = Object.assign(Core.emptyProfile(), {
  skills: ['excel', 'Administrasi', 'komunikasi'], hobbies: ['fotografi'], desiredTitles: ['Staff Admin'],
  education: [{ level: 'SMA/SMK' }], lat: -1.2654, lng: 116.8312, city: 'Balikpapan'
});
const pp = Core.prepProfile(adminProfile);

t('cocok: profil administrasi vs lowongan admin & barista', () => {
  const admin = Core.scoreJob(pp, byId['bpn-staff-admin-luna-cosmetic']);
  const barista = Core.scoreJob(pp, byId['bpn-barista-ardent-coffee']);
  assert.ok(admin.score >= 60, 'admin harus cocok, dapat ' + admin.score);
  assert.ok(barista.score <= 20, 'barista harus rendah, dapat ' + barista.score);
  assert.ok(admin.matched.includes('Microsoft Excel'));
  assert.ok(admin.reasons.length >= 2);
});
t('cocok: urutan lowongan masuk akal', () => {
  const ranked = jobs.map((j) => ({ id: j.id, s: Core.scoreJob(pp, j).score })).sort((a, b) => b.s - a.s);
  const top = ranked.slice(0, 4).map((r) => r.id);
  assert.ok(top.some((id) => /admin/.test(id)), 'empat teratas harus memuat lowongan admin: ' + top.join(', '));
  const bottom = ranked.slice(-3).map((r) => r.id).join(' ');
  assert.ok(!/admin/.test(bottom), 'lowongan admin tidak boleh di dasar: ' + bottom);
});
t('cocok: profil kosong tidak menghasilkan skor', () => {
  assert.equal(Core.scoreJob(Core.prepProfile(Core.emptyProfile()), jobs[0]), null);
});
t('cocok: pendidikan kurang menurunkan skor', () => {
  const low = Core.prepProfile(Object.assign({}, adminProfile, { education: [{ level: 'SMP' }] }));
  const job = byId['smg-finance-summer-vet-clinic'];
  const hi = Core.prepProfile(Object.assign({}, adminProfile, { education: [{ level: 'S1' }] }));
  assert.ok(Core.scoreJob(hi, job).score >= Core.scoreJob(low, job).score);
});
t('cocok: lokasi dekat menambah skor, remote netral', () => {
  const near = Core.scoreJob(pp, byId['bpn-staff-admin-luna-cosmetic']);
  const far = Core.scoreJob(Core.prepProfile(Object.assign({}, adminProfile, { lat: -8.65, lng: 115.2167 })), byId['bpn-staff-admin-luna-cosmetic']);
  assert.ok(near.score > far.score);
});
t('profil: kelengkapan', () => {
  assert.equal(Core.profileCompleteness(Core.emptyProfile()).percent, 0);
  const full = Object.assign(Core.emptyProfile(), {
    name: 'A', birthPlace: 'B', birthDate: '2000-01-01', city: 'C', about: 'x'.repeat(30),
    education: [1], work: [1], skills: ['a', 'b', 'c'], hobbies: ['h'], desiredTitles: ['t']
  });
  assert.equal(Core.profileCompleteness(full).percent, 100);
});

console.log('\n' + passed + ' tes lulus' + (process.exitCode ? ', ADA YANG GAGAL' : '.'));
