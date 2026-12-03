/* Si-Loker - peta lowongan kerja. Tanpa framework; Leaflet + MarkerCluster. */
(function () {
  'use strict';

  // Data bisa diperbarui tanpa APK baru: aplikasi mencoba file ini dulu,
  // lalu memakai salinan yang ikut terpasang di aplikasi bila gagal.
  var REMOTE_URL = 'https://raw.githubusercontent.com/ky7ra-ai/Si-Loker/main/www/data/jobs.json';
  var LOCAL_URL = 'data/jobs.json';
  var NOMINATIM = 'https://nominatim.openstreetmap.org/search';
  var INDONESIA_CENTER = [-2.5, 118];
  var NEAR_KM = 50;
  var SAVED_KEY = 'siloker.saved';
  var BANNER_KEY = 'siloker.bannerClosed';

  var state = {
    jobs: [],
    meta: null,
    category: 'Semua',
    showArchive: false,
    userPos: null,        // {lat, lng} dari GPS
    searchPos: null,      // {lat, lng, label} dari pencarian daerah
    saved: new Set(),
    tab: 'map',
    openJobId: null
  };

  var $ = function (id) { return document.getElementById(id); };
  var map, cluster, meLayer, searchLayer;
  var markerById = {};

  // ---------- util ----------
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(msg, ms) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, ms || 3200);
  }

  function haversine(a, b) {
    var R = 6371, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function fmtKm(km) {
    if (km < 1) return Math.round(km * 1000) + ' m';
    if (km < 10) return km.toFixed(1).replace('.', ',') + ' km';
    return Math.round(km).toLocaleString('id-ID') + ' km';
  }

  function fmtDate(iso, approx) {
    if (!iso) return '-';
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    var s = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
    return approx ? '± ' + s : s;
  }

  function daysSince(iso) {
    var d = new Date(iso + 'T00:00:00');
    return Math.floor((Date.now() - d.getTime()) / 86400000);
  }

  function safeGet(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
  function safeSet(key, val) { try { window.localStorage.setItem(key, val); } catch (e) { /* abaikan */ } }

  function basePos() { return state.searchPos || state.userPos || null; }

  // ---------- data ----------
  function fetchJson(url, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs) : null;
    return fetch(url, ctrl ? { signal: ctrl.signal, cache: 'no-cache' } : { cache: 'no-cache' })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
  }

  function validData(d) {
    return d && Array.isArray(d.jobs) && d.jobs.every(function (j) {
      return j && j.id && typeof j.lat === 'number' && typeof j.lng === 'number' && j.title;
    });
  }

  function loadJobs() {
    return fetchJson(REMOTE_URL, 6000)
      .then(function (d) { if (!validData(d)) throw new Error('format'); return d; })
      .catch(function () { return fetchJson(LOCAL_URL, 8000); })
      .then(function (d) {
        if (!validData(d)) throw new Error('format data tidak valid');
        state.jobs = d.jobs;
        state.meta = d.meta || {};
      });
  }

  // ---------- filter ----------
  function visibleJobs() {
    var base = basePos();
    var list = state.jobs.filter(function (j) {
      if (!state.showArchive && j.status !== 'aktif') return false;
      if (state.category !== 'Semua' && j.category !== state.category) return false;
      return true;
    }).map(function (j) {
      return { job: j, km: base ? haversine(base, { lat: j.lat, lng: j.lng }) : null };
    });
    list.sort(function (a, b) {
      if (a.job.status !== b.job.status) return a.job.status === 'aktif' ? -1 : 1;
      if (a.km != null && b.km != null) return a.km - b.km;
      return a.job.posted < b.job.posted ? 1 : -1;
    });
    return list;
  }

  // ---------- marker ----------
  var BRIEFCASE = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>';

  function jobIcon(j) {
    var off = j.status !== 'aktif';
    var isNew = !off && daysSince(j.posted) <= 7;
    var html = '<div class="hex-pin"><div class="hex' + (off ? ' off' : '') + '">' + BRIEFCASE + '</div>' +
      (isNew ? '<span class="hex-badge">BARU</span>' : '') + '</div>';
    return L.divIcon({ className: 'hex-wrap', html: html, iconSize: [44, 50], iconAnchor: [22, 50] });
  }

  function clusterIcon(c) {
    var n = c.getChildCount();
    return L.divIcon({
      className: 'hex-wrap',
      html: '<div class="hex-pin"><div class="hex cluster"><b>' + n + '</b></div></div>',
      iconSize: [44, 50], iconAnchor: [22, 25]
    });
  }

  function renderMarkers() {
    cluster.clearLayers();
    markerById = {};
    var items = visibleJobs();
    items.forEach(function (it) {
      var j = it.job;
      var m = L.marker([j.lat, j.lng], { icon: jobIcon(j), title: j.title + ' - ' + j.company });
      m.on('click', function () { openDetail(j.id); });
      markerById[j.id] = m;
      cluster.addLayer(m);
    });
    updateStats();
    renderList();
  }

  // ---------- statistik & status ----------
  function updateStats() {
    var active = state.jobs.filter(function (j) { return j.status === 'aktif'; });
    var cities = {};
    state.jobs.forEach(function (j) { cities[j.city] = 1; });
    $('statActive').textContent = active.length;
    $('statCities').textContent = Object.keys(cities).length;
    $('statArchive').textContent = state.jobs.length - active.length;

    var base = basePos();
    var title = 'Seluruh Indonesia', sub = 'Belum ada lokasi dipilih';
    if (base) {
      var near = state.jobs.filter(function (j) {
        return j.status === 'aktif' && haversine(base, { lat: j.lat, lng: j.lng }) <= NEAR_KM;
      }).length;
      title = state.searchPos ? state.searchPos.label : 'Lokasi Anda';
      sub = near + ' lowongan aktif dalam ' + NEAR_KM + ' km';
    } else {
      sub = active.length + ' lowongan aktif · pilih daerah atau nyalakan GPS';
    }
    $('areaTitle').textContent = title;
    $('areaSub').textContent = sub;

    var visible = visibleJobs().length;
    var bl = $('badgeList');
    bl.textContent = visible; bl.hidden = visible === 0;
    var bs = $('badgeSaved');
    bs.textContent = state.saved.size; bs.hidden = state.saved.size === 0;
  }

  function renderChips() {
    var cats = {};
    state.jobs.forEach(function (j) { cats[j.category] = (cats[j.category] || 0) + 1; });
    var names = ['Semua'].concat(Object.keys(cats).sort());
    var html = names.map(function (n) {
      return '<button type="button" class="chip' + (state.category === n ? ' on' : '') + '" data-cat="' + esc(n) + '">' + esc(n) + '</button>';
    }).join('');
    html += '<button type="button" class="chip arch' + (state.showArchive ? ' on' : '') + '" data-arch="1">Arsip (ditutup)</button>';
    $('chips').innerHTML = html;
  }

  // ---------- daftar ----------
  function cardHtml(it) {
    var j = it.job, off = j.status !== 'aktif';
    var tags = '<span class="tag ' + (off ? 'off' : 'ok') + '">' + (off ? 'Ditutup' : 'Aktif') + '</span>' +
      (it.km != null ? '<span class="tag dist">' + fmtKm(it.km) + '</span>' : '') +
      '<span class="tag">' + esc(j.city) + '</span>' +
      '<span class="tag">' + esc(j.type) + '</span>' +
      '<span class="tag">' + esc(j.category) + '</span>';
    return '<button type="button" class="card' + (off ? ' off' : '') + '" data-id="' + esc(j.id) + '">' +
      '<h3>' + esc(j.title) + '</h3><div class="co">' + esc(j.company) + '</div>' +
      '<div class="meta">' + tags + '</div></button>';
  }

  function renderList() {
    if (state.tab !== 'list') return;
    var items = visibleJobs();
    var body = $('panelBody');
    if (!items.length) {
      body.innerHTML = '<div class="empty">Tidak ada lowongan yang cocok dengan filter ini.<br>Coba pilih kategori lain atau aktifkan filter Arsip.</div>';
      return;
    }
    body.innerHTML = items.map(cardHtml).join('');
  }

  function renderSaved() {
    var items = state.jobs.filter(function (j) { return state.saved.has(j.id); }).map(function (j) {
      var b = basePos();
      return { job: j, km: b ? haversine(b, { lat: j.lat, lng: j.lng }) : null };
    });
    var body = $('panelBody');
    body.innerHTML = items.length ? items.map(cardHtml).join('') :
      '<div class="empty">Belum ada lowongan tersimpan.<br>Buka detail lowongan lalu ketuk "Simpan".</div>';
  }

  function renderInfo() {
    var m = state.meta || {};
    $('panelBody').innerHTML =
      '<div class="info">' +
      '<h3>Tentang data</h3>' +
      '<p>' + esc(m.source_note || 'Data lowongan dikumpulkan dari halaman publik portal lowongan.') + '</p>' +
      '<p><b>Cakupan:</b> ' + esc(m.coverage || '-') + '<br><b>Data diperbarui:</b> ' + esc(fmtDate(m.updated)) + '</p>' +
      '<h3>Status lowongan</h3>' +
      '<p>"Aktif" berarti masih menerima lamaran saat dicek pada tanggal di atas. "Ditutup" ditampilkan sebagai arsip (aktifkan lewat chip Arsip) agar peta tidak kosong, tetapi sudah tidak bisa dilamar.</p>' +
      '<h3>Lokasi di peta</h3>' +
      '<p>Kebanyakan iklan tidak mencantumkan alamat kantor, jadi marker berada di pusat kota. Jarak yang tampil adalah jarak ke pusat kota, bukan ke kantor.</p>' +
      '<h3>Waspada penipuan</h3>' +
      '<ul><li>Jangan transfer uang untuk "biaya administrasi", seragam, atau pelatihan.</li>' +
      '<li>Lamar lewat tautan sumber asli dan cek perusahaan lebih dulu.</li></ul>' +
      '<h3>Privasi</h3>' +
      '<p>Lokasi GPS hanya dipakai di perangkat ini untuk menghitung jarak dan tidak dikirim ke server mana pun. Pencarian daerah dikirim ke layanan geokode OpenStreetMap (Nominatim).</p>' +
      '<h3>Peta</h3>' +
      '<p>Peta &copy; kontributor OpenStreetMap.</p>' +
      '</div>';
  }

  // ---------- tab & panel ----------
  function setTab(tab) {
    state.tab = tab;
    document.querySelectorAll('#nav button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === tab);
    });
    closeDetail();
    var panel = $('panel');
    if (tab === 'map') {
      panel.hidden = true;
      document.body.classList.remove('panel-open');
      setTimeout(function () { map.invalidateSize(); }, 50);
      return;
    }
    var titles = { list: 'Lowongan Terdekat', saved: 'Tersimpan', info: 'Info & Sumber Data' };
    $('panelTitle').textContent = titles[tab];
    panel.hidden = false;
    document.body.classList.add('panel-open');
    $('panelBody').scrollTop = 0;
    if (tab === 'list') renderList();
    if (tab === 'saved') renderSaved();
    if (tab === 'info') renderInfo();
  }

  // ---------- detail ----------
  function kv(k, v) {
    return v ? '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>' : '';
  }
  function ul(arr) {
    return '<ul>' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
  }

  function openDetail(id) {
    var j = state.jobs.find(function (x) { return x.id === id; });
    if (!j) return;
    state.openJobId = id;
    var base = basePos();
    var km = base ? haversine(base, { lat: j.lat, lng: j.lng }) : null;
    var off = j.status !== 'aktif';
    var locText = j.city + ', ' + j.province + (j.address ? ' (' + j.address + ')' : '');
    var precision = j.location_precision === 'kota' ? 'Titik di peta = pusat kota, bukan alamat kantor.' : '';

    var html =
      '<span class="tag ' + (off ? 'off' : 'ok') + '">' + (off ? 'Ditutup' : 'Aktif') + '</span> ' +
      '<span class="tag">' + esc(j.category) + '</span>' +
      '<h2>' + esc(j.title) + '</h2><div class="co">' + esc(j.company) + '</div>' +
      '<dl class="kv">' +
      kv('Lokasi', locText) +
      (km != null ? kv('Jarak', fmtKm(km) + ' dari ' + (state.searchPos ? state.searchPos.label : 'lokasi Anda')) : '') +
      kv('Gaji', j.salary) + kv('Tipe', j.type + ' · ' + j.work_mode) + kv('Jam kerja', j.hours) +
      kv('Pendidikan', j.education) + kv('Pengalaman', j.experience) +
      kv('Diposting', fmtDate(j.posted, j.posted_approx)) + kv('Dicek', fmtDate(j.checked)) + kv('Sumber', j.source) +
      '</dl>' +
      '<h4>Syarat</h4>' + ul(j.requirements) +
      (j.tasks && j.tasks.length ? '<h4>Tugas</h4>' + ul(j.tasks) : '') +
      (j.benefits && j.benefits.length ? '<h4>Benefit</h4>' + ul(j.benefits) : '') +
      (precision ? '<div class="warn">' + esc(precision) + '</div>' : '') +
      (off ? '<div class="warn">Lowongan ini sudah tidak menerima lamaran baru (arsip).</div>' : '') +
      '<div class="warn">Jangan bayar apa pun untuk melamar kerja. Verifikasi iklan lewat tautan sumber.</div>' +
      '<div class="actions">' +
      '<button type="button" class="act-main" data-act="open">Buka di ' + esc(j.source) + '</button>' +
      '<button type="button" class="act-sec' + (state.saved.has(j.id) ? ' on' : '') + '" data-act="save">' +
      (state.saved.has(j.id) ? '★ Tersimpan' : '☆ Simpan') + '</button>' +
      '</div>';

    $('sheetBody').innerHTML = html;
    $('sheetBody').scrollTop = 0;
    $('sheet').hidden = false;
    document.body.classList.add('sheet-open');
    if (state.tab === 'map') map.panTo([j.lat, j.lng], { animate: true });
  }

  function closeDetail() {
    $('sheet').hidden = true;
    document.body.classList.remove('sheet-open');
    state.openJobId = null;
  }

  function openExternal(url) {
    if (!/^https:\/\//.test(url)) return;
    var B = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
    if (B && B.open) { B.open({ url: url }).catch(function () { window.open(url, '_blank'); }); }
    else window.open(url, '_blank', 'noopener');
  }

  function toggleSave(id) {
    if (state.saved.has(id)) state.saved.delete(id); else state.saved.add(id);
    safeSet(SAVED_KEY, JSON.stringify(Array.from(state.saved)));
    updateStats();
    if (state.openJobId === id) openDetail(id);
    if (state.tab === 'saved') renderSaved();
  }

  // ---------- GPS ----------
  function getPosition() {
    var cap = window.Capacitor;
    var G = cap && cap.Plugins && cap.Plugins.Geolocation;
    var native = cap && cap.isNativePlatform && cap.isNativePlatform();
    if (G && native) {
      return G.requestPermissions().catch(function () { return null; }).then(function () {
        return G.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
      }).then(function (p) { return { lat: p.coords.latitude, lng: p.coords.longitude }; });
    }
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) { reject(new Error('Perangkat tidak mendukung GPS')); return; }
      navigator.geolocation.getCurrentPosition(
        function (p) { resolve({ lat: p.coords.latitude, lng: p.coords.longitude }); },
        reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    });
  }

  function locate() {
    toast('Mencari posisi Anda…', 6000);
    return getPosition().then(function (pos) {
      state.userPos = pos;
      state.searchPos = null;
      searchLayer.clearLayers();
      meLayer.clearLayers();
      L.marker([pos.lat, pos.lng], {
        icon: L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }),
        interactive: false, keyboard: false
      }).addTo(meLayer);
      map.flyTo([pos.lat, pos.lng], 13, { duration: 1 });
      $('gpsBanner').hidden = true;
      safeSet(BANNER_KEY, '1');
      renderMarkers();
      toast('Posisi ditemukan');
    }).catch(function (err) {
      var denied = err && (err.code === 1 || /denied|izin/i.test(String(err.message || err)));
      toast(denied ? 'Izin lokasi ditolak. Aktifkan di Pengaturan, atau cari daerah secara manual.'
                   : 'Tidak bisa mendapatkan posisi. Nyalakan GPS atau cari daerah manual.', 4500);
    });
  }

  // ---------- cari daerah ----------
  function shortLabel(r, q) {
    var a = r.address || {};
    var name = a.city || a.town || a.municipality || a.county || a.village || a.suburb || a.state || r.name;
    var prov = a.state && a.state !== name ? ', ' + a.state : '';
    return (name || q) + prov;
  }

  function searchPlace(q) {
    q = (q || '').trim();
    if (!q) { toast('Ketik nama kota atau daerah dulu'); return; }
    toast('Mencari "' + q + '"…', 6000);
    var url = NOMINATIM + '?format=jsonv2&limit=1&addressdetails=1&countrycodes=id&accept-language=id&q=' + encodeURIComponent(q);
    fetchJson(url, 10000).then(function (res) {
      if (!res || !res.length) { toast('Daerah "' + q + '" tidak ditemukan'); return; }
      var r = res[0];
      var pos = { lat: parseFloat(r.lat), lng: parseFloat(r.lon), label: shortLabel(r, q) };
      state.searchPos = pos;
      searchLayer.clearLayers();
      L.circleMarker([pos.lat, pos.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#f5b72b', fillOpacity: 1 }).addTo(searchLayer);
      map.flyTo([pos.lat, pos.lng], 12, { duration: 1 });
      renderMarkers();
      var near = state.jobs.filter(function (j) {
        return j.status === 'aktif' && haversine(pos, { lat: j.lat, lng: j.lng }) <= NEAR_KM;
      }).length;
      toast(near ? near + ' lowongan aktif dekat ' + pos.label
                 : 'Belum ada lowongan aktif dalam ' + NEAR_KM + ' km dari ' + pos.label, 4200);
      $('searchInput').blur();
    }).catch(function () {
      toast('Pencarian daerah gagal. Periksa koneksi internet.', 4000);
    });
  }

  // ---------- pindai sekitar ----------
  function scan() {
    var base = basePos();
    if (!base) {
      toast('Pilih daerah atau nyalakan GPS dulu');
      return;
    }
    var items = visibleJobs().filter(function (it) { return it.job.status === 'aktif'; });
    if (!items.length) {
      toast('Belum ada lowongan aktif untuk filter ini');
      return;
    }
    var nearest = items.slice(0, 5);
    var pts = [[base.lat, base.lng]].concat(nearest.map(function (it) { return [it.job.lat, it.job.lng]; }));
    map.fitBounds(L.latLngBounds(pts), { padding: [70, 70], maxZoom: 13 });
    var d = nearest[0];
    toast('Terdekat: ' + d.job.title + ' - ' + d.job.company + ' (' + fmtKm(d.km) + ')', 4500);
    setTab('list');
  }

  // ---------- init ----------
  function measureHud() {
    var h = $('hud').offsetHeight;
    document.documentElement.style.setProperty('--hud-h', h + 'px');
  }

  function initMap() {
    map = L.map('map', { zoomControl: false, attributionControl: true, minZoom: 4, worldCopyJump: false })
      .setView(INDONESIA_CENTER, 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);
    cluster = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 55, spiderfyOnMaxZoom: true,
      iconCreateFunction: clusterIcon
    });
    map.addLayer(cluster);
    meLayer = L.layerGroup().addTo(map);
    searchLayer = L.layerGroup().addTo(map);
    map.on('click', closeDetail);
  }

  function bind() {
    $('zoomIn').addEventListener('click', function () { map.zoomIn(); });
    $('zoomOut').addEventListener('click', function () { map.zoomOut(); });
    $('btnGps').addEventListener('click', locate);
    $('btnAllowGps').addEventListener('click', locate);
    $('btnScan').addEventListener('click', scan);
    $('btnCloseBanner').addEventListener('click', function () {
      $('gpsBanner').hidden = true; safeSet(BANNER_KEY, '1');
    });
    $('btnFull').addEventListener('click', function () {
      var on = document.body.classList.toggle('full');
      $('btnFull').textContent = on ? '⤡ Tampilkan Panel' : '⤢ Peta Penuh';
      setTimeout(function () { map.invalidateSize(); }, 80);
    });
    $('btnInfoTop').addEventListener('click', function () { setTab('info'); });
    $('panelClose').addEventListener('click', function () { setTab('map'); });
    $('searchForm').addEventListener('submit', function (e) {
      e.preventDefault(); searchPlace($('searchInput').value);
    });

    $('nav').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-tab]');
      if (b) setTab(b.getAttribute('data-tab'));
    });

    $('chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip');
      if (!b) return;
      if (b.hasAttribute('data-arch')) state.showArchive = !state.showArchive;
      else state.category = b.getAttribute('data-cat');
      renderChips();
      renderMarkers();
    });

    $('panelBody').addEventListener('click', function (e) {
      var c = e.target.closest('.card');
      if (!c) return;
      var id = c.getAttribute('data-id');
      var j = state.jobs.find(function (x) { return x.id === id; });
      if (j) {
        state.tab = 'map';
        document.querySelectorAll('#nav button').forEach(function (b) {
          b.classList.toggle('on', b.getAttribute('data-tab') === 'map');
        });
        $('panel').hidden = true;
        document.body.classList.remove('panel-open');
        map.invalidateSize();
        map.setView([j.lat, j.lng], Math.max(map.getZoom(), 12));
        openDetail(id);
      }
    });

    $('sheetBody').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-act]');
      if (!b || !state.openJobId) return;
      var j = state.jobs.find(function (x) { return x.id === state.openJobId; });
      if (b.getAttribute('data-act') === 'open' && j) openExternal(j.url);
      if (b.getAttribute('data-act') === 'save') toggleSave(state.openJobId);
    });

    var grab = document.querySelector('.sheet-grab');
    grab.addEventListener('click', closeDetail);

    window.addEventListener('resize', function () { measureHud(); map.invalidateSize(); });
  }

  function init() {
    var saved = safeGet(SAVED_KEY);
    try { state.saved = new Set(JSON.parse(saved || '[]')); } catch (e) { state.saved = new Set(); }

    initMap();
    bind();
    measureHud();

    loadJobs().then(function () {
      var ids = new Set(state.jobs.map(function (j) { return j.id; }));
      state.saved.forEach(function (id) { if (!ids.has(id)) state.saved.delete(id); });
      renderChips();
      renderMarkers();
      measureHud();
      if (!safeGet(BANNER_KEY)) $('gpsBanner').hidden = false;
    }).catch(function () {
      toast('Gagal memuat data lowongan. Periksa koneksi lalu buka ulang aplikasi.', 6000);
    });
  }

  if (typeof L === 'undefined') {
    document.body.insertAdjacentHTML('beforeend',
      '<p style="position:fixed;inset:40% 16px auto;text-align:center">Pustaka peta belum disiapkan. Jalankan <code>npm run prepare:www</code>.</p>');
    return;
  }
  init();
})();
