/* Tab "Tentang Saya": data diri, pendidikan, pengalaman, keahlian, hobi + pengaturan sumber lowongan.
   Semua data tersimpan hanya di perangkat. Dipakai app.js lewat SLProfile.install(ctx). */
(function (root) {
  'use strict';
  var UI = root.SLUI, Core = root.SLCore, Cities = root.SLCities, N = root.SLNative;
  var ic = UI.ic, esc = UI.esc;

  var HOBBY_SUGGEST = ['Membaca', 'Menulis', 'Fotografi', 'Desain grafis', 'Video editing', 'Coding', 'Gaming', 'Memasak', 'Musik', 'Olahraga',
    'Traveling', 'Berkebun', 'Public speaking', 'Volunteering', 'Menggambar', 'Blogging', 'Bersepeda', 'Futsal'];
  var TITLE_SUGGEST = ['Admin', 'Customer Service', 'Staff Marketing', 'Sales', 'Kasir', 'Barista', 'Content Creator', 'Graphic Designer',
    'Web Developer', 'Data Analyst', 'Akuntan', 'Staff HRD', 'Guru', 'Driver', 'Security', 'Operator Produksi', 'Staff Gudang', 'Waiter'];
  var TYPES = ['Full-time', 'Part-time', 'Kontrak', 'Magang', 'Freelance'];

  var ctx = null, host = null;

  function clean(v) { return String(v == null ? '' : v).trim(); }

  function fmtDate(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return '';
    var bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    return parseInt(m[3], 10) + ' ' + bln[parseInt(m[2], 10) - 1] + ' ' + m[1];
  }

  function save(p) { ctx.saveProfile(p); render(); }

  // ---------- tampilan ----------
  function sectionHead(icon, title, act, label) {
    return '<div class="me-ch"><span class="ci">' + ic(icon, 18) + '</span><h3>' + esc(title) + '</h3>' +
      (act ? '<button class="add" data-pf="' + act + '">' + ic(label === 'Ubah' ? 'edit' : 'plus', 14) + esc(label) + '</button>' : '') + '</div>';
  }

  function tagsCard(icon, title, act, list, emptyText) {
    return '<div class="me-card">' + sectionHead(icon, title, act, list.length ? 'Ubah' : 'Tambah') +
      (list.length ? '<div class="pills" style="margin-top:2px">' + list.map(function (t) { return '<span class="pill">' + esc(t) + '</span>'; }).join('') + '</div>'
        : '<p class="me-empty">' + esc(emptyText) + '</p>') + '</div>';
  }

  function render() {
    var p = ctx.profile(), comp = Core.profileCompleteness(p);
    var age = Core.ageFrom(p.birthDate);
    var years = Core.yearsOfExperience(p.work);
    var sub = [age != null ? age + ' tahun' : '', p.city, years ? years + ' th pengalaman' : ''].filter(Boolean).join(' · ');

    var h = '<div class="me-hero"><div class="me-row"><div class="me-av">' + esc((p.name || '?').trim().charAt(0).toUpperCase() || '?') + '</div>' +
      '<div style="min-width:0"><h2>' + esc(p.name || 'Lengkapi profilmu') + '</h2><p>' + esc(sub || 'Isi data dirimu untuk mendapat lowongan yang cocok') + '</p></div></div>' +
      '<div class="prog"><div class="prog-top"><span>Kelengkapan profil</span><span>' + comp.percent + '%</span></div>' +
      '<div class="prog-bar"><i style="width:' + comp.percent + '%"></i></div>' +
      (comp.missing.length ? '<small>Belum diisi: ' + esc(comp.missing.slice(0, 3).join(', ')) + (comp.missing.length > 3 ? ', dll.' : '') + '</small>' : '<small>Profil lengkap. Rekomendasi akan makin akurat.</small>') +
      '</div></div>';

    // data diri
    var kv = [
      ['Nama', p.name], ['Tempat lahir', p.birthPlace], ['Tanggal lahir', fmtDate(p.birthDate) + (age != null ? ' (' + age + ' th)' : '')],
      ['Jenis kelamin', p.gender], ['Kota domisili', p.city], ['Telepon', p.phone], ['Email', p.email]
    ].filter(function (r) { return clean(r[1]); });
    h += '<div class="me-card">' + sectionHead('user', 'Data Diri', 'personal', 'Ubah') +
      (kv.length ? '<dl class="me-kv">' + kv.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>' : '<p class="me-empty">Nama, tempat & tanggal lahir, kota domisili, dan kontak.</p>') +
      (p.about ? '<p class="d-text" style="margin-top:12px">' + esc(p.about) + '</p>' : '') + '</div>';

    // pendidikan
    h += '<div class="me-card">' + sectionHead('book', 'Riwayat Pendidikan', 'edu-add', 'Tambah') +
      (p.education.length ? p.education.map(function (e, i) {
        var yrs = [e.startYear, e.endYear].filter(Boolean).join(' – ');
        return '<button class="me-item" data-pf="edu-edit" data-i="' + i + '"><div class="t"><b>' + esc(e.school) + '</b><span>' +
          esc([e.level, e.major].filter(Boolean).join(' · ') + (yrs ? ' · ' + yrs : '') + (e.gpa ? ' · IPK/Nilai ' + e.gpa : '')) + '</span></div>' + ic('right', 18) + '</button>';
      }).join('') : '<p class="me-empty">Tambahkan SMA/SMK, kuliah, atau kursus yang pernah kamu ikuti.</p>') + '</div>';

    // pengalaman
    h += '<div class="me-card">' + sectionHead('briefcase', 'Riwayat Pekerjaan', 'work-add', 'Tambah') +
      (p.work.length ? p.work.map(function (w, i) {
        var yrs = (w.startYear || '?') + ' – ' + (w.current ? 'sekarang' : (w.endYear || '?'));
        return '<button class="me-item" data-pf="work-edit" data-i="' + i + '"><div class="t"><b>' + esc(w.title) + '</b><span>' + esc(w.company + ' · ' + yrs) + '</span></div>' + ic('right', 18) + '</button>';
      }).join('') : '<p class="me-empty">Magang, freelance, dan pekerjaan paruh waktu juga dihitung.</p>') + '</div>';

    h += tagsCard('award', 'Keahlian', 'skills', p.skills, 'Ini yang paling berpengaruh pada rekomendasi lowongan. Tambahkan minimal 3.');
    h += tagsCard('heart', 'Hobi', 'hobbies', p.hobbies, 'Hobi membantu menemukan lowongan yang sejalan dengan minatmu.');
    h += tagsCard('star', 'Posisi yang Diincar', 'titles', p.desiredTitles, 'Contoh: Admin, Barista, Web Developer.');

    var prefs = p.prefs || {};
    var prefTxt = [].concat(prefs.types || [], prefs.remote ? ['Mau remote'] : []);
    h += tagsCard('sliders', 'Preferensi Kerja', 'prefs', prefTxt, 'Pilih tipe kerja yang kamu mau dan apakah terbuka untuk remote.');

    h += '<div class="me-links">' +
      '<button class="me-link" data-pf="settings"><span class="ci">' + ic('globe', 18) + '</span>Sumber lowongan online' + ic('right', 18, 'end') + '</button>' +
      '<button class="me-link" data-pf="about"><span class="ci">' + ic('info', 18) + '</span>Tentang aplikasi & privasi' + ic('right', 18, 'end') + '</button>' +
      '<button class="me-link danger" data-pf="wipe"><span class="ci">' + ic('trash', 18) + '</span>Hapus semua data saya</button></div>' +
      '<p class="privacy">Data profilmu hanya disimpan di perangkat ini dan dipakai untuk menghitung kecocokan di dalam aplikasi. Tidak dikirim ke server mana pun.</p>';

    host.innerHTML = h;
  }

  // ---------- formulir ----------
  function editPersonal() {
    var p = ctx.profile();
    UI.openForm({
      title: 'Data Diri', saveText: 'Simpan',
      intro: 'Isi seperlunya. Semua data hanya tersimpan di perangkat ini.',
      values: p,
      fields: [
        { key: 'name', label: 'Nama lengkap', required: true, placeholder: 'Contoh: Rina Maharani' },
        { key: 'birthPlace', label: 'Tempat lahir', placeholder: 'Contoh: Bandung' },
        { key: 'birthDate', label: 'Tanggal lahir', type: 'date' },
        { key: 'gender', label: 'Jenis kelamin', type: 'select', options: ['', 'Laki-laki', 'Perempuan'] },
        { key: 'city', label: 'Kota domisili', placeholder: 'Contoh: Surabaya' },
        { key: 'phone', label: 'Nomor telepon', placeholder: '08xxxxxxxxxx' },
        { key: 'email', label: 'Email', type: 'email', placeholder: 'nama@email.com' },
        { key: 'about', label: 'Tentang saya (singkat)', type: 'textarea', rows: 4, max: 400, placeholder: 'Ceritakan dirimu dalam 2–3 kalimat.' }
      ],
      onSave: function (v) {
        var np = Object.assign({}, ctx.profile(), {
          name: v.name, birthPlace: v.birthPlace, birthDate: v.birthDate, gender: v.gender,
          city: v.city, phone: v.phone, email: v.email, about: v.about
        });
        var c = v.city ? (Cities.findInText(v.city) || Cities.search(v.city, 1)[0]) : null;
        if (c) { np.lat = c.lat; np.lng = c.lng; if (c.name.toLowerCase() !== v.city.toLowerCase()) np.city = v.city; }
        else if (!v.city) { np.lat = null; np.lng = null; }
        save(np);
        UI.toast('Data diri disimpan');
      }
    });
  }

  function editEdu(i) {
    var p = ctx.profile(), cur = i != null ? p.education[i] : null;
    UI.openForm({
      title: cur ? 'Ubah Pendidikan' : 'Tambah Pendidikan',
      values: cur || {},
      fields: [
        { key: 'level', label: 'Jenjang', type: 'select', required: true, options: [''].concat(Core.EDU_LEVELS) },
        { key: 'school', label: 'Nama sekolah / kampus', required: true, placeholder: 'Contoh: SMK Negeri 1 Malang' },
        { key: 'major', label: 'Jurusan', placeholder: 'Contoh: Akuntansi' },
        { key: 'startYear', label: 'Tahun masuk', type: 'number', max: 4, placeholder: '2018' },
        { key: 'endYear', label: 'Tahun lulus (kosongkan jika masih berjalan)', type: 'number', max: 4, placeholder: '2021' },
        { key: 'gpa', label: 'IPK / nilai rata-rata (opsional)', max: 6, placeholder: '3.50' }
      ],
      onDelete: cur ? function () {
        var np = ctx.profile(); np.education.splice(i, 1); save(np); UI.toast('Dihapus'); return true;
      } : null,
      onSave: function (v) {
        var np = ctx.profile();
        if (cur) np.education[i] = v; else np.education.push(v);
        np.education.sort(function (a, b) { return (parseInt(b.endYear, 10) || 9999) - (parseInt(a.endYear, 10) || 9999); });
        save(np);
      }
    });
  }

  function editWork(i) {
    var p = ctx.profile(), cur = i != null ? p.work[i] : null;
    UI.openForm({
      title: cur ? 'Ubah Pekerjaan' : 'Tambah Pekerjaan',
      values: cur || {},
      fields: [
        { key: 'title', label: 'Jabatan', required: true, placeholder: 'Contoh: Staff Admin' },
        { key: 'company', label: 'Perusahaan / tempat kerja', required: true },
        { key: 'startYear', label: 'Tahun mulai', type: 'number', max: 4, placeholder: '2021' },
        { key: 'endYear', label: 'Tahun selesai', type: 'number', max: 4, placeholder: '2023' },
        { key: 'current', label: 'Masih bekerja di sini', type: 'check' },
        { key: 'desc', label: 'Tugas & pencapaian (opsional)', type: 'textarea', rows: 4, max: 500 }
      ],
      onDelete: cur ? function () {
        var np = ctx.profile(); np.work.splice(i, 1); save(np); UI.toast('Dihapus'); return true;
      } : null,
      onSave: function (v) {
        var np = ctx.profile();
        if (v.current) v.endYear = '';
        if (cur) np.work[i] = v; else np.work.push(v);
        np.work.sort(function (a, b) { return (b.current ? 9999 : parseInt(b.endYear, 10) || 0) - (a.current ? 9999 : parseInt(a.endYear, 10) || 0); });
        save(np);
      }
    });
  }

  function editTags(key, title, hint, suggestions, canon, placeholder) {
    UI.openTagEditor({
      title: title, hint: hint, tags: ctx.profile()[key], suggestions: suggestions, canon: canon, placeholder: placeholder,
      onSave: function (tags) {
        var np = ctx.profile(); np[key] = tags; save(np);
        UI.toast(key === 'skills' ? 'Keahlian disimpan. Rekomendasi diperbarui.' : 'Disimpan');
      }
    });
  }

  function editPrefs() {
    var p = ctx.profile(), pr = p.prefs || { types: [], remote: false };
    var fields = TYPES.map(function (t) { return { key: 't_' + t, label: t, type: 'check' }; });
    fields.push({ key: 'remote', label: 'Terbuka untuk kerja remote', type: 'check' });
    var vals = { remote: pr.remote };
    TYPES.forEach(function (t) { vals['t_' + t] = (pr.types || []).indexOf(t) > -1; });
    UI.openForm({
      title: 'Preferensi Kerja', values: vals, fields: fields,
      intro: 'Dipakai untuk menaikkan peringkat lowongan yang sesuai. Kosongkan semua bila tidak punya preferensi.',
      onSave: function (v) {
        var np = ctx.profile();
        np.prefs = { types: TYPES.filter(function (t) { return v['t_' + t]; }), remote: !!v.remote };
        save(np);
      }
    });
  }

  // ---------- pengaturan sumber ----------
  function statusHtml(s) {
    if (!s) return '';
    var map = { ok: ['ok', s.count + ' lowongan'], cached: ['cached', s.count + ' lowongan (tersimpan)'], error: ['err', s.message || 'Gagal'], off: ['off', 'Nonaktif'] };
    var m = map[s.state] || map.off;
    return '<span class="st ' + m[0] + '">' + esc(m[1]) + '</span>';
  }

  function openSettings() {
    var st = ctx.settings(), sts = {};
    (ctx.statuses() || []).forEach(function (s) { sts[s.id] = s; });
    var el = UI.openOverlay('<div class="ov-head"><button class="iconbtn" data-ui="close" aria-label="Kembali">' + ic('back') + '</button><h2>' + ic('globe', 20) + 'Sumber Lowongan</h2><span class="sp"></span></div>' +
      '<div class="ov-body">' +
      '<div class="me-card" style="margin:6px 0 0"><div class="srcrow"><div class="t"><b>Lowongan bawaan (GitHub)</b><span>Data kurasi Si-Loker, diperbarui tanpa perlu APK baru.</span></div></div>' +
      '<div class="srcrow"><div class="t"><b>Remotive</b><span>Lowongan remote dunia yang terbuka untuk Indonesia. Tanpa API key.</span>' + statusHtml(sts.remotive) + '</div>' +
      '<label class="sw"><input type="checkbox" id="s_remotive"' + (st.remotive !== false ? ' checked' : '') + '><i></i></label></div></div>' +

      '<div class="me-card"><div class="me-ch"><span class="ci">' + ic('key', 18) + '</span><h3>JSearch (LinkedIn, Indeed, dll.)</h3></div>' +
      '<p class="help">Agregator yang menarik lowongan dari LinkedIn, Indeed, dan Glassdoor. Daftar gratis di <b>openwebninja.com</b>, salin API key-nya ke sini (paket gratis: 200 permintaan/bulan).</p>' + statusHtml(sts.jsearch) +
      '<div class="fld keyrow" style="margin-top:12px"><label for="s_jsearch">API key JSearch</label><input id="s_jsearch" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(st.jsearchKey || '') + '" placeholder="Tempel API key"><button type="button" data-ui="eye" data-for="s_jsearch" aria-label="Tampilkan">' + ic('eye', 18) + '</button></div></div>' +

      '<div class="me-card"><div class="me-ch"><span class="ci">' + ic('key', 18) + '</span><h3>Jooble</h3></div>' +
      '<p class="help">Agregator lowongan dengan cakupan Indonesia luas. Minta API key gratis di <b>jooble.org/api/about</b> (paket gratis: sekitar 100 permintaan/hari).</p>' + statusHtml(sts.jooble) +
      '<div class="fld keyrow" style="margin-top:12px"><label for="s_jooble">API key Jooble</label><input id="s_jooble" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(st.joobleKey || '') + '" placeholder="Tempel API key"><button type="button" data-ui="eye" data-for="s_jooble" aria-label="Tampilkan">' + ic('eye', 18) + '</button></div></div>' +

      '<div class="notice info">API key disimpan hanya di perangkat ini dan dikirim langsung ke penyedianya. <b>Batang Karir</b> dan <b>LinkedIn</b> tidak menyediakan API publik, jadi LinkedIn hanya bisa dijangkau lewat JSearch. Fitur ini belum bisa diuji dengan key sungguhan oleh pembuat aplikasi; bila ada yang gagal, pesan kesalahannya tampil di atas.</div>' +
      '<button class="btn-ghost" style="width:100%" data-ui="clear">' + ic('refresh', 18) + 'Hapus cache lowongan</button></div>' +
      '<div class="ov-foot"><button class="btn-primary grow" data-ui="save">Simpan & muat ulang</button></div>');

    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ui]');
      if (!b) return;
      var act = b.getAttribute('data-ui');
      if (act === 'close') UI.closeTop();
      if (act === 'eye') { var inp = UI.$('#' + b.getAttribute('data-for'), el); inp.type = inp.type === 'password' ? 'text' : 'password'; }
      if (act === 'clear') { ctx.clearCache(); UI.toast('Cache dihapus'); }
      if (act === 'save') {
        ctx.saveSettings({
          remotive: UI.$('#s_remotive', el).checked,
          jsearchKey: clean(UI.$('#s_jsearch', el).value),
          joobleKey: clean(UI.$('#s_jooble', el).value)
        });
        UI.closeTop();
        ctx.refresh(true);
      }
    });
  }

  function openAbout() {
    UI.openSheet('<div class="sheet-pad"><h3>Si-Loker</h3><p class="help">Pencari lowongan kerja berbasis peta untuk Indonesia.<br><br>' +
      '<b>Sumber data.</b> Lowongan bawaan dikurasi manual dari halaman publik; lowongan online datang dari Remotive, serta JSearch dan Jooble bila kamu memasukkan API key. Selalu cek tautan sumber sebelum melamar, karena iklan bisa sudah ditutup.<br><br>' +
      '<b>Lokasi.</b> Titik di peta adalah pusat kota, bukan alamat kantor, kecuali iklan menyebut alamat.<br><br>' +
      '<b>Privasi.</b> Profil, lowongan tersimpan, dan API key hanya ada di perangkatmu. Lokasi GPS dipakai di dalam aplikasi untuk menentukan kota dan jarak, tidak dikirim ke server kami (kami tidak punya server). Bila GPS tidak bisa dipakai, perkiraan kasar dari alamat IP diminta ke layanan ipwho.is atas persetujuanmu.<br><br>' +
      '<b>Skor kecocokan</b> dihitung di perangkat dari keahlian, posisi, lokasi, pendidikan, pengalaman, dan tipe kerja. Ini perkiraan, bukan jaminan diterima.</p></div>');
  }

  function wipe() {
    UI.confirmBox({ title: 'Hapus semua data?', text: 'Profil, lowongan tersimpan, pengaturan, dan API key di perangkat ini akan dihapus. Tindakan ini tidak bisa dibatalkan.', ok: 'Hapus', danger: true })
      .then(function (ok) { if (ok) ctx.resetAll(); });
  }

  // ---------- pasang ----------
  function install(c) {
    ctx = c;
    host = UI.$('#v-me');
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pf]');
      if (!b) return;
      var a = b.getAttribute('data-pf'), i = b.hasAttribute('data-i') ? +b.getAttribute('data-i') : null;
      if (a === 'personal') editPersonal();
      else if (a === 'edu-add') editEdu(null);
      else if (a === 'edu-edit') editEdu(i);
      else if (a === 'work-add') editWork(null);
      else if (a === 'work-edit') editWork(i);
      else if (a === 'skills') editTags('skills', 'Keahlian', 'Tambahkan keahlian yang kamu kuasai. Nama populer dirapikan otomatis (mis. "js" menjadi "JavaScript").', Core.LEX.map(function (x) { return x.name; }), true, 'Contoh: Excel, Kasir, Python');
      else if (a === 'hobbies') editTags('hobbies', 'Hobi', 'Hobi yang sejalan dengan isi lowongan ikut menaikkan skor kecocokan.', HOBBY_SUGGEST, false, 'Contoh: Fotografi');
      else if (a === 'titles') editTags('desiredTitles', 'Posisi yang Diincar', 'Judul pekerjaan yang ingin kamu lamar.', TITLE_SUGGEST, false, 'Contoh: Admin');
      else if (a === 'prefs') editPrefs();
      else if (a === 'settings') openSettings();
      else if (a === 'about') openAbout();
      else if (a === 'wipe') wipe();
    });
    render();
  }

  root.SLProfile = { install: install, render: render, openSettings: openSettings };
})(window);
