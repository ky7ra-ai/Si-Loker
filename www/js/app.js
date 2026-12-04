/* Si-Loker: logika utama aplikasi (beranda, peta, cocok untukmu, tersimpan, detail, lokasi/GPS, sumber online). */
(function (root) {
  'use strict';
  var Core = root.SLCore, Cities = root.SLCities, N = root.SLNative, Src = root.SLSources, UI = root.SLUI;
  var ic = UI.ic, esc = UI.esc, $ = UI.$, $$ = UI.$$;
  var doc = root.document;

  var TYPES = ['Full-time', 'Part-time', 'Kontrak', 'Magang', 'Freelance'];
  var POPULAR = ['Jakarta', 'Surabaya', 'Bandung', 'Medan', 'Semarang', 'Yogyakarta', 'Makassar', 'Denpasar', 'Palembang', 'Malang', 'Batam', 'Balikpapan'];
  var LOGO_COLORS = ['#0a84ff', '#7a5af8', '#0e9384', '#e04f5f', '#f79009', '#2e90fa', '#9e77ed', '#16b364'];
  var PAGE = 30;

  var S = {
    profile: Core.emptyProfile(), settings: { remotive: true, jsearchKey: '', joobleKey: '' },
    saved: [], loc: null, onboarded: false, dismiss: {},
    base: [], baseLoaded: false, baseFrom: '', baseMeta: {}, online: [], statuses: [],
    all: [], byId: {}, pp: null,
    tab: 'home', query: '', serverQ: '', cat: 'Semua', limit: PAGE,
    filters: { type: '', mode: '', radius: 0, sort: 'rekomendasi' },
    ticket: 0, loading: false, locating: false, awaitingGps: false,
    map: null, mapFailed: false, cluster: null, markers: {}, meMarker: null, mapList: [], sel: '', focusId: '', progScroll: 0
  };

  // ---------- penyimpanan ----------
  var KEY = { profile: 'siloker.profile', settings: 'siloker.settings', saved: 'siloker.saved', loc: 'siloker.loc', onboarded: 'siloker.onboarded', dismiss: 'siloker.dismiss' };
  function load(k) { return N.store.get(KEY[k]).then(function (v) { try { return v ? JSON.parse(v) : null; } catch (e) { return null; } }); }
  function persist(k, v) {
    return N.store.set(KEY[k], JSON.stringify(v, function (key, val) { return key.charAt(0) === '_' ? undefined : val; }));
  }
  function later(fn) { setTimeout(fn, 300); } // beri waktu animasi tutup & riwayat peramban sebelum membuka layar berikutnya

  // ---------- util ----------
  function kmTxt(km) { return km < 1 ? '<1 km' : km < 10 ? km.toFixed(1).replace('.', ',') + ' km' : Math.round(km) + ' km'; }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function initial(s) { var m = String(s || '').trim().match(/[A-Za-z0-9]/); return m ? m[0].toUpperCase() : '?'; }
  function logo(j) {
    var ini = initial(j.company), bg = LOGO_COLORS[hash(j.company || '') % LOGO_COLORS.length];
    var inner = /^https:\/\//.test(j.logo || '') ? '<img class="logo-img" src="' + esc(j.logo) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-i="' + esc(ini) + '">' : esc(ini);
    return '<div class="logo" style="background:' + bg + '">' + inner + '</div>';
  }
  function ts(j) { return Date.parse(j.posted_at || j.posted || '') || 0; }
  function salaryOk(j) { return j.salary && j.salary !== 'Tidak dicantumkan'; }
  function where(j) {
    if (j.work_mode === 'Remote') return 'Remote' + (j.city && !/^remote$/i.test(j.city) ? ' · ' + j.city : '');
    return [j.city, j.province].filter(Boolean).join(', ') || 'Lokasi tidak dicantumkan';
  }
  function isSaved(id) { return S.saved.some(function (s) { return s.id === id; }); }
  function hasKey() { return !!(S.settings.jsearchKey || S.settings.joobleKey); }
  function hay(j) {
    if (!j._h) j._h = Core.norm([j.title, j.company, j.city, j.province, j.category, j.type, (j.skills || []).join(' ')].join(' '));
    return j._h;
  }
  function timeout(p, ms) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { rej(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
    });
  }

  // ---------- data gabungan & penilaian ----------
  function deco(j) {
    j._m = S.pp && S.pp.hasSignal ? Core.scoreJob(S.pp, j, S.loc) : null;
    j._km = S.loc && j.lat != null ? Cities.haversine(S.loc, { lat: j.lat, lng: j.lng }) : null;
  }
  function rebuild() {
    S.pp = Core.prepProfile(S.profile);
    var all = Core.dedupe(S.base.concat(S.online));
    S.byId = {};
    all.forEach(function (j) { deco(j); S.byId[j.id] = j; });
    S.saved.forEach(function (sj) { if (!S.byId[sj.id]) { deco(sj); S.byId[sj.id] = sj; } });
    S.all = all;
  }

  function sorter(mode) {
    var nearFirst = function (a, b) {
      var ka = a._km == null ? 1e9 : a._km, kb = b._km == null ? 1e9 : b._km;
      return ka - kb || ts(b) - ts(a);
    };
    if (mode === 'terbaru') return function (a, b) { return ts(b) - ts(a); };
    if (mode === 'terdekat') return nearFirst;
    if (S.pp && S.pp.hasSignal) return function (a, b) { return (b._m ? b._m.score : -1) - (a._m ? a._m.score : -1) || nearFirst(a, b); };
    return nearFirst;
  }

  function visible(useQuery, sortMode) {
    var qt = useQuery ? Core.norm(S.query).split(' ').filter(Boolean) : [], f = S.filters;
    return S.all.filter(function (j) {
      if (j.status === 'ditutup') return false;
      if (useQuery && S.cat !== 'Semua' && j.category !== S.cat) return false;
      if (f.type && j.type !== f.type) return false;
      if (f.mode === 'Remote' && j.work_mode !== 'Remote') return false;
      if (f.mode === 'Di tempat' && j.work_mode === 'Remote') return false;
      if (f.radius && j.work_mode !== 'Remote' && (j._km == null || j._km > f.radius)) return false;
      if (qt.length) { var h = hay(j); for (var i = 0; i < qt.length; i++) if (h.indexOf(qt[i]) < 0) return false; }
      return true;
    }).sort(sorter(sortMode || f.sort));
  }

  function filtersActive() { var f = S.filters; return !!(f.type || f.mode || f.radius || f.sort !== 'rekomendasi'); }

  // ---------- komponen tampilan ----------
  function matchBadge(j) {
    if (!j._m) return '';
    var s = j._m.score, c = s >= 70 ? 'm-hi' : s >= 45 ? 'm-mid' : 'm-lo';
    return '<span class="mbadge ' + c + '">' + s + '% cocok</span>';
  }

  function pillsFor(j, n) {
    var mine = {};
    if (j._m) j._m.matched.forEach(function (x) { mine[x] = 1; });
    var out = (j.skills || []).slice(0, n).map(function (s) { return '<span class="pill' + (mine[s] ? ' ok' : '') + '">' + esc(s) + '</span>'; });
    if (j.work_mode === 'Remote') out.push('<span class="pill soft">Remote</span>');
    else if (j.type && j.type !== 'Tidak dicantumkan') out.push('<span class="pill soft">' + esc(j.type) + '</span>');
    return out.join('');
  }

  function jcard(j) {
    var closed = j.status === 'ditutup';
    var when = Core.timeAgo(j.posted_at || j.posted);
    return '<article class="jcard' + (closed ? ' off' : '') + '" data-act="open" data-id="' + esc(j.id) + '">' +
      '<div class="jc-top">' + logo(j) + '<div class="jc-main"><div class="jc-co">' + esc(j.company) + '</div><h3>' + esc(j.title) + '</h3></div>' +
      '<button class="bm' + (isSaved(j.id) ? ' on' : '') + '" data-act="save" data-id="' + esc(j.id) + '" aria-label="Simpan">' + ic('bookmark', 22) + '</button></div>' +
      (salaryOk(j) ? '<div class="jc-salary">' + esc(j.salary) + '</div>' : '') +
      '<div class="pills">' + pillsFor(j, 3) + (closed ? '<span class="tagoff">Ditutup</span>' : '') + '</div>' +
      '<div class="jc-foot"><div class="jc-meta"><div>' + ic('pin') + esc(where(j)) + (j._km != null ? ' · ' + kmTxt(j._km) : '') + '</div>' +
      (when ? '<div>' + ic('clock') + esc(when) + '</div>' : '') + '</div>' +
      (j._m ? matchBadge(j) : '') +
      '<button class="btn-apply" data-act="apply" data-id="' + esc(j.id) + '">Lamar</button></div></article>';
  }

  function hero(j) {
    return '<div class="hero" data-act="open" data-id="' + esc(j.id) + '"><div class="hero-top">' + logo(j) +
      '<div style="min-width:0"><div class="hero-co">' + esc(j.company) + '</div><h3>' + esc(j.title) + '</h3></div>' +
      (j._m ? '<span class="hero-match">' + j._m.score + '%</span>' : '') + '</div>' +
      '<div class="hero-pills">' + (j.skills || []).slice(0, 2).map(function (s) { return '<span>' + esc(s) + '</span>'; }).join('') +
      '<span>' + esc(j.work_mode === 'Remote' ? 'Remote' : (j.city || j.type)) + '</span></div>' +
      '<div class="hero-salary">' + (salaryOk(j) ? esc(j.salary) : '<small>Gaji tidak dicantumkan</small>') + '</div>' +
      '<span class="hero-view">Lihat ' + ic('right', 16) + '</span></div>';
  }

  function banner(cls, icon, title, text, act, extra) {
    return '<div class="banner ' + cls + '" data-act="' + act + '"><span class="bi">' + ic(icon, 20) + '</span><div><b>' + esc(title) + '</b>' + esc(text) + '</div>' + (extra || '') + '</div>';
  }

  function sec(title, right) { return '<div class="sec"><h2>' + esc(title) + '</h2>' + (right || '') + '</div>'; }

  function srcLine() {
    var parts = [];
    if (S.baseLoaded) parts.push('Bawaan ' + S.base.filter(function (j) { return j.status !== 'ditutup'; }).length);
    S.statuses.forEach(function (s) {
      if (s.state === 'off') return;
      parts.push(s.state === 'error' ? s.name + ': ' + s.message : s.name + ' ' + s.count);
    });
    return parts.length ? '<div class="srcline">Sumber: ' + esc(parts.join(' · ')) + '</div>' : '';
  }

  // ---------- Beranda ----------
  function renderChips() {
    var counts = {};
    S.all.forEach(function (j) { if (j.status !== 'ditutup') counts[j.category] = (counts[j.category] || 0) + 1; });
    var cats = Object.keys(counts).sort(function (a, b) { return (a === 'Lainnya') - (b === 'Lainnya') || counts[b] - counts[a]; });
    if (S.cat !== 'Semua' && cats.indexOf(S.cat) < 0) S.cat = 'Semua';
    $('#chips').innerHTML = ['Semua'].concat(cats).map(function (c) {
      return '<button class="chip' + (c === S.cat ? ' on' : '') + '" data-act="cat" data-v="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
    $('#fdot').hidden = !filtersActive();
  }

  function renderHome() {
    var sc = $('#v-home'), top = sc.scrollTop, h = '';
    var list = visible(true), pp = S.pp;
    if (!S.baseLoaded) { $('#homeBody').innerHTML = '<div class="empty">' + ic('briefcase', 40) + '<b>Memuat lowongan…</b></div>'; return; }

    if (!S.loc) h += banner('warn', 'pin', 'Lokasi belum diatur', 'Aktifkan GPS atau pilih kota agar lowongan terdekat tampil.', 'locate');
    if (!pp.hasSignal) h += banner('', 'user', 'Isi Tentang Saya', 'Masukkan keahlian dan pengalamanmu untuk mendapat rekomendasi yang cocok.', 'profile');
    if (!hasKey() && !S.dismiss.keys) {
      h += banner('', 'globe', 'Tambah lowongan dari LinkedIn & Jooble', 'Masukkan API key gratis di pengaturan sumber lowongan.', 'open-settings',
        '<button class="bx" data-act="dismiss-keys" aria-label="Tutup">' + ic('x', 18) + '</button>');
    }

    if (!S.query && S.cat === 'Semua') {
      var recs = pp.hasSignal ? list.filter(function (j) { return j._m && j._m.score >= 40; }).slice(0, 6) : list.slice(0, 6);
      if (recs.length) {
        h += sec(pp.hasSignal ? 'Cocok Untukmu' : 'Lowongan Pilihan', '<button class="link" data-act="go" data-tab="match">Lihat semua ' + ic('right', 16) + '</button>') +
          '<div class="hero-scroll">' + recs.map(hero).join('') + '</div>';
      }
    }

    h += sec(S.query ? 'Hasil pencarian' : 'Daftar Lowongan' , '<span class="mut small" style="margin-right:auto;margin-left:10px">' + list.length + ' lowongan</span>' +
      '<button class="round' + (S.loading ? ' spin' : '') + '" data-act="refresh" aria-label="Muat ulang">' + ic('refresh', 18) + '</button>');
    h += srcLine();

    if (!list.length) {
      h += '<div class="empty">' + ic('search', 40) + '<b>Belum ada lowongan yang cocok</b>' +
        (S.query ? 'Tekan Enter di kolom pencarian untuk mencari secara online, atau ' : 'Coba ') + 'ubah kata kunci, filter, atau lokasi.' +
        '<br><button class="btn-primary" data-act="open-location">' + ic('pin', 18) + 'Ganti lokasi</button></div>';
    } else {
      h += list.slice(0, S.limit).map(jcard).join('');
      if (list.length > S.limit) h += '<div style="text-align:center;margin:6px 0 10px"><button class="btn-ghost" style="display:inline-flex;padding:12px 22px" data-act="more">Tampilkan lebih banyak</button></div>';
    }
    $('#homeBody').innerHTML = h;
    sc.scrollTop = top;
  }

  // ---------- Cocok untukmu ----------
  function renderMatch() {
    var el = $('#v-match'), pp = S.pp, h = '<h1 class="page-title">Cocok Untukmu</h1>';
    if (!pp.hasSignal) {
      el.innerHTML = h + '<p class="page-sub">Lowongan diurutkan berdasarkan keahlian, posisi, lokasi, dan pengalamanmu.</p>' +
        '<div class="empty">' + ic('spark', 44) + '<b>Isi Tentang Saya dulu</b>Tambahkan minimal beberapa keahlian atau posisi yang kamu incar, lalu kami carikan lowongan yang paling relevan.' +
        '<br><button class="btn-primary" data-act="go" data-tab="me">' + ic('user', 18) + 'Isi Tentang Saya</button></div>';
      return;
    }
    var list = visible(false, 'rekomendasi'), good = list.filter(function (j) { return j._m && j._m.score >= 35; });
    var shown = good.length ? good : list.slice(0, 10);
    var comp = Core.profileCompleteness(S.profile);
    h += '<p class="page-sub">' + (S.profile.skills.length ? 'Berdasarkan ' + S.profile.skills.length + ' keahlian' : 'Berdasarkan posisi yang kamu incar') +
      (S.loc ? ' · dekat ' + esc(S.loc.name) : '') + '</p>';
    if (comp.percent < 60) h += banner('', 'user', 'Profil ' + comp.percent + '% lengkap', 'Lengkapi agar rekomendasi lebih akurat.', 'profile');
    var q = S.profile.desiredTitles[0] || S.profile.skills[0];
    if (q) h += banner('', 'search', 'Cari online sesuai profilmu', 'Cari "' + q + '" di semua sumber yang aktif.', 'search-skills');
    h += srcLine();
    if (!good.length) h += '<div class="notice" style="margin:14px 18px 0">Belum ada lowongan yang benar-benar cocok di data saat ini. Coba cari online atau tambah keahlian di profilmu.</div>';
    h += '<div style="height:12px"></div>' + (shown.length ? shown.slice(0, 40).map(jcard).join('') : '<div class="empty">' + ic('search', 40) + '<b>Belum ada lowongan</b></div>');
    el.innerHTML = h;
  }

  // ---------- Tersimpan ----------
  function renderSaved() {
    var el = $('#v-saved'), h = '<h1 class="page-title">Tersimpan</h1>';
    var list = S.saved.map(function (s) { return S.byId[s.id] || s; });
    $('#savedBadge').hidden = !list.length;
    $('#savedBadge').textContent = list.length;
    if (!list.length) {
      el.innerHTML = h + '<div class="empty">' + ic('bookmark', 44) + '<b>Belum ada yang disimpan</b>Ketuk ikon penanda di kartu lowongan untuk menyimpannya di sini. Tersimpan juga saat offline.</div>';
      return;
    }
    el.innerHTML = h + '<p class="page-sub">' + list.length + ' lowongan. Cek tautan sumber, karena iklan bisa sudah ditutup.</p>' + list.map(jcard).join('');
  }

  function renderAll() {
    renderChips(); renderHome(); renderMatch(); renderSaved();
    $('#bellDot').hidden = !S.all.some(function (j) { return j.status !== 'ditutup' && j._m && j._m.score >= 70; });
    var p = S.profile.name;
    $('#avatar').textContent = p ? initial(p) : '?';
    if (S.map || S.mapFailed) refreshMap();
  }

  // ---------- Detail ----------
  function ul(items) { return items && items.length ? '<ul class="d-list">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : ''; }

  function openDetail(id) {
    var j = S.byId[id];
    if (!j) return;
    var m = j._m, when = Core.timeAgo(j.posted_at || j.posted);
    var h = '<div class="ov-head"><button class="iconbtn" data-d="back" aria-label="Kembali">' + ic('back') + '</button><h2>Detail Lowongan</h2>' +
      '<button class="iconbtn' + (isSaved(id) ? ' on' : '') + '" data-d="save" aria-label="Simpan">' + ic('bookmark') + '</button></div><div class="d-body">';

    h += '<div class="d-card d-head">' + logo(j) + '<h1>' + esc(j.title) + '</h1><div class="co">' + esc(j.company) + '</div>' +
      '<div class="d-salary">' + (salaryOk(j) ? esc(j.salary) : '<small style="margin:0">Gaji tidak dicantumkan</small>') + '</div>' +
      '<div class="d-meta"><span>' + ic('pin') + esc(where(j)) + '</span>' + (j.type !== 'Tidak dicantumkan' ? '<span>' + ic('briefcase') + esc(j.type) + '</span>' : '') +
      (when ? '<span>' + ic('clock') + esc(when) + '</span>' : '') + (j._km != null ? '<span>' + ic('nav') + kmTxt(j._km) + '</span>' : '') + '</div></div>';

    if (j.status === 'ditutup') h += '<div class="notice bad">Lowongan ini tercatat sudah ditutup. Cek tautan sumber untuk memastikan.</div>';

    if (m) {
      h += '<div class="d-card match-card"><div class="match-top"><div class="ring" style="--p:' + m.score + '"><span>' + m.score + '%</span></div><div><h4>' + Core.matchLabel(m.score) + '</h4><p>Dihitung dari profil “Tentang Saya”</p></div></div>' +
        (m.reasons.length ? '<ul class="reasons">' + m.reasons.map(function (r) { return '<li>' + ic('check') + esc(r) + '</li>'; }).join('') + '</ul>' : '') +
        (m.missing.length ? '<h5>Belum ada di profilmu</h5><div class="pills" style="margin-top:6px">' + m.missing.map(function (s) { return '<span class="pill soft">' + esc(s) + '</span>'; }).join('') + '</div>' : '') + '</div>';
    } else {
      h += '<div class="d-card match-card"><div class="match-top"><div><h4>Seberapa cocok untukmu?</h4><p>Isi keahlian di Tentang Saya untuk melihat skor kecocokan.</p></div></div>' +
        '<div class="d-actions"><button data-d="profile">' + ic('user', 18) + 'Isi Tentang Saya</button></div></div>';
    }

    if (j.skills.length) h += '<div class="d-card"><h4>Keahlian yang dicari</h4><div class="pills" style="margin-top:0">' + pillsFor(j, 12).replace(/<span class="pill soft">[^<]*<\/span>/g, '') + '</div></div>';

    var body = '';
    if (j.description) body += '<h4>Deskripsi</h4><div class="d-text">' + esc(j.description) + '</div>';
    if (j.requirements.length) body += '<h5>Persyaratan</h5>' + ul(j.requirements);
    if (j.tasks.length) body += '<h5>Tugas</h5>' + ul(j.tasks);
    if (j.benefits.length) body += '<h5>Benefit</h5>' + ul(j.benefits);
    if (body) h += '<div class="d-card">' + body + '</div>';

    var kv = [['Lokasi', [j.address, j.city, j.province].filter(Boolean).join(', ')], ['Mode kerja', j.work_mode], ['Jam kerja', j.hours], ['Pendidikan', j.education], ['Pengalaman', j.experience],
      ['Kategori', j.category], ['Sumber', j.source], ['Diperiksa', j.checked]].filter(function (r) { return r[1]; });
    h += '<div class="d-card"><h4>Informasi</h4><dl class="kv">' + kv.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl></div>';

    var notes = [];
    if (j.lat != null && j.location_precision === 'kota') notes.push('Titik di peta adalah pusat kota, bukan alamat kantor.');
    if (j.posted_approx) notes.push('Tanggal posting adalah perkiraan.');
    notes.push('Data dari ' + (j.source || 'sumber publik') + '. Cek tautan sumber sebelum melamar, dan waspada jika diminta biaya.');
    h += '<div class="notice info">' + notes.map(esc).join(' ') + '</div>';

    h += '<div class="d-actions"><button data-d="map"' + (j.lat == null ? ' disabled style="opacity:.5"' : '') + '>' + ic('map', 18) + 'Lihat di peta</button><button data-d="share">' + ic('share', 18) + 'Bagikan</button></div></div>' +
      '<div class="cta"><button data-d="apply"' + (j.url ? '' : ' disabled') + '>' + 'Lamar Sekarang' + ic('ext', 18) + '</button></div>';

    var el = UI.openOverlay(h, { cls: 'detail' });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-d]');
      if (!b || b.disabled) return;
      var a = b.getAttribute('data-d');
      if (a === 'back') UI.closeTop();
      else if (a === 'save') { toggleSave(id); b.classList.toggle('on', isSaved(id)); }
      else if (a === 'apply') N.openUrl(j.url);
      else if (a === 'share') N.share({ title: j.title + ' di ' + j.company, text: j.title + ' di ' + j.company + ' (' + where(j) + ')', url: j.url }).then(function (r) { if (r === 'copied') UI.toast('Tautan disalin'); });
      else if (a === 'map') { UI.closeAll(); showOnMap(id); }
      else if (a === 'profile') { UI.closeAll(); go('me'); }
    });
  }

  function toggleSave(id) {
    var j = S.byId[id];
    if (isSaved(id)) { S.saved = S.saved.filter(function (s) { return s.id !== id; }); UI.toast('Dihapus dari tersimpan'); }
    else if (j) { S.saved.unshift(JSON.parse(JSON.stringify(j, function (k, v) { return k.charAt(0) === '_' ? undefined : v; }))); S.saved = S.saved.slice(0, 100); UI.toast('Disimpan'); }
    persist('saved', S.saved);
    renderHome(); renderMatch(); renderSaved();
    $$('.bm[data-id="' + id + '"]').forEach(function (b) { b.classList.toggle('on', isSaved(id)); });
  }

  // ---------- Navigasi ----------
  function go(tab) {
    S.tab = tab;
    $$('#views > .view').forEach(function (v) { v.classList.toggle('on', v.id === 'v-' + tab); });
    $$('#nav button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === tab); });
    if (tab === 'map') ensureMap();
    if (tab === 'me') root.SLProfile.render();
    if (tab === 'match') renderMatch();
  }

  // ---------- Peta ----------
  function pinIcon(j, sel) {
    return root.L.divIcon({ className: 'hex-wrap', iconSize: [42, 50], iconAnchor: [21, 50],
      html: '<div class="pin' + (sel ? ' sel' : '') + '"><div class="pin-b">' + ic('briefcase', 18) + '</div></div>' });
  }

  function ensureMap() {
    if (S.map) { setTimeout(function () { S.map.invalidateSize(); }, 60); return; }
    if (S.mapFailed) return;
    var L = root.L;
    if (!L || !L.map) { S.mapFailed = true; refreshMap(); return; }
    var start = S.loc ? [S.loc.lat, S.loc.lng] : [-2.5, 118];
    var map = S.map = L.map('map', { zoomControl: false, attributionControl: true }).setView(start, S.loc ? 12 : 5);

    var errors = 0, fell = false;
    var carto = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd', maxZoom: 19, attribution: '© OpenStreetMap contributors © CARTO' }).addTo(map);
    carto.on('tileerror', function () {
      if (fell || ++errors < 6) return;
      fell = true; map.removeLayer(carto);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
    });

    S.cluster = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 48, spiderfyOnMaxZoom: true,
      iconCreateFunction: function (c) { return L.divIcon({ html: '<div class="cl">' + c.getChildCount() + '</div>', className: 'hex-wrap', iconSize: [44, 44] }); }
    });
    map.addLayer(S.cluster);

    map.on('dragend', function () {
      var c = map.getCenter();
      var far = !S.loc || Cities.haversine(S.loc, { lat: c.lat, lng: c.lng }) > 3;
      $('.map-here').hidden = !far;
    });
    $('#mapCards').addEventListener('scroll', onCardsScroll);
    setTimeout(function () { map.invalidateSize(); }, 60);
    refreshMap();
  }

  var scrollT;
  function onCardsScroll() {
    clearTimeout(scrollT);
    scrollT = setTimeout(function () {
      if (Date.now() - S.progScroll < 700) return;
      var box = $('#mapCards'), mid = box.scrollLeft + box.clientWidth / 2, best = null, bd = 1e9;
      $$('.mcard', box).forEach(function (c) { var d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = c; } });
      if (best && best.getAttribute('data-id') !== S.sel) selectJob(best.getAttribute('data-id'), 'card');
    }, 140);
  }

  function mapCard(j) {
    return '<div class="mcard' + (j.id === S.sel ? ' sel' : '') + '" data-act="open" data-id="' + esc(j.id) + '">' + logo(j) +
      '<div class="jc-main"><div class="jc-co">' + esc(j.company) + '</div><h3>' + esc(j.title) + '</h3>' +
      '<div class="sub">' + (salaryOk(j) ? esc(j.salary) : esc(j.type)) + '<span>' + (j._km != null ? ' · ' + kmTxt(j._km) : ' · ' + esc(j.city || '')) + '</span>' +
      (j._m ? ' <span class="mbadge ' + (j._m.score >= 70 ? 'm-hi' : j._m.score >= 45 ? 'm-mid' : 'm-lo') + '" style="margin-left:6px">' + j._m.score + '%</span>' : '') + '</div></div></div>';
  }

  function refreshMap() {
    var located = visible(true).filter(function (j) { return j.lat != null; });
    var f = S.focusId && S.byId[S.focusId];
    if (f && f.lat != null && !located.some(function (j) { return j.id === f.id; })) located.unshift(f);
    var center = S.map ? S.map.getCenter() : S.loc;
    if (center) {
      var c = { lat: center.lat, lng: center.lng };
      located.sort(function (a, b) { return Cities.haversine(c, a) - Cities.haversine(c, b); });
    }
    if (f) located = [f].concat(located.filter(function (j) { return j.id !== f.id; }));
    S.mapList = located.slice(0, 30);
    if (!S.sel || !S.mapList.some(function (j) { return j.id === S.sel; })) S.sel = S.mapList.length ? S.mapList[0].id : '';

    if (S.map) {
      var L = root.L;
      S.cluster.clearLayers();
      S.markers = {};
      var arr = located.slice(0, 250).map(function (j) {
        var mk = L.marker([j.lat, j.lng], { icon: pinIcon(j, j.id === S.sel), riseOnHover: true });
        mk.on('click', function () { selectJob(j.id, 'marker'); });
        S.markers[j.id] = mk;
        return mk;
      });
      S.cluster.addLayers(arr);
      if (S.meMarker) { S.map.removeLayer(S.meMarker); S.meMarker = null; }
      if (S.loc) S.meMarker = L.marker([S.loc.lat, S.loc.lng], { icon: L.divIcon({ className: 'hex-wrap', html: '<div class="me-dot"></div>', iconSize: [20, 20], iconAnchor: [10, 10] }), interactive: false, zIndexOffset: -500 }).addTo(S.map);
    }

    var noPoint = visible(true).length - located.length;
    var note = $('#mapNote');
    var msg = S.mapFailed ? 'Peta tidak bisa dimuat (periksa koneksi). Daftar di bawah tetap berfungsi.' :
      (located.length + ' lowongan di peta' + (noPoint > 0 ? ' · ' + noPoint + ' remote/tanpa titik tidak tampil' : ''));
    note.textContent = msg; note.hidden = false;
    $('#mapCards').innerHTML = S.mapList.length ? S.mapList.map(mapCard).join('') :
      '<div class="mc-empty">Belum ada lowongan bertitik di area ini.<br>Coba ganti lokasi atau ubah filter.</div>';
  }

  function selectJob(id, from) {
    var prev = S.sel;
    S.sel = id;
    var j = S.byId[id];
    if (S.map) {
      if (S.markers[prev] && S.byId[prev]) S.markers[prev].setIcon(pinIcon(S.byId[prev], false));
      var mk = S.markers[id];
      if (mk && j) {
        mk.setIcon(pinIcon(j, true));
        if (from === 'card' && S.cluster.zoomToShowLayer) S.cluster.zoomToShowLayer(mk, function () { S.map.panTo(mk.getLatLng()); });
      }
    }
    var box = $('#mapCards');
    $$('.mcard', box).forEach(function (c) {
      var on = c.getAttribute('data-id') === id;
      c.classList.toggle('sel', on);
      if (on && from === 'marker') {
        S.progScroll = Date.now();
        box.scrollTo({ left: c.offsetLeft - (box.clientWidth - c.offsetWidth) / 2, behavior: 'smooth' });
      }
    });
  }

  function showOnMap(id) {
    var j = S.byId[id];
    S.focusId = id; S.sel = id;
    go('map');
    refreshMap();
    if (S.map && j && j.lat != null) { S.map.setView([j.lat, j.lng], 14); setTimeout(function () { selectJob(id, 'marker'); }, 80); }
  }

  // ---------- Lokasi & GPS ----------
  function fromCoords(lat, lng, source) {
    var n = Cities.nearest(lat, lng), name = 'Lokasi saya', city = '';
    if (n && n.km <= 35) { name = n.city.name; city = n.city.name; }
    else if (n && n.km <= 120) { name = 'Dekat ' + n.city.name; city = n.city.name; }
    return { lat: lat, lng: lng, name: name, city: city, source: source };
  }

  function updateLocLabels() {
    var name = S.loc ? S.loc.name : 'Pilih lokasi';
    $('#locName').textContent = name; $('#mapLocName').textContent = name;
  }

  function setLoc(l, o) {
    o = o || {};
    S.loc = l;
    persist('loc', l);
    updateLocLabels();
    $('.map-here').hidden = true;
    S.focusId = '';
    rebuild();
    renderAll();
    if (o.fly && S.map) S.map.setView([l.lat, l.lng], o.zoom || 12);
    refreshOnline(false);
  }

  function hideToast() { $('#toast').classList.remove('show'); }

  function locate(o) {
    o = o || {};
    if (S.locating) return Promise.resolve();
    S.locating = true;
    if (!o.silent) UI.toast('Mencari lokasimu…', 8000);
    return N.getPosition().then(function (p) {
      S.locating = false;
      setLoc(fromCoords(p.lat, p.lng, 'gps'), { fly: true });
      if (!o.silent) UI.toast('Lokasi ditemukan: ' + S.loc.name);
    }).catch(function (e) {
      S.locating = false;
      hideToast();
      if (!o.silent) gpsHelp(e && e.code);
    });
  }

  function useIp() {
    UI.toast('Memperkirakan lokasi dari internet…', 8000);
    return timeout(N.ipLocation(), 10000).then(function (p) {
      var l = fromCoords(p.lat, p.lng, 'ip');
      setLoc(l, { fly: true, zoom: 11 });
      UI.toast('Perkiraan kasar: ' + l.name + '. Nyalakan GPS untuk hasil lebih akurat.', 4500);
    }).catch(function () {
      UI.toast('Tidak bisa memperkirakan lokasi. Pilih kota secara manual.', 4000);
      later(openLocationSheet);
    });
  }

  function gpsHelp(code) {
    var cfg = {
      DISABLED: ['GPS belum menyala', 'Nyalakan lokasi di perangkatmu supaya lowongan terdekat bisa ditampilkan. Setelah itu kembali ke aplikasi, lokasimu akan dicari lagi otomatis.', 'Nyalakan GPS', 'settings'],
      DENIED: ['Izin lokasi belum diberikan', 'Izinkan akses lokasi untuk Si-Loker lewat pengaturan aplikasi (Izin › Lokasi), lalu kembali ke sini.', 'Buka pengaturan aplikasi', 'app'],
      TIMEOUT: ['Sinyal GPS lemah', 'Lokasimu belum ditemukan. Coba pindah ke tempat terbuka atau dekat jendela, lalu ulangi.', 'Coba lagi', 'retry'],
      UNAVAILABLE: ['Lokasi tidak tersedia', 'Perangkat tidak memberikan lokasi saat ini. Coba lagi, atau pilih kota secara manual.', 'Coba lagi', 'retry']
    }[code] || ['Lokasi tidak tersedia', 'Perangkat tidak memberikan lokasi saat ini.', 'Coba lagi', 'retry'];
    var el = UI.openSheet('<div class="sheet-pad"><h3>' + esc(cfg[0]) + '</h3><p class="mut">' + esc(cfg[1]) + '</p><div class="stack">' +
      '<button class="btn-primary" data-g="' + cfg[3] + '">' + ic('locate', 18) + esc(cfg[2]) + '</button>' +
      '<button class="btn-ghost" data-g="ip">' + ic('globe', 18) + 'Perkiraan lewat internet</button>' +
      '<button class="btn-ghost" data-g="manual">' + ic('search', 18) + 'Pilih kota manual</button></div></div>');
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-g]');
      if (!b) return;
      var a = b.getAttribute('data-g');
      UI.closeTop();
      if (a === 'settings') { N.openLocationSettings().then(function (ok) { S.awaitingGps = true; if (!ok) UI.toast('Buka Pengaturan › Lokasi lalu nyalakan, kemudian kembali ke sini', 5000); }); }
      else if (a === 'app') { N.openAppSettings().then(function (ok) { S.awaitingGps = true; if (!ok) UI.toast('Izinkan lokasi untuk situs/aplikasi ini di pengaturan peramban', 5000); }); }
      else if (a === 'retry') later(function () { locate(); });
      else if (a === 'ip') later(useIp);
      else if (a === 'manual') later(openLocationSheet);
    });
  }

  function geocode(q) {
    var url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&countrycodes=id&accept-language=id&q=' + encodeURIComponent(q);
    return timeout(root.fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }), 10000).then(function (arr) {
      return (arr || []).map(function (d) {
        var parts = String(d.display_name || '').split(',').map(function (x) { return x.trim(); });
        return { name: d.name || parts[0], province: parts.slice(1, 3).join(', '), lat: parseFloat(d.lat), lng: parseFloat(d.lon) };
      }).filter(function (c) { return isFinite(c.lat) && isFinite(c.lng) && c.name; });
    });
  }

  function openLocationSheet() {
    var items = [];
    var el = UI.openSheet('<div class="sheet-pad"><h3>Pilih lokasi</h3><form class="loc-search" id="lsForm">' + ic('search', 18) +
      '<input id="lsq" type="search" placeholder="Cari kota atau daerah" autocomplete="off" enterkeyhint="search"></form><div id="lsList"></div><p class="mut small" id="lsNote" style="margin-top:10px"></p></div>');
    var input = $('#lsq', el), listEl = $('#lsList', el), note = $('#lsNote', el);

    function item(act, i, icon, title, sub) {
      return '<button class="loc-item" data-l="' + act + '" data-i="' + i + '"><span class="ci">' + ic(icon, 18) + '</span><span>' + esc(title) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span></button>';
    }
    function draw(q, extra) {
      var h = item('gps', 0, 'locate', 'Gunakan lokasi saya', 'Paling akurat (GPS)');
      if (q) {
        items = extra || Cities.search(q, 8);
        h += items.map(function (c, i) { return item('city', i, 'pin', c.name, c.province); }).join('');
        if (!items.length) note.textContent = 'Tidak ada di daftar kota. Tekan Enter untuk mencari di peta OpenStreetMap.';
        else note.textContent = extra ? 'Hasil pencarian OpenStreetMap © kontributor OpenStreetMap' : '';
      } else {
        items = POPULAR.map(function (n) { return Cities.search(n, 1)[0]; }).filter(Boolean);
        h += '<h4 class="sugh">Kota populer</h4>' + items.map(function (c, i) { return item('city', i, 'pin', c.name, c.province); }).join('');
        note.textContent = '';
      }
      listEl.innerHTML = h;
    }
    draw('');
    input.addEventListener('input', function () { draw(input.value.trim()); });
    $('#lsForm', el).addEventListener('submit', function (e) {
      e.preventDefault();
      var q = input.value.trim();
      if (!q) return;
      input.blur();
      var local = Cities.search(q, 8);
      if (local.length) { draw(q); return; }
      note.textContent = 'Mencari…';
      geocode(q).then(function (res) {
        if (!res.length) { note.textContent = 'Tempat tidak ditemukan. Coba nama kota atau kabupaten.'; return; }
        draw(q, res);
      }).catch(function () { note.textContent = 'Pencarian tempat gagal. Periksa koneksi, atau pilih dari daftar kota.'; });
    });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-l]');
      if (!b) return;
      if (b.getAttribute('data-l') === 'gps') { UI.closeTop(); later(function () { locate(); }); return; }
      var c = items[+b.getAttribute('data-i')];
      if (!c) return;
      UI.closeTop();
      setLoc({ lat: c.lat, lng: c.lng, name: c.name, city: c.name, source: 'manual' }, { fly: true, zoom: 12 });
    });
  }

  // ---------- Filter ----------
  function openFilterSheet() {
    var f = Object.assign({}, S.filters);
    function group(title, key, opts) {
      return '<div class="fgroup"><h4>' + esc(title) + '</h4><div class="fchips">' + opts.map(function (o) {
        return '<button class="chip' + (String(f[key]) === String(o[0]) ? ' on' : '') + '" data-f="' + key + '" data-v="' + esc(o[0]) + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div></div>';
    }
    function body() {
      return group('Urutkan', 'sort', [['rekomendasi', 'Rekomendasi'], ['terdekat', 'Terdekat'], ['terbaru', 'Terbaru']]) +
        group('Tipe kerja', 'type', [['', 'Semua']].concat(TYPES.map(function (t) { return [t, t]; }))) +
        group('Mode kerja', 'mode', [['', 'Semua'], ['Di tempat', 'Di tempat'], ['Remote', 'Remote']]) +
        group('Jarak dari lokasimu' + (S.loc ? '' : ' (pilih lokasi dulu)'), 'radius', [[0, 'Semua'], [10, '≤ 10 km'], [25, '≤ 25 km'], [50, '≤ 50 km'], [100, '≤ 100 km']]);
    }
    var el = UI.openSheet('<div class="sheet-pad"><h3>Filter</h3><div id="fBody">' + body() + '</div><div class="row2"><button class="btn-ghost" data-fa="reset">Reset</button><button class="btn-primary" data-fa="apply">Terapkan</button></div></div>');
    el.addEventListener('click', function (e) {
      var c = e.target.closest('[data-f]'), a = e.target.closest('[data-fa]');
      if (c) {
        var k = c.getAttribute('data-f'), v = c.getAttribute('data-v');
        f[k] = k === 'radius' ? +v : v;
        $('#fBody', el).innerHTML = body();
      } else if (a) {
        if (a.getAttribute('data-fa') === 'reset') f = { type: '', mode: '', radius: 0, sort: 'rekomendasi' };
        S.filters = f; S.limit = PAGE;
        UI.closeTop();
        renderAll();
      }
    });
  }

  // ---------- Sumber online ----------
  function refreshOnline(force, quiet) {
    var ticket = ++S.ticket;
    S.loading = true;
    $$('[data-act="refresh"]').forEach(function (b) { b.classList.add('spin'); });
    var cx = { q: S.serverQ, city: S.loc ? S.loc.city : '', force: !!force };
    return Src.searchAll(cx, S.settings).then(function (r) {
      if (ticket !== S.ticket) return;
      S.online = r.jobs; S.statuses = r.statuses; S.loading = false;
      rebuild(); renderAll();
      if (!quiet && (force || S.serverQ)) {
        var fails = r.statuses.filter(function (s) { return s.state === 'error'; });
        UI.toast(fails.length ? fails[0].name + ': ' + fails[0].message : r.jobs.length + ' lowongan online dimuat');
      }
    }).catch(function () {
      if (ticket !== S.ticket) return;
      S.loading = false;
      $$('[data-act="refresh"]').forEach(function (b) { b.classList.remove('spin'); });
    });
  }

  // ---------- Sambutan ----------
  function showSplash() {
    var tiles = [[8, 6, 84, 'briefcase', '#0a84ff', -8], [62, 3, 96, 'laptop', '#7a5af8', 7], [4, 34, 100, 'coffee', '#f79009', 6], [70, 36, 78, 'building', '#0e9384', -7],
      [18, 64, 80, 'pin', '#e04f5f', -5], [64, 66, 92, 'book', '#2e90fa', 8]];
    var el = $('#splash');
    el.innerHTML = '<div class="sp-stage">' + tiles.map(function (t, i) {
      return '<div class="sp-tile" style="left:' + t[0] + '%;top:' + t[1] + '%;width:' + t[2] + 'px;height:' + t[2] + 'px;background:' + t[4] + ';--r:' + t[5] + 'deg;animation-delay:-' + i * .8 + 's">' + ic(t[3], 40) + '</div>';
    }).join('') + '<div class="sp-tile sp-count" style="left:38%;top:36%;width:104px;height:104px;--r:0deg;animation-delay:-2s"><div style="text-align:center;line-height:1.1">+' + Cities.list.length + '<small style="display:block;font-size:12px;font-weight:700">kota</small></div></div></div>' +
      '<div class="sp-main"><h1>Temukan kerja impianmu, dekat denganmu</h1><p>Lowongan dari berbagai sumber di seluruh Indonesia, tampil di peta dan dicocokkan dengan keahlianmu.</p>' +
      '<button class="btn-primary" data-act="start">Mulai</button><button class="btn-ghost" style="width:220px;margin:10px auto 0;border-radius:999px;padding:14px" data-act="start-manual">Pilih kota manual</button>' +
      '<small>Kami akan meminta izin lokasi untuk menampilkan lowongan terdekat.</small></div>';
    el.hidden = false;
  }

  function finishSplash(manual) {
    S.onboarded = true; persist('onboarded', true);
    var el = $('#splash');
    el.style.transition = 'opacity .25s'; el.style.opacity = '0';
    setTimeout(function () { el.hidden = true; el.style.opacity = ''; }, 260);
    if (manual) later(openLocationSheet);
    else locate().then(function () { if (!S.loc) refreshOnline(false); });
    if (manual) refreshOnline(false);
  }

  // ---------- Pemasangan ----------
  function fillIcons() {
    var map = { locChev: ['down', 14], locPin: ['pin', 16], bellIc: ['bell', 22], searchIc: ['search', 20], filterIc: ['sliders', 20], mapPin: ['pin', 18],
      mapChev: ['down', 16], mapGpsIc: ['locate', 22], mapHereIc: ['refresh', 16], zIn: ['plus', 22], zOut: ['minus', 22] };
    Object.keys(map).forEach(function (id) { var e = $('#' + id); if (e) e.innerHTML = ic(map[id][0], map[id][1]); });
    $$('[data-ic]').forEach(function (e) { e.innerHTML = ic(e.getAttribute('data-ic'), +e.getAttribute('data-size') || 22); });
  }

  var actions = {
    go: function (b) { go(b.getAttribute('data-tab')); },
    profile: function () { go('me'); },
    'open-location': function () { openLocationSheet(); },
    'open-filter': function () { openFilterSheet(); },
    'open-settings': function () { root.SLProfile.openSettings(); },
    'dismiss-keys': function () { S.dismiss.keys = true; persist('dismiss', S.dismiss); renderHome(); },
    locate: function () { locate(); },
    'search-here': function () {
      if (!S.map) return;
      var c = S.map.getCenter(), l = fromCoords(c.lat, c.lng, 'map');
      setLoc(l);
      UI.toast('Mencari di sekitar ' + l.name);
    },
    'zoom-in': function () { if (S.map) S.map.zoomIn(); },
    'zoom-out': function () { if (S.map) S.map.zoomOut(); },
    open: function (b) { openDetail(b.getAttribute('data-id')); },
    save: function (b) { toggleSave(b.getAttribute('data-id')); },
    apply: function (b) { var j = S.byId[b.getAttribute('data-id')]; if (j && j.url) N.openUrl(j.url); else UI.toast('Tautan lamaran tidak tersedia'); },
    refresh: function () { refreshOnline(true); },
    more: function () { S.limit += PAGE; renderHome(); },
    cat: function (b) { S.cat = b.getAttribute('data-v'); S.limit = PAGE; renderChips(); renderHome(); if (S.map) refreshMap(); },
    'search-skills': function () {
      var q = S.profile.desiredTitles[0] || S.profile.skills[0];
      if (!q) return;
      S.serverQ = q; S.query = q; $('#q').value = q;
      go('home');
      refreshOnline(true);
    },
    start: function () { finishSplash(false); },
    'start-manual': function () { finishSplash(true); }
  };

  function bind() {
    doc.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var fn = actions[b.getAttribute('data-act')];
      if (fn) fn(b);
    });
    // logo gagal dimuat -> huruf awal
    doc.addEventListener('error', function (e) {
      var t = e.target;
      if (t && t.tagName === 'IMG' && t.classList.contains('logo-img') && t.parentNode) t.parentNode.textContent = t.getAttribute('data-i') || '?';
    }, true);

    var qEl = $('#q'), t;
    qEl.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () { S.query = qEl.value.trim(); S.limit = PAGE; renderHome(); if (S.map) refreshMap(); }, 140);
    });
    $('#searchForm').addEventListener('submit', function (e) {
      e.preventDefault();
      qEl.blur();
      var q = qEl.value.trim();
      S.query = q; S.limit = PAGE;
      if (q !== S.serverQ) { S.serverQ = q; refreshOnline(false); }
      renderHome();
    });

    N.onResume(function () {
      if (S.awaitingGps) { S.awaitingGps = false; locate(); }
    });
    root.addEventListener('online', function () { if (S.statuses.some(function (s) { return s.state === 'error'; })) refreshOnline(false, true); });
  }

  var ctxObj = {
    profile: function () { return S.profile; },
    saveProfile: function (p) {
      S.profile = p;
      persist('profile', p);
      rebuild(); renderAll();
    },
    settings: function () { return S.settings; },
    saveSettings: function (s) { S.settings = s; persist('settings', s); },
    statuses: function () { return S.statuses; },
    refresh: function (force) { return refreshOnline(force); },
    clearCache: function () { Src.clearCache(); },
    resetAll: function () {
      Promise.all(Object.keys(KEY).map(function (k) { return N.store.remove(KEY[k]); })).then(function () {
        Src.clearCache();
        root.location.reload();
      });
    }
  };

  function normProfile(p) {
    var base = Core.emptyProfile();
    if (!p || typeof p !== 'object') return base;
    Object.keys(base).forEach(function (k) { if (p[k] !== undefined && p[k] !== null) base[k] = p[k]; });
    base.prefs = Object.assign({ types: [], remote: false }, p.prefs || {});
    ['education', 'work', 'skills', 'hobbies', 'desiredTitles'].forEach(function (k) { if (!Array.isArray(base[k])) base[k] = []; });
    return base;
  }

  function boot() {
    fillIcons();
    $('.map-here').hidden = true;
    Promise.all(['profile', 'settings', 'saved', 'loc', 'onboarded', 'dismiss'].map(load)).then(function (r) {
      S.profile = normProfile(r[0]);
      S.settings = Object.assign({ remotive: true, jsearchKey: '', joobleKey: '' }, r[1] || {});
      S.saved = Array.isArray(r[2]) ? r[2].filter(function (x) { return x && x.id && x.title; }).map(Core.finalizeJob) : [];
      S.loc = r[3] && typeof r[3].lat === 'number' && typeof r[3].lng === 'number' ? r[3] : null;
      S.onboarded = !!r[4];
      S.dismiss = r[5] || {};
      if (!S.loc && S.profile.lat != null) S.loc = { lat: S.profile.lat, lng: S.profile.lng, name: S.profile.city, city: S.profile.city, source: 'profil' };
      try { S.online = Src.cachedJobs(); } catch (e) { S.online = []; }

      root.SLProfile.install(ctxObj);
      bind();
      updateLocLabels();
      rebuild(); renderAll();
      if (!S.onboarded) showSplash();

      Src.loadBase().then(function (b) {
        S.base = b.jobs; S.baseMeta = b.meta; S.baseFrom = b.from;
      }).catch(function () { S.base = []; }).then(function () {
        S.baseLoaded = true;
        rebuild(); renderAll();
        if (!S.onboarded) return;
        if (S.loc && S.loc.source === 'gps') { refreshOnline(false, true); locate({ silent: true }); }
        else refreshOnline(false, true);
      });
    });
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
