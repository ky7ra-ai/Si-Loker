/* Jembatan ke fitur Android (Capacitor) dengan cadangan untuk browser biasa.
   Penting: plugin diambil lewat registerPlugin() karena aplikasi ini tanpa bundler. */
(function (root) {
  'use strict';

  var Cap = root.Capacitor || null;
  var isNative = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
  var cache = {};

  function plugin(name) {
    if (cache[name] !== undefined) return cache[name];
    var p = null;
    try {
      if (Cap) {
        if (Cap.Plugins && Cap.Plugins[name]) p = Cap.Plugins[name];
        else if (typeof Cap.registerPlugin === 'function') p = Cap.registerPlugin(name);
      }
    } catch (e) { p = null; }
    cache[name] = p;
    return p;
  }

  // ---------- penyimpanan ----------
  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* abaikan */ } }
  function lsDel(k) { try { root.localStorage.removeItem(k); } catch (e) { /* abaikan */ } }

  var store = {
    get: function (k) {
      var P = isNative ? plugin('Preferences') : null;
      if (!P) return Promise.resolve(lsGet(k));
      return P.get({ key: k }).then(function (r) { return r && r.value != null ? r.value : lsGet(k); }).catch(function () { return lsGet(k); });
    },
    set: function (k, v) {
      lsSet(k, v);
      var P = isNative ? plugin('Preferences') : null;
      return P ? P.set({ key: k, value: v }).catch(function () { }) : Promise.resolve();
    },
    remove: function (k) {
      lsDel(k);
      var P = isNative ? plugin('Preferences') : null;
      return P ? P.remove({ key: k }).catch(function () { }) : Promise.resolve();
    },
    cacheGet: lsGet, cacheSet: lsSet, cacheDel: lsDel
  };

  // ---------- GPS ----------
  function geoError(code, message) { var e = new Error(message || code); e.code = code; return e; }

  function classify(e) {
    if (e && typeof e.code === 'string') return e;
    var msg = String((e && (e.message || e.errorMessage)) || e || '');
    if (e && typeof e.code === 'number') {
      if (e.code === 1) return geoError('DENIED', msg);
      if (e.code === 3) return geoError('TIMEOUT', msg);
      return geoError('UNAVAILABLE', msg);
    }
    if (/not enabled|disabled|location services/i.test(msg)) return geoError('DISABLED', msg);
    if (/denied|permission|izin/i.test(msg)) return geoError('DENIED', msg);
    if (/timeout|timed out/i.test(msg)) return geoError('TIMEOUT', msg);
    return geoError('UNAVAILABLE', msg);
  }

  /** true/false bila bisa dicek, null bila tidak diketahui. */
  function locationEnabled() {
    var D = isNative ? plugin('DeviceSettings') : null;
    if (!D || typeof D.isLocationEnabled !== 'function') return Promise.resolve(null);
    return D.isLocationEnabled().then(function (r) { return !!(r && r.enabled); }).catch(function () { return null; });
  }

  function nativePosition() {
    var G = plugin('Geolocation');
    if (!G) return Promise.reject(geoError('UNAVAILABLE', 'Plugin lokasi tidak tersedia'));
    function toPos(p) { return { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }; }
    return locationEnabled().then(function (on) {
      if (on === false) throw geoError('DISABLED', 'GPS perangkat mati');
      return G.checkPermissions().catch(function () { return { location: 'prompt' }; });
    }).then(function (st) {
      if (st && (st.location === 'granted' || st.coarseLocation === 'granted')) return null;
      return G.requestPermissions({ permissions: ['location'] }).then(function (r) {
        if (!(r && (r.location === 'granted' || r.coarseLocation === 'granted'))) throw geoError('DENIED', 'Izin lokasi ditolak');
      });
    }).then(function () {
      return G.getCurrentPosition({ enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }).then(toPos).catch(function (e) {
        var c = classify(e);
        if (c.code === 'TIMEOUT' || c.code === 'UNAVAILABLE') {
          // di dalam gedung sinyal GPS lemah: coba lokasi dari jaringan
          return G.getCurrentPosition({ enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }).then(toPos);
        }
        throw c;
      });
    }).catch(function (e) { throw classify(e); });
  }

  function webPosition() {
    return new Promise(function (resolve, reject) {
      if (!root.navigator || !root.navigator.geolocation) { reject(geoError('UNAVAILABLE', 'Peramban tidak mendukung lokasi')); return; }
      root.navigator.geolocation.getCurrentPosition(
        function (p) { resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); },
        function (e) { reject(classify(e)); },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
    });
  }

  function getPosition() { return isNative ? nativePosition() : webPosition(); }

  function openLocationSettings() {
    var D = isNative ? plugin('DeviceSettings') : null;
    if (!D || typeof D.openLocationSettings !== 'function') return Promise.resolve(false);
    return D.openLocationSettings().then(function () { return true; }).catch(function () { return false; });
  }
  function openAppSettings() {
    var D = isNative ? plugin('DeviceSettings') : null;
    if (!D || typeof D.openAppSettings !== 'function') return Promise.resolve(false);
    return D.openAppSettings().then(function () { return true; }).catch(function () { return false; });
  }

  /** Perkiraan kasar dari alamat IP (cadangan bila GPS tidak bisa dipakai). */
  function ipLocation() {
    return root.fetch('https://ipwho.is/').then(function (r) { return r.json(); }).then(function (d) {
      if (!d || d.success === false || typeof d.latitude !== 'number') throw new Error('gagal');
      return { lat: d.latitude, lng: d.longitude, accuracy: 25000, city: d.city || '', region: d.region || '' };
    });
  }

  // ---------- browser, bagikan, siklus hidup ----------
  function openUrl(url) {
    if (!/^https:\/\//i.test(url || '')) return;
    var B = isNative ? plugin('Browser') : null;
    if (B && typeof B.open === 'function') { B.open({ url: url }).catch(function () { root.open(url, '_blank'); }); return; }
    root.open(url, '_blank', 'noopener');
  }

  function share(data) {
    var S = isNative ? plugin('Share') : null;
    if (S && typeof S.share === 'function') return S.share(data).then(function () { return 'shared'; }).catch(function () { return 'cancel'; });
    if (root.navigator && root.navigator.share) return root.navigator.share(data).then(function () { return 'shared'; }).catch(function () { return 'cancel'; });
    var text = [data.title, data.text, data.url].filter(Boolean).join('\n');
    if (root.navigator && root.navigator.clipboard) return root.navigator.clipboard.writeText(text).then(function () { return 'copied'; }).catch(function () { return 'fail'; });
    return Promise.resolve('fail');
  }

  function onResume(cb) {
    root.document.addEventListener('visibilitychange', function () { if (!root.document.hidden) cb(); });
  }

  root.SLNative = {
    isNative: isNative, plugin: plugin, store: store,
    getPosition: getPosition, locationEnabled: locationEnabled,
    openLocationSettings: openLocationSettings, openAppSettings: openAppSettings, ipLocation: ipLocation,
    openUrl: openUrl, share: share, onResume: onResume
  };
})(typeof self !== 'undefined' ? self : this);
