/* Si-Loker core: skill, pencocokan profil, normalisasi sumber lowongan.
   UMD: jalan di browser/WebView (window.SLCore) dan di Node (untuk tes & skrip refresh). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cities.js'));
  else root.SLCore = factory(root.SLCities);
})(typeof self !== 'undefined' ? self : this, function (Cities) {
  'use strict';

  // ---------- util teks ----------
  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9+#.]+/g, ' ')
      .replace(/(^|\s)\.+|\.+(\s|$)/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function padded(s) { return ' ' + norm(s) + ' '; }
  function has(text, alias) { return text.indexOf(' ' + alias + ' ') > -1; }
  function uniq(a) { var seen = {}; return a.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; }); }
  function titleCase(s) {
    return String(s).trim().replace(/\s+/g, ' ').replace(/(^|\s)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); });
  }

  function decodeEntities(s) {
    return s.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#39;|&#x27;|&apos;/gi, "'")
      .replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); });
  }
  /** HTML -> teks polos. Hasilnya SELALU ditampilkan sebagai teks, tidak pernah sebagai HTML. */
  function stripHtml(html) {
    if (!html) return '';
    var s = String(html)
      .replace(/<\s*li[^>]*>/gi, '\n• ')
      .replace(/<\s*br\s*\/?>/gi, '\n')
      .replace(/<\/\s*(p|div|h[1-6]|ul|ol|tr)\s*>/gi, '\n')
      .replace(/<[^>]*>/g, '');
    s = decodeEntities(s).replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    return s;
  }

  // ---------- leksikon skill ----------
  // [nama tampil, [alias...]]  (alias dinormalisasi otomatis)
  var LEX_RAW = [
    ['Microsoft Excel', ['excel', 'ms excel', 'microsoft excel', 'spreadsheet', 'google sheets', 'vlookup', 'rumus excel']],
    ['Microsoft Word', ['ms word', 'microsoft word']],
    ['Microsoft Office', ['ms office', 'microsoft office', 'pengolah kata']],
    ['PowerPoint', ['powerpoint', 'ms powerpoint', 'power point', 'presentasi', 'presentation']],
    ['Google Workspace', ['google workspace', 'g suite', 'google docs', 'google drive']],
    ['Administrasi', ['administrasi', 'admin', 'administrative', 'tata usaha', 'clerical', 'sekretaris', 'secretary']],
    ['Pengarsipan', ['arsip', 'pengarsipan', 'kearsipan', 'filing']],
    ['Input Data', ['data entry', 'input data', 'entri data', 'entry data']],
    ['Akuntansi', ['akuntansi', 'accounting', 'pembukuan', 'bookkeeping', 'zahir', 'accurate', 'laporan keuangan']],
    ['Perpajakan', ['pajak', 'perpajakan', 'pph', 'ppn', 'tax', 'e faktur', 'efaktur']],
    ['Keuangan', ['keuangan', 'finance', 'financial', 'budgeting', 'anggaran']],
    ['Purchasing', ['purchasing', 'pengadaan', 'procurement', 'supplier']],
    ['Manajemen Stok', ['stok', 'stock', 'inventory', 'inventori', 'gudang', 'warehouse', 'stock opname']],
    ['Logistik', ['logistik', 'logistic', 'logistics', 'supply chain', 'distribusi', 'ekspedisi']],
    ['Layanan Pelanggan', ['customer service', 'layanan pelanggan', 'customer support', 'call center', 'contact center', 'frontliner', 'helpdesk', 'pelayanan pelanggan']],
    ['Kasir', ['kasir', 'cashier', 'point of sale', 'sistem pos', 'pos system', 'mesin kasir', 'sistem kasir']],
    ['Penjualan', ['sales', 'penjualan', 'sales executive', 'salesman', 'menjual']],
    ['Marketing', ['marketing', 'pemasaran', 'promosi', 'brand awareness']],
    ['Digital Marketing', ['digital marketing', 'media sosial', 'social media', 'seo', 'facebook ads', 'google ads', 'meta ads', 'tiktok ads', 'instagram', 'tiktok']],
    ['Copywriting', ['copywriting', 'copywriter', 'content writing', 'penulisan konten']],
    ['Negosiasi', ['negosiasi', 'negotiation']],
    ['Desain Grafis', ['desain grafis', 'graphic design', 'graphic designer', 'desain', 'coreldraw', 'corel']],
    ['Canva', ['canva']],
    ['Adobe Photoshop', ['photoshop', 'adobe photoshop']],
    ['Adobe Illustrator', ['illustrator', 'adobe illustrator']],
    ['Video Editing', ['video editing', 'editing video', 'edit video', 'video editor', 'capcut', 'premiere', 'premiere pro', 'final cut', 'after effects']],
    ['Fotografi', ['fotografi', 'photography', 'fotografer', 'photographer', 'lightroom', 'videografi', 'videography']],
    ['Pembuatan Konten', ['content creator', 'konten kreator', 'pembuatan konten', 'konten', 'content', 'storytelling', 'content planning']],
    ['Penulisan', ['menulis', 'penulisan', 'writing', 'penulis', 'writer', 'artikel', 'editorial']],
    ['Figma', ['figma', 'wireframe', 'wireframing', 'prototyping', 'prototype']],
    ['UI/UX', ['ui ux', 'ux', 'user interface', 'user experience', 'user research']],
    ['JavaScript', ['javascript', 'js', 'ecmascript']],
    ['TypeScript', ['typescript']],
    ['Python', ['python']],
    ['Java', ['java']],
    ['PHP', ['php']],
    ['Laravel', ['laravel']],
    ['React', ['react', 'reactjs', 'react.js', 'react native']],
    ['Node.js', ['node.js', 'nodejs', 'node js']],
    ['SQL', ['sql', 'mysql', 'postgresql', 'database', 'basis data']],
    ['Flutter', ['flutter']],
    ['Kotlin', ['kotlin']],
    ['Android', ['android']],
    ['Git', ['git', 'github']],
    ['HTML & CSS', ['html', 'css', 'html5', 'css3', 'tailwind']],
    ['Jaringan Komputer', ['jaringan komputer', 'networking', 'mikrotik', 'cisco', 'tcp ip']],
    ['IT Support', ['it support', 'troubleshooting', 'teknisi komputer', 'perbaikan komputer']],
    ['Analisis Data', ['analisis data', 'data analysis', 'data analyst', 'power bi', 'tableau', 'analytics', 'looker', 'statistik', 'statistics']],
    ['Barista', ['barista', 'kopi', 'coffee', 'latte art']],
    ['Memasak', ['memasak', 'masak', 'chef', 'cook', 'koki', 'kitchen', 'dapur', 'wok', 'bakery', 'baking', 'pastry']],
    ['Layanan Tamu', ['hospitality', 'perhotelan', 'guest service', 'front office', 'resepsionis', 'receptionist', 'housekeeping']],
    ['Kepemimpinan', ['kepemimpinan', 'leadership', 'leader', 'supervisor', 'team leader', 'memimpin', 'manajer', 'manager', 'manajemen tim']],
    ['Komunikasi', ['komunikasi', 'komunikatif', 'communication', 'interpersonal', 'public speaking']],
    ['Kerja Sama Tim', ['kerja sama tim', 'kerjasama tim', 'teamwork', 'team work', 'bekerja dalam tim', 'kerja tim', 'team player']],
    ['Ketelitian', ['teliti', 'ketelitian', 'detail oriented', 'detail', 'rapi', 'akurat']],
    ['Manajemen Waktu', ['manajemen waktu', 'time management', 'deadline', 'tenggat']],
    ['Problem Solving', ['problem solving', 'pemecahan masalah', 'analitis', 'analytical', 'critical thinking']],
    ['Bahasa Inggris', ['bahasa inggris', 'english', 'inggris', 'toefl', 'ielts']],
    ['Bahasa Mandarin', ['bahasa mandarin', 'mandarin', 'chinese', 'hsk']],
    ['Manajemen Proyek', ['manajemen proyek', 'project management', 'scrum', 'agile', 'project manager']],
    ['SDM', ['hrd', 'hr', 'human resources', 'rekrutmen', 'recruitment', 'recruiter', 'payroll', 'sdm']],
    ['Mengemudi', ['mengemudi', 'driver', 'sopir', 'supir', 'sim a', 'sim c']],
    ['Keamanan', ['security', 'satpam', 'keamanan', 'penjagaan', 'patroli']],
    ['Pengajaran', ['mengajar', 'guru', 'teaching', 'tutor', 'pengajar', 'instruktur', 'dosen', 'pendidik']],
    ['Teknisi', ['teknisi', 'technician', 'maintenance', 'mekanik', 'instalasi', 'elektrik']],
    ['Properti', ['properti', 'property', 'real estate', 'leasing']],
    ['Perawatan Kesehatan', ['perawat', 'nurse', 'keperawatan', 'kesehatan', 'medis', 'apoteker', 'bidan', 'farmasi']],
    ['Penjualan Ritel', ['retail', 'ritel', 'merchandising', 'spg', 'spb']]
  ];

  var LEX = LEX_RAW.map(function (r) {
    return { name: r[0], aliases: uniq([norm(r[0])].concat(r[1].map(norm))) };
  });
  var LEX_BY_NAME = {};
  LEX.forEach(function (e) { LEX_BY_NAME[e.name] = e; });

  /** Ubah teks bebas dari pengguna jadi skill baku bila dikenali. */
  function canonSkill(input) {
    var raw = String(input || '').trim();
    if (!raw) return null;
    var n = norm(raw), i, j;
    for (i = 0; i < LEX.length; i++) if (LEX[i].aliases.indexOf(n) > -1) return { name: LEX[i].name, aliases: LEX[i].aliases, custom: false };
    var p = ' ' + n + ' ', best = null, bestLen = 0;
    for (i = 0; i < LEX.length; i++) {
      for (j = 0; j < LEX[i].aliases.length; j++) {
        var a = LEX[i].aliases[j];
        if (a.length > bestLen && has(p, a)) { best = LEX[i]; bestLen = a.length; }
      }
    }
    if (best && bestLen >= 4) return { name: best.name, aliases: best.aliases, custom: false };
    var nm = titleCase(raw);
    return { name: nm, aliases: [n], custom: true };
  }

  /** Cari skill yang disebut di sebuah teks. Urut menurut kemunculan pertama. */
  function extractSkills(text, max) {
    var t = padded(text), found = [];
    LEX.forEach(function (e) {
      var first = -1;
      e.aliases.forEach(function (a) {
        var idx = t.indexOf(' ' + a + ' ');
        if (idx > -1 && (first === -1 || idx < first)) first = idx;
      });
      if (first > -1) found.push({ name: e.name, at: first });
    });
    found.sort(function (a, b) { return a.at - b.at; });
    var names = found.map(function (f) { return f.name; });
    return max ? names.slice(0, max) : names;
  }

  // ---------- pendidikan & pengalaman ----------
  var EDU_RANK = { 'SD': 1, 'SMP': 2, 'SMA/SMK': 3, 'D1': 3.4, 'D2': 3.6, 'D3': 4, 'D4': 5, 'S1': 5, 'S2': 6, 'S3': 7 };
  var EDU_LEVELS = ['SD', 'SMP', 'SMA/SMK', 'D1', 'D2', 'D3', 'D4', 'S1', 'S2', 'S3'];

  /** Jenjang minimal yang tersirat dari teks lowongan; null bila tidak disebut. */
  function eduRankFromText(text) {
    var t = padded(text), ranks = [];
    [['smp', 2], ['sma', 3], ['smk', 3], ['smu', 3], ['slta', 3], ['sederajat', 3], ['d1', 3.4], ['d2', 3.6], ['d3', 4], ['d4', 5],
      ['s1', 5], ['sarjana', 5], ['bachelor', 5], ['s2', 6], ['magister', 6], ['master', 6], ['s3', 7], ['doktor', 7]]
      .forEach(function (p) { if (has(t, p[0])) ranks.push(p[1]); });
    return ranks.length ? Math.min.apply(null, ranks) : null;
  }

  /** Tahun pengalaman yang diminta; null bila tidak jelas. */
  function expYearsFromText(text) {
    var s = String(text || '').toLowerCase();
    var m = s.match(/(\d+)\s*(?:-\s*\d+\s*)?(?:tahun|thn|years?|yrs?)/);
    if (m) return parseInt(m[1], 10);
    if (/tidak wajib|tanpa pengalaman|tidak perlu pengalaman|fresh|no experience|belum berpengalaman/.test(s)) return 0;
    return null;
  }

  function yearsOfExperience(work, nowYear) {
    var y = nowYear || new Date().getFullYear(), total = 0;
    (work || []).forEach(function (w) {
      var s = parseInt(w.startYear, 10);
      if (!s) return;
      var e = w.current ? y : (parseInt(w.endYear, 10) || y);
      total += Math.max(0, e - s);
    });
    return Math.min(total, 40);
  }

  function ageFrom(dateStr, now) {
    if (!dateStr) return null;
    var d = new Date(dateStr + 'T00:00:00');
    if (isNaN(d)) return null;
    var n = now || new Date();
    var age = n.getFullYear() - d.getFullYear();
    var m = n.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && n.getDate() < d.getDate())) age--;
    return age >= 0 && age < 120 ? age : null;
  }

  // ---------- waktu & uang ----------
  function timeAgo(iso, now) {
    if (!iso) return '';
    var t = Date.parse(iso.length <= 10 ? iso + 'T00:00:00' : iso);
    if (isNaN(t)) return '';
    var diff = ((now ? +now : Date.now()) - t) / 1000;
    if (diff < 0) diff = 0;
    if (diff < 3600) return diff < 120 ? 'Baru saja' : Math.floor(diff / 60) + ' menit lalu';
    if (diff < 86400) return Math.floor(diff / 3600) + ' jam lalu';
    if (diff < 86400 * 30) return Math.floor(diff / 86400) + ' hari lalu';
    if (diff < 86400 * 365) return Math.floor(diff / (86400 * 30)) + ' bulan lalu';
    return Math.floor(diff / (86400 * 365)) + ' tahun lalu';
  }

  function thousands(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function fmtMoney(cur, n) {
    cur = String(cur || '').toUpperCase();
    if (cur === 'IDR' || cur === 'RP' || !cur) return 'Rp ' + thousands(n);
    return cur + ' ' + thousands(n);
  }
  var PERIOD = { HOUR: '/jam', DAY: '/hari', WEEK: '/minggu', MONTH: '/bulan', YEAR: '/tahun' };
  function fmtSalary(min, max, cur, period) {
    min = Number(min) || 0; max = Number(max) || 0;
    if (!min && !max) return '';
    var per = PERIOD[String(period || '').toUpperCase()] || '';
    var body = (min && max && min !== max) ? fmtMoney(cur, min) + ' - ' + fmtMoney(cur, max) : fmtMoney(cur, max || min);
    return body + (per ? ' ' + per : '');
  }

  function mapType(t) {
    var s = String(t || '').toLowerCase();
    if (!s) return 'Tidak dicantumkan';
    if (/part/.test(s)) return 'Part-time';
    if (/intern|magang/.test(s)) return 'Magang';
    if (/freelance|lepas/.test(s)) return 'Freelance';
    if (/contract|kontrak|temporary|temp|sementara/.test(s)) return 'Kontrak';
    if (/full|penuh|tetap|permanen/.test(s)) return 'Full-time';
    return 'Tidak dicantumkan';
  }

  // ---------- kategori ----------
  var CAT_RULES = [
    ['Teknologi', /\b(developer|programmer|software|engineer|devops|frontend|backend|full ?stack|data (analyst|scientist|engineer)|it support|network engineer|react|python|laravel|flutter|qa|tester|ui ?\/? ?ux|web)\b/i],
    ['Kreatif & Konten', /(content|konten|designer|desain|graphic|video|editor|copywriter|fotograf|animator|illustrator|social media)/i],
    ['Perbankan & Keuangan', /(akuntan|accounting|finance|keuangan|pajak|tax|bank|teller|auditor|kredit|payroll)/i],
    ['Penjualan & Marketing', /(sales|marketing|pemasaran|penjualan|business development|account executive|seo)/i],
    ['Layanan Pelanggan', /(customer service|customer support|call center|frontliner|helpdesk|layanan pelanggan)/i],
    ['F&B', /(barista|chef|cook|koki|kitchen|dapur|waiter|pramusaji|kasir|restoran|resto|bakery|cafe|kafe|f&b|food)/i],
    ['Keamanan & Perhotelan', /(security|satpam|hotel|housekeeping|front office|receptionist|resepsionis)/i],
    ['Pendidikan', /(guru|teacher|dosen|tutor|pengajar|instruktur|sekolah)/i],
    ['Purchasing & Logistik', /(purchasing|procurement|logistic|logistik|gudang|warehouse|driver|supply chain|kurir|courier)/i],
    ['Properti', /(property|properti|real estate|leasing)/i],
    ['Kesehatan', /(perawat|nurse|dokter|apoteker|bidan|medical|kesehatan)/i],
    ['Teknik & Produksi', /(teknisi|technician|mekanik|operator|produksi|maintenance|welder|electrician)/i],
    ['SDM', /(hrd|\bhr\b|human resources|recruiter|rekrut)/i],
    ['Administrasi', /(admin|administrasi|staff|staf|sekretaris|secretary|data entry|clerk)/i]
  ];
  function guessCategory(title, text) {
    var i;
    for (i = 0; i < CAT_RULES.length; i++) if (CAT_RULES[i][1].test(title || '')) return CAT_RULES[i][0];
    var body = String(text || '').slice(0, 800);
    for (i = 0; i < CAT_RULES.length; i++) if (CAT_RULES[i][1].test(body)) return CAT_RULES[i][0];
    return 'Lainnya';
  }

  // ---------- normalisasi lowongan ----------
  var JOB_DEFAULTS = {
    category: '', city: '', province: '', lat: null, lng: null, location_precision: 'kota', address: null,
    salary: 'Tidak dicantumkan', type: 'Tidak dicantumkan', work_mode: 'WFO', hours: '',
    education: '', experience: '', requirements: [], tasks: [], benefits: [], description: '', skills: [],
    posted: '', posted_at: '', posted_approx: false, source: '', url: '', status: 'aktif', checked: '', logo: ''
  };

  function today() { return new Date().toISOString().slice(0, 10); }

  /** Lengkapi default, turunkan skill & kategori. */
  function finalizeJob(j) {
    var o = {}, k;
    for (k in JOB_DEFAULTS) o[k] = JOB_DEFAULTS[k];
    for (k in j) if (j[k] !== undefined && j[k] !== null) o[k] = j[k];
    if (j.lat === null || j.lat === undefined) o.lat = null;
    if (j.lng === null || j.lng === undefined) o.lng = null;
    ['requirements', 'tasks', 'benefits', 'skills'].forEach(function (f) { if (!Array.isArray(o[f])) o[f] = []; });
    o.description = String(o.description || '').slice(0, 6000);
    var body = [o.title, o.requirements.join(' '), o.tasks.join(' '), o.description].join(' ');
    if (!o.skills.length) o.skills = extractSkills(body, 8);
    if (!o.category) o.category = guessCategory(o.title, body);
    if (!o.checked) o.checked = today();
    if (!o.posted && o.posted_at) o.posted = String(o.posted_at).slice(0, 10);
    if (o.lat === null && !(o.work_mode === 'Remote')) {
      var c = Cities.findInText([o.city, o.province, o.address].join(' '));
      if (c) { o.lat = c.lat; o.lng = c.lng; if (!o.city) o.city = c.name; if (!o.province) o.province = c.province; o.location_precision = 'kota'; }
    }
    return o;
  }

  function fromStatic(r) { return finalizeJob(r); }

  function fromJooble(r) {
    var loc = String(r.location || '');
    var city = Cities.findInText(loc);
    var type = mapType(r.type);
    var desc = stripHtml(r.snippet);
    var remote = /remote|work from home|wfh|jarak jauh/i.test(loc + ' ' + r.title);
    return finalizeJob({
      id: 'jooble-' + r.id,
      title: stripHtml(r.title) || 'Tanpa judul',
      company: stripHtml(r.company) || 'Perusahaan tidak dicantumkan',
      city: city ? city.name : loc.split(',')[0].trim(),
      province: city ? city.province : '',
      lat: city ? city.lat : null, lng: city ? city.lng : null,
      location_precision: 'kota',
      salary: stripHtml(r.salary) || 'Tidak dicantumkan',
      type: type, work_mode: remote ? 'Remote' : 'WFO',
      description: desc,
      posted_at: r.updated ? String(r.updated).replace(/(\.\d{3})\d+$/, '$1') : '',
      posted_approx: true,
      source: 'Jooble' + (r.source ? ' · ' + r.source : ''),
      url: r.link || ''
    });
  }

  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : null; }

  function fromJSearch(r) {
    var hl = r.job_highlights || {};
    var locText = [r.job_city, r.job_state, r.job_location].filter(Boolean).join(' ');
    var city = Cities.findInText(locText);
    var lat = num(r.job_latitude), lng = num(r.job_longitude), precise = lat !== null && lng !== null;
    if (!precise && city) { lat = city.lat; lng = city.lng; }
    var types = r.job_employment_types || (r.job_employment_type ? [r.job_employment_type] : []);
    var remote = !!r.job_is_remote;
    var apply = r.job_apply_link || (r.apply_options && r.apply_options[0] && r.apply_options[0].apply_link) || r.job_google_link || '';
    var pub = r.job_publisher ? ' · ' + r.job_publisher : '';
    return finalizeJob({
      id: 'jsearch-' + (r.job_id || (r.employer_name + r.job_title)).toString().slice(0, 80),
      title: r.job_title || 'Tanpa judul',
      company: r.employer_name || 'Perusahaan tidak dicantumkan',
      city: remote && !city ? 'Remote' : (city ? city.name : (r.job_city || '')),
      province: city ? city.province : (r.job_state || ''),
      lat: remote && !precise ? null : lat, lng: remote && !precise ? null : lng,
      location_precision: precise ? 'alamat' : 'kota',
      salary: fmtSalary(r.job_min_salary, r.job_max_salary, r.job_salary_currency, r.job_salary_period) || 'Tidak dicantumkan',
      type: mapType(types[0]), work_mode: remote ? 'Remote' : 'WFO',
      description: String(r.job_description || ''),
      requirements: Array.isArray(hl.Qualifications) ? hl.Qualifications.slice(0, 12) : [],
      tasks: Array.isArray(hl.Responsibilities) ? hl.Responsibilities.slice(0, 12) : [],
      benefits: Array.isArray(hl.Benefits) ? hl.Benefits.slice(0, 10) : [],
      posted_at: r.job_posted_at_datetime_utc || '',
      source: 'JSearch' + pub,
      url: apply, logo: /^https:\/\//.test(r.employer_logo || '') ? r.employer_logo : ''
    });
  }

  var REMOTIVE_OK = /worldwide|anywhere|asia|apac|indonesia|global|southeast|remote$|^$/i;
  function remotiveEligible(r) { return REMOTIVE_OK.test(String(r.candidate_required_location || '').trim()); }

  var REMOTIVE_CAT = {
    'software development': 'Teknologi', 'devops / sysadmin': 'Teknologi', 'data': 'Teknologi', 'qa': 'Teknologi',
    'design': 'Kreatif & Konten', 'marketing': 'Penjualan & Marketing', 'sales / business': 'Penjualan & Marketing',
    'customer service': 'Layanan Pelanggan', 'finance / legal': 'Perbankan & Keuangan', 'human resources': 'SDM',
    'writing': 'Kreatif & Konten', 'product': 'Teknologi'
  };

  function fromRemotive(r) {
    var desc = stripHtml(r.description);
    var cat = REMOTIVE_CAT[String(r.category || '').toLowerCase()] || '';
    return finalizeJob({
      id: 'remotive-' + r.id,
      title: r.title || 'Tanpa judul',
      company: r.company_name || 'Perusahaan tidak dicantumkan',
      category: cat,
      city: 'Remote', province: String(r.candidate_required_location || 'Seluruh dunia'),
      lat: null, lng: null,
      salary: r.salary ? String(r.salary) : 'Tidak dicantumkan',
      type: mapType(r.job_type), work_mode: 'Remote',
      description: desc,
      posted_at: r.publication_date ? String(r.publication_date).replace(/Z?$/, 'Z') : '',
      source: 'Remotive',
      url: r.url || '', logo: /^https:\/\//.test(r.company_logo || '') ? r.company_logo : ''
    });
  }

  function dedupe(jobs) {
    var map = {};
    jobs.forEach(function (j) {
      var key = norm(j.title) + '|' + norm(j.company) + '|' + norm(j.city);
      var cur = map[key];
      if (!cur) { map[key] = j; return; }
      // utamakan yang aktif, lalu yang datanya lebih lengkap
      var richer = (j.description || '').length + j.requirements.length * 50;
      var curRich = (cur.description || '').length + cur.requirements.length * 50;
      if ((cur.status !== 'aktif' && j.status === 'aktif') || (cur.status === j.status && richer > curRich)) map[key] = j;
    });
    return Object.keys(map).map(function (k) { return map[k]; });
  }

  // ---------- profil ----------
  function emptyProfile() {
    return {
      version: 1, name: '', birthPlace: '', birthDate: '', gender: '', phone: '', email: '',
      city: '', lat: null, lng: null, about: '',
      education: [], work: [], skills: [], hobbies: [], desiredTitles: [],
      prefs: { types: [], remote: false }
    };
  }

  function profileCompleteness(p) {
    var checks = [
      ['Nama lengkap', !!p.name],
      ['Tempat & tanggal lahir', !!(p.birthPlace && p.birthDate)],
      ['Kota domisili', !!p.city],
      ['Ringkasan diri', (p.about || '').length >= 20],
      ['Riwayat pendidikan', p.education.length > 0],
      ['Riwayat kerja', p.work.length > 0],
      ['Minimal 3 keahlian', p.skills.length >= 3],
      ['Hobi', p.hobbies.length > 0],
      ['Posisi yang diincar', p.desiredTitles.length > 0]
    ];
    var done = checks.filter(function (c) { return c[1]; }).length;
    return { percent: Math.round(done / checks.length * 100), missing: checks.filter(function (c) { return !c[1]; }).map(function (c) { return c[0]; }) };
  }

  function titleTokens(s) {
    var STOP = { dan: 1, di: 1, yang: 1, untuk: 1, atau: 1, dengan: 1, staff: 1, staf: 1, the: 1, of: 1, and: 1, for: 1, jr: 1, sr: 1, junior: 1, senior: 1 };
    return norm(s).split(' ').filter(function (w) { return w.length >= 3 && !STOP[w]; });
  }
  function titleOverlap(phrases, jobTitle) {
    var jt = titleTokens(jobTitle), best = 0;
    if (!jt.length) return 0;
    phrases.forEach(function (ph) {
      var t = titleTokens(ph);
      if (!t.length) return;
      var hit = t.filter(function (w) {
        return jt.some(function (x) { return x === w || (w.length >= 5 && (x.indexOf(w) === 0 || w.indexOf(x) === 0 && x.length >= 5)); });
      }).length;
      best = Math.max(best, hit / t.length);
    });
    return best;
  }

  /** Siapkan profil untuk penilaian (hitung sekali, pakai untuk banyak lowongan). */
  function prepProfile(p) {
    p = p || emptyProfile();
    var skills = [], seen = {};
    (p.skills || []).forEach(function (s) {
      var c = canonSkill(s);
      if (c && !seen[c.name]) { seen[c.name] = 1; skills.push(c); }
    });
    var hobbies = [];
    (p.hobbies || []).forEach(function (s) {
      var c = canonSkill(s);
      if (c && !seen[c.name]) { seen[c.name] = 1; hobbies.push(c); }
    });
    var eduRank = 0;
    (p.education || []).forEach(function (e) { eduRank = Math.max(eduRank, EDU_RANK[e.level] || 0); });
    var past = (p.work || []).map(function (w) { return w.title; }).filter(Boolean);
    var desired = (p.desiredTitles || []).filter(Boolean);
    return {
      skills: skills, hobbies: hobbies, desired: desired, past: past, eduRank: eduRank,
      years: yearsOfExperience(p.work), lat: p.lat, lng: p.lng,
      prefs: p.prefs || { types: [], remote: false },
      hasSignal: !!(skills.length || desired.length || past.length)
    };
  }

  var JOBTEXT = typeof WeakMap === 'function' ? new WeakMap() : null;
  function jobText(job) {
    var c = JOBTEXT && JOBTEXT.get(job);
    if (c) return c;
    c = {
      title: padded(job.title),
      text: padded([job.title, (job.skills || []).join(' '), (job.requirements || []).join(' '), (job.tasks || []).join(' '), job.description].join(' '))
    };
    if (JOBTEXT) JOBTEXT.set(job, c);
    return c;
  }

  function scoreJob(pp, job, userLoc) {
    if (!pp || !pp.hasSignal) return null;
    var jt = jobText(job), matched = [], hobbyHits = [], weight = 0, reasons = [];

    pp.skills.forEach(function (s) {
      var inTitle = s.aliases.some(function (a) { return has(jt.title, a); });
      var inTags = (job.skills || []).indexOf(s.name) > -1;
      var inText = !inTitle && !inTags && s.aliases.some(function (a) { return has(jt.text, a); });
      var hit = (inTitle || inTags) ? 1 : (inText ? 0.8 : 0);
      if (hit) { matched.push(s.name); weight += hit; }
    });
    pp.hobbies.forEach(function (h) {
      if (h.aliases.some(function (a) { return has(jt.text, a); })) { hobbyHits.push(h.name); weight += 0.5; }
    });

    var denom = job.skills && job.skills.length ? Math.min(5, Math.max(2, job.skills.length)) : 3;
    var skillPart = Math.min(1, weight / denom);

    var tOver = Math.max(titleOverlap(pp.desired, job.title), 0.7 * titleOverlap(pp.past, job.title));
    var titlePart = Math.min(1, tOver);

    var jobEdu = eduRankFromText(job.education), eduPart;
    if (jobEdu === null) eduPart = 0.6; else if (!pp.eduRank) eduPart = 0.5; else eduPart = pp.eduRank >= jobEdu ? 1 : 0.2;

    var jobExp = expYearsFromText(job.experience), expPart;
    if (jobExp === null) expPart = 0.6; else if (pp.years >= jobExp) expPart = 1; else expPart = jobExp - pp.years <= 1 ? 0.6 : 0.3;

    var locPart = 0.5, km = null;
    var here = userLoc && userLoc.lat != null ? userLoc : (pp.lat != null ? { lat: pp.lat, lng: pp.lng } : null);
    if (job.work_mode === 'Remote') locPart = pp.prefs.remote ? 1 : 0.6;
    else if (here && job.lat != null) {
      km = Cities.haversine(here, { lat: job.lat, lng: job.lng });
      locPart = km <= 15 ? 1 : km <= 50 ? 0.8 : km <= 150 ? 0.4 : 0;
    }

    var typePart = 0.7, types = pp.prefs.types || [];
    if (types.length) typePart = types.indexOf(job.type) > -1 ? 1 : 0.4;

    var score = 100 * (0.50 * skillPart + 0.15 * titlePart + 0.13 * locPart + 0.08 * eduPart + 0.08 * expPart + 0.06 * typePart);
    if (skillPart === 0 && titlePart === 0) score = Math.min(score, 15);
    score = Math.round(Math.max(0, Math.min(100, score)));

    if (matched.length) reasons.push('Keahlian cocok: ' + matched.slice(0, 4).join(', '));
    if (titlePart >= 0.5) reasons.push('Posisi sejalan dengan yang kamu incar');
    if (hobbyHits.length) reasons.push('Hobi sejalan: ' + hobbyHits.slice(0, 2).join(', '));
    if (jobEdu !== null && pp.eduRank >= jobEdu) reasons.push('Pendidikan memenuhi syarat');
    if (jobExp !== null && pp.years >= jobExp && jobExp > 0) reasons.push('Pengalaman memenuhi syarat');
    if (job.work_mode === 'Remote') reasons.push('Bisa dikerjakan dari mana saja');
    else if (km !== null && km <= 15) reasons.push('Dekat dengan lokasimu');

    var have = {};
    pp.skills.forEach(function (s) { have[s.name] = 1; });
    var missing = (job.skills || []).filter(function (s) { return !have[s]; }).slice(0, 4);

    return { score: score, matched: matched, hobbies: hobbyHits, missing: missing, reasons: reasons, km: km };
  }

  function matchLabel(score) {
    if (score >= 75) return 'Sangat cocok';
    if (score >= 55) return 'Cocok';
    if (score >= 35) return 'Cukup cocok';
    return 'Kurang cocok';
  }

  return {
    norm: norm, stripHtml: stripHtml, uniq: uniq, titleCase: titleCase,
    LEX: LEX, canonSkill: canonSkill, extractSkills: extractSkills,
    EDU_LEVELS: EDU_LEVELS, EDU_RANK: EDU_RANK, eduRankFromText: eduRankFromText, expYearsFromText: expYearsFromText,
    yearsOfExperience: yearsOfExperience, ageFrom: ageFrom, timeAgo: timeAgo, fmtSalary: fmtSalary, mapType: mapType,
    guessCategory: guessCategory, finalizeJob: finalizeJob, fromStatic: fromStatic, fromJooble: fromJooble,
    fromJSearch: fromJSearch, fromRemotive: fromRemotive, remotiveEligible: remotiveEligible, dedupe: dedupe,
    emptyProfile: emptyProfile, profileCompleteness: profileCompleteness, prepProfile: prepProfile,
    scoreJob: scoreJob, matchLabel: matchLabel, haversine: Cities.haversine
  };
});
