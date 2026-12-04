/* Sumber lowongan online. Tiap sumber dinormalisasi lewat SLCore, di-cache, dan gagalnya
   satu sumber tidak mematikan yang lain. */
(function (root) {
  'use strict';

  var Core = root.SLCore, N = root.SLNative;
  var REMOTE_JOBS_URL = 'https://raw.githubusercontent.com/ky7ra-ai/Si-Loker/main/www/data/jobs.json';
  var LOCAL_JOBS_URL = 'data/jobs.json';
  var TTL = { remotive: 12 * 3600e3, jsearch: 24 * 3600e3, jooble: 12 * 3600e3 };
  var CACHE_INDEX = 'siloker.cidx';
  var MAX_CACHE_ENTRIES = 10;

  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
      p.then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }

  function getJSON(url, opts, ms) {
    return withTimeout(root.fetch(url, opts || {}), ms || 15000).then(function (r) {
      if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      return r.json();
    });
  }

  function friendly(e) {
    var s = e && e.status;
    if (s === 401 || s === 403) return 'API key ditolak';
    if (s === 429) return 'Kuota/batas permintaan habis';
    if (s >= 500) return 'Server sumber sedang bermasalah';
    if (e && e.message === 'timeout') return 'Koneksi terlalu lambat';
    return 'Gagal terhubung';
  }

  // ---------- cache (localStorage) ----------
  function cacheKey(id, ctx) { return 'siloker.c.' + id + '.' + Core.norm([ctx.q, ctx.city].join('|')).replace(/ /g, '_').slice(0, 60); }

  function readIndex() { try { return JSON.parse(N.store.cacheGet(CACHE_INDEX) || '[]'); } catch (e) { return []; } }

  function cacheGet(key, ttl) {
    try {
      var raw = N.store.cacheGet(key);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || Date.now() - o.t > ttl) return null;
      return o;
    } catch (e) { return null; }
  }

  function cacheSet(key, jobs) {
    try {
      var slim = jobs.slice(0, 60).map(function (j) { var c = Object.assign({}, j); c.description = (c.description || '').slice(0, 2500); return c; });
      N.store.cacheSet(key, JSON.stringify({ t: Date.now(), jobs: slim }));
      var idx = readIndex().filter(function (k) { return k !== key; });
      idx.push(key);
      while (idx.length > MAX_CACHE_ENTRIES) N.store.cacheDel(idx.shift());
      N.store.cacheSet(CACHE_INDEX, JSON.stringify(idx));
    } catch (e) { /* penyimpanan penuh: abaikan */ }
  }

  function clearCache() {
    readIndex().forEach(function (k) { N.store.cacheDel(k); });
    N.store.cacheDel(CACHE_INDEX);
  }

  /** Semua lowongan online yang pernah di-cache dan belum kedaluwarsa (untuk tampilan awal saat offline). */
  function cachedJobs() {
    var out = [];
    readIndex().forEach(function (k) {
      var id = k.split('.')[2];
      var hit = cacheGet(k, (TTL[id] || 12 * 3600e3) * 14);
      if (hit) out = out.concat(hit.jobs);
    });
    return out;
  }

  // ---------- penyedia ----------
  var PROVIDERS = [
    {
      id: 'remotive', name: 'Remotive', note: 'Lowongan remote (tanpa API key)', needsKey: false,
      enabled: function (s) { return s.remotive !== false; },
      run: function (ctx) {
        var url = 'https://remotive.com/api/remote-jobs?limit=60' + (ctx.q ? '&search=' + encodeURIComponent(ctx.q) : '');
        return getJSON(url, {}, 15000).then(function (d) {
          return (d.jobs || []).filter(Core.remotiveEligible).map(Core.fromRemotive);
        });
      }
    },
    {
      id: 'jsearch', name: 'JSearch', note: 'LinkedIn, Indeed, Glassdoor (butuh API key)', needsKey: true,
      enabled: function (s) { return !!s.jsearchKey; },
      run: function (ctx, s) {
        var where = ctx.city ? ctx.city + ', Indonesia' : 'Indonesia';
        var url = 'https://api.openwebninja.com/jsearch/search-v2?query=' + encodeURIComponent((ctx.q || 'lowongan kerja') + ' in ' + where) +
          '&country=id&language=id&date_posted=month';
        return getJSON(url, { headers: { 'x-api-key': s.jsearchKey } }, 20000).then(function (d) {
          var arr = Array.isArray(d.data) ? d.data : (d.data && d.data.jobs) || d.jobs || [];
          return arr.map(Core.fromJSearch).filter(function (j) { return j.url; });
        });
      }
    },
    {
      id: 'jooble', name: 'Jooble', note: 'Agregator lowongan Indonesia (butuh API key)', needsKey: true,
      enabled: function (s) { return !!s.joobleKey; },
      run: function (ctx, s) {
        var body = { keywords: ctx.q || 'kerja', location: ctx.city || 'Indonesia', page: 1, ResultOnPage: 40 };
        if (ctx.city) body.radius = '40';
        return getJSON('https://id.jooble.org/api/' + encodeURIComponent(s.joobleKey), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        }, 20000).then(function (d) {
          return (d.jobs || []).map(Core.fromJooble).filter(function (j) { return j.url; });
        });
      }
    }
  ];

  /**
   * Jalankan semua sumber yang aktif. ctx = {q, city, force}, settings = {remotive, jsearchKey, joobleKey}
   * Mengembalikan {jobs, statuses}.
   */
  function searchAll(ctx, settings) {
    var jobs = [], statuses = [];
    var tasks = PROVIDERS.map(function (p) {
      if (!p.enabled(settings)) {
        statuses.push({ id: p.id, name: p.name, state: 'off', count: 0 });
        return Promise.resolve();
      }
      var key = cacheKey(p.id, ctx);
      if (!ctx.force) {
        var hit = cacheGet(key, TTL[p.id]);
        if (hit) {
          jobs = jobs.concat(hit.jobs);
          statuses.push({ id: p.id, name: p.name, state: 'cached', count: hit.jobs.length, at: hit.t });
          return Promise.resolve();
        }
      }
      return p.run(ctx, settings).then(function (list) {
        cacheSet(key, list);
        jobs = jobs.concat(list);
        statuses.push({ id: p.id, name: p.name, state: 'ok', count: list.length, at: Date.now() });
      }).catch(function (e) {
        var stale = cacheGet(key, 1e15);
        if (stale) jobs = jobs.concat(stale.jobs);
        statuses.push({ id: p.id, name: p.name, state: 'error', count: stale ? stale.jobs.length : 0, message: friendly(e) + (stale ? ' (memakai data tersimpan)' : '') });
      });
    });
    return Promise.all(tasks).then(function () { return { jobs: jobs, statuses: statuses }; });
  }

  /** Data bawaan: dari GitHub (bisa diperbarui tanpa APK baru), lalu salinan di dalam aplikasi. */
  function loadBase() {
    function ok(d) { return d && Array.isArray(d.jobs) && d.jobs.every(function (j) { return j && j.id && j.title; }); }
    return getJSON(REMOTE_JOBS_URL, { cache: 'no-cache' }, 6000)
      .then(function (d) { if (!ok(d)) throw new Error('format'); return { d: d, from: 'online' }; })
      .catch(function () { return getJSON(LOCAL_JOBS_URL, { cache: 'no-cache' }, 8000).then(function (d) { if (!ok(d)) throw new Error('format'); return { d: d, from: 'lokal' }; }); })
      .then(function (r) { return { jobs: r.d.jobs.map(Core.fromStatic), meta: r.d.meta || {}, from: r.from }; });
  }

  root.SLSources = { PROVIDERS: PROVIDERS, searchAll: searchAll, loadBase: loadBase, cachedJobs: cachedJobs, clearCache: clearCache };
})(typeof self !== 'undefined' ? self : this);
