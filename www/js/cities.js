/* Daftar kota Indonesia (offline) untuk: mengenali lokasi di iklan, label lokasi GPS,
   dan pencarian daerah instan. Koordinat = pusat kota (perkiraan). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SLCities = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // [nama, provinsi, lat, lng, [alias...]]
  var RAW = [
    // alias panjang sengaja tidak dipakai: "daerah khusus ibukota jakarta" akan mengalahkan "jakarta selatan"
    ['Jakarta', 'DKI Jakarta', -6.2088, 106.8456, ['dki jakarta']],
    ['Jakarta Selatan', 'DKI Jakarta', -6.2615, 106.8106, ['south jakarta', 'jaksel']],
    ['Jakarta Pusat', 'DKI Jakarta', -6.1862, 106.8341, ['central jakarta', 'jakpus']],
    ['Jakarta Barat', 'DKI Jakarta', -6.1683, 106.7589, ['west jakarta', 'jakbar']],
    ['Jakarta Utara', 'DKI Jakarta', -6.1384, 106.8641, ['north jakarta', 'jakut']],
    ['Jakarta Timur', 'DKI Jakarta', -6.2250, 106.9004, ['east jakarta', 'jaktim']],
    ['Tangerang', 'Banten', -6.1783, 106.6319, []],
    ['Tangerang Selatan', 'Banten', -6.2886, 106.7179, ['south tangerang', 'tangsel']],
    ['Serang', 'Banten', -6.1104, 106.1640, []],
    ['Cilegon', 'Banten', -6.0025, 106.0111, []],
    ['Bekasi', 'Jawa Barat', -6.2383, 106.9756, []],
    ['Cikarang', 'Jawa Barat', -6.2616, 107.1527, []],
    ['Depok', 'Jawa Barat', -6.4025, 106.7942, []],
    ['Bogor', 'Jawa Barat', -6.5950, 106.8166, []],
    ['Bandung', 'Jawa Barat', -6.9175, 107.6191, []],
    ['Cimahi', 'Jawa Barat', -6.8722, 107.5420, []],
    ['Cirebon', 'Jawa Barat', -6.7320, 108.5523, []],
    ['Sukabumi', 'Jawa Barat', -6.9277, 106.9300, []],
    ['Tasikmalaya', 'Jawa Barat', -7.3274, 108.2207, []],
    ['Karawang', 'Jawa Barat', -6.3015, 107.3076, []],
    ['Semarang', 'Jawa Tengah', -6.9667, 110.4167, []],
    ['Surakarta', 'Jawa Tengah', -7.5755, 110.8243, ['solo']],
    ['Magelang', 'Jawa Tengah', -7.4797, 110.2177, []],
    ['Salatiga', 'Jawa Tengah', -7.3305, 110.5084, []],
    ['Kudus', 'Jawa Tengah', -6.8048, 110.8405, []],
    ['Pekalongan', 'Jawa Tengah', -6.8886, 109.6753, []],
    ['Tegal', 'Jawa Tengah', -6.8694, 109.1402, []],
    ['Yogyakarta', 'DI Yogyakarta', -7.7956, 110.3695, ['jogja', 'jogjakarta', 'daerah istimewa yogyakarta', 'diy']],
    ['Surabaya', 'Jawa Timur', -7.2575, 112.7521, []],
    ['Sidoarjo', 'Jawa Timur', -7.4478, 112.7183, []],
    ['Gresik', 'Jawa Timur', -7.1539, 112.6561, []],
    ['Malang', 'Jawa Timur', -7.9666, 112.6326, []],
    ['Kediri', 'Jawa Timur', -7.8480, 112.0178, []],
    ['Jember', 'Jawa Timur', -8.1845, 113.6681, []],
    ['Banyuwangi', 'Jawa Timur', -8.2192, 114.3691, []],
    ['Mojokerto', 'Jawa Timur', -7.4704, 112.4401, []],
    ['Madiun', 'Jawa Timur', -7.6298, 111.5239, []],
    ['Denpasar', 'Bali', -8.6500, 115.2167, ['bali']],
    ['Kuta', 'Bali', -8.7220, 115.1686, ['badung', 'seminyak', 'nusa dua']],
    ['Ubud', 'Bali', -8.5069, 115.2625, ['gianyar']],
    ['Mataram', 'Nusa Tenggara Barat', -8.5833, 116.1167, ['lombok']],
    ['Kupang', 'Nusa Tenggara Timur', -10.1772, 123.6070, []],
    ['Banda Aceh', 'Aceh', 5.5483, 95.3238, []],
    ['Lhokseumawe', 'Aceh', 5.1801, 97.1507, []],
    ['Medan', 'Sumatra Utara', 3.5952, 98.6722, []],
    ['Binjai', 'Sumatra Utara', 3.6001, 98.4854, []],
    ['Pematangsiantar', 'Sumatra Utara', 2.9595, 99.0687, []],
    ['Padang', 'Sumatra Barat', -0.9471, 100.4172, []],
    ['Bukittinggi', 'Sumatra Barat', -0.3055, 100.3692, []],
    ['Pekanbaru', 'Riau', 0.5071, 101.4478, []],
    ['Batam', 'Kepulauan Riau', 1.0456, 104.0305, []],
    ['Tanjung Pinang', 'Kepulauan Riau', 0.9186, 104.4586, ['tanjungpinang']],
    ['Jambi', 'Jambi', -1.6101, 103.6131, []],
    ['Palembang', 'Sumatra Selatan', -2.9761, 104.7754, []],
    ['Bengkulu', 'Bengkulu', -3.8004, 102.2655, []],
    ['Bandar Lampung', 'Lampung', -5.4500, 105.2667, ['lampung']],
    ['Pangkal Pinang', 'Kepulauan Bangka Belitung', -2.1316, 106.1170, ['pangkalpinang']],
    ['Pontianak', 'Kalimantan Barat', -0.0263, 109.3425, []],
    ['Palangka Raya', 'Kalimantan Tengah', -2.2161, 113.9135, ['palangkaraya']],
    ['Banjarmasin', 'Kalimantan Selatan', -3.3194, 114.5908, []],
    ['Banjarbaru', 'Kalimantan Selatan', -3.4572, 114.8103, []],
    ['Balikpapan', 'Kalimantan Timur', -1.2654, 116.8312, []],
    ['Samarinda', 'Kalimantan Timur', -0.4948, 117.1436, []],
    ['Bontang', 'Kalimantan Timur', 0.1334, 117.5000, []],
    ['Tarakan', 'Kalimantan Utara', 3.3000, 117.6333, []],
    ['Manado', 'Sulawesi Utara', 1.4748, 124.8421, []],
    ['Gorontalo', 'Gorontalo', 0.5435, 123.0568, []],
    ['Palu', 'Sulawesi Tengah', -0.8917, 119.8707, []],
    ['Makassar', 'Sulawesi Selatan', -5.1477, 119.4327, []],
    ['Parepare', 'Sulawesi Selatan', -4.0135, 119.6255, []],
    ['Kendari', 'Sulawesi Tenggara', -3.9985, 122.5130, []],
    ['Ambon', 'Maluku', -3.6954, 128.1814, []],
    ['Ternate', 'Maluku Utara', 0.7833, 127.3667, []],
    ['Jayapura', 'Papua', -2.5916, 140.6690, []],
    ['Merauke', 'Papua Selatan', -8.4932, 140.4018, []],
    ['Sorong', 'Papua Barat Daya', -0.8762, 131.2558, []],
    ['Manokwari', 'Papua Barat', -0.8615, 134.0620, []]
  ];

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }

  var LIST = RAW.map(function (r) {
    return { name: r[0], province: r[1], lat: r[2], lng: r[3], keys: [norm(r[0])].concat(r[4].map(norm)) };
  });

  // pasangan (kunci, kota) diurutkan dari yang terpanjang, supaya "Jakarta Selatan" menang atas "Jakarta"
  var KEYS = [];
  LIST.forEach(function (c) { c.keys.forEach(function (k) { KEYS.push({ key: k, city: c }); }); });
  KEYS.sort(function (a, b) { return b.key.length - a.key.length; });

  function pub(c) { return c ? { name: c.name, province: c.province, lat: c.lat, lng: c.lng } : null; }

  /** Cari kota yang disebut di dalam sebuah teks lokasi bebas. */
  function findInText(text) {
    var t = ' ' + norm(text) + ' ';
    if (t.length < 4) return null;
    for (var i = 0; i < KEYS.length; i++) {
      if (t.indexOf(' ' + KEYS[i].key + ' ') > -1) return pub(KEYS[i].city);
    }
    return null;
  }

  /** Saran kota untuk kotak pencarian (awalan dulu, lalu mengandung). */
  function search(q, limit) {
    var n = norm(q);
    if (!n) return [];
    var nameStart = [], aliasStart = [], has = [];
    LIST.forEach(function (c) {
      if (c.keys[0].indexOf(n) === 0) nameStart.push(c);
      else if (c.keys.some(function (k) { return k.indexOf(n) === 0; })) aliasStart.push(c);
      else if (c.keys.some(function (k) { return k.indexOf(n) > -1; })) has.push(c);
    });
    return nameStart.concat(aliasStart, has).slice(0, limit || 6).map(pub);
  }

  function haversine(a, b) {
    var R = 6371, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  /** Kota terdekat dari sebuah koordinat. */
  function nearest(lat, lng) {
    var best = null, bestKm = Infinity;
    LIST.forEach(function (c) {
      var km = haversine({ lat: lat, lng: lng }, c);
      if (km < bestKm) { bestKm = km; best = c; }
    });
    return best ? { city: pub(best), km: bestKm } : null;
  }

  return { list: LIST.map(pub), findInText: findInText, search: search, nearest: nearest, haversine: haversine, norm: norm };
});
