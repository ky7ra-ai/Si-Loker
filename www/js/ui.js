/* Perangkat UI kecil: ikon, toast, overlay/sheet (terhubung ke tombol Kembali Android), formulir, editor tag. */
(function (root) {
  'use strict';
  var doc = root.document;

  var ICONS = {
    home: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
    map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
    bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    pin: '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
    down: '<polyline points="6 9 12 15 18 9"/>',
    right: '<polyline points="9 18 15 12 9 6"/>',
    back: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    briefcase: '<rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus: '<line x1="5" y1="12" x2="19" y2="12"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><line x1="12" y1="1" x2="12" y2="4"/><line x1="12" y1="20" x2="12" y2="23"/><line x1="1" y1="12" x2="4" y2="12"/><line x1="20" y1="12" x2="23" y2="12"/>',
    nav: '<polygon points="3 11 22 2 13 21 11 13 3 11"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    edit: '<path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
    globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
    spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
    award: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
    refresh: '<polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    key: '<path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/>',
    info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
    laptop: '<rect x="3" y="4" width="18" height="12" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/>',
    coffee: '<path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/>',
    building: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><line x1="8" y1="6" x2="8.01" y2="6"/><line x1="12" y1="6" x2="12.01" y2="6"/><line x1="16" y1="6" x2="16.01" y2="6"/><line x1="8" y1="10" x2="8.01" y2="10"/><line x1="12" y1="10" x2="12.01" y2="10"/><line x1="16" y1="10" x2="16.01" y2="10"/><line x1="8" y1="14" x2="8.01" y2="14"/><line x1="12" y1="14" x2="12.01" y2="14"/><line x1="16" y1="14" x2="16.01" y2="14"/>',
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
    wifioff: '<line x1="1" y1="1" x2="23" y2="23"/><path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55"/><path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39"/><path d="M10.71 5.05A16 16 0 0 1 22.58 9"/><path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/>'
  };

  function ic(name, size, cls) {
    return '<svg class="ic ' + (cls || '') + '" width="' + (size || 20) + '" height="' + (size || 20) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }

  // ---------- toast ----------
  var toastTimer;
  function toast(msg, ms) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, ms || 3000);
  }

  // ---------- overlay & sheet (dihubungkan ke tombol Kembali) ----------
  var stack = [], ignorePop = 0;

  function mount(el, onClose) {
    $('#overlays').appendChild(el);
    stack.push({ el: el, onClose: onClose });
    root.history.pushState({ ov: stack.length }, '');
    root.requestAnimationFrame(function () { root.requestAnimationFrame(function () { el.classList.add('in'); }); });
    return el;
  }
  function detach(o) {
    o.el.classList.remove('in');
    setTimeout(function () { if (o.el.parentNode) o.el.parentNode.removeChild(o.el); }, 220);
    if (o.onClose) { try { o.onClose(); } catch (e) { /* abaikan */ } }
  }
  function closeTop() {
    var o = stack.pop();
    if (!o) return;
    detach(o);
    ignorePop++;
    root.history.back();
  }
  function closeAll() { while (stack.length) closeTop(); }
  root.addEventListener('popstate', function () {
    if (ignorePop > 0) { ignorePop--; return; }
    var o = stack.pop();
    if (o) detach(o);
  });
  function depth() { return stack.length; }

  function openOverlay(html, opts) {
    opts = opts || {};
    var el = doc.createElement('div');
    el.className = 'overlay ' + (opts.cls || '');
    el.innerHTML = html;
    return mount(el, opts.onClose);
  }

  function openSheet(html, opts) {
    opts = opts || {};
    var el = doc.createElement('div');
    el.className = 'sheet-ov ' + (opts.cls || '');
    el.innerHTML = '<div class="backdrop" data-ui="close"></div><div class="sheet"><div class="grab"></div>' + html + '</div>';
    el.addEventListener('click', function (e) { if (e.target.closest('[data-ui="close"]')) closeTop(); });
    return mount(el, opts.onClose);
  }

  function confirmBox(o) {
    return new Promise(function (resolve) {
      var done = false;
      var el = openSheet('<div class="sheet-pad"><h3>' + esc(o.title) + '</h3><p class="mut">' + esc(o.text) + '</p>' +
        '<div class="row2"><button class="btn-ghost" data-r="0">Batal</button><button class="' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-r="1">' + esc(o.ok || 'Ya') + '</button></div></div>',
        { onClose: function () { if (!done) resolve(false); } });
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-r]');
        if (!b) return;
        done = true; closeTop(); resolve(b.getAttribute('data-r') === '1');
      });
    });
  }

  // ---------- formulir ----------
  function fieldHtml(f, v) {
    var id = 'f_' + f.key, val = v == null ? '' : v;
    var label = '<label for="' + id + '">' + esc(f.label) + (f.required ? ' <i>*</i>' : '') + '</label>';
    if (f.type === 'select') {
      return '<div class="fld">' + label + '<select id="' + id + '" name="' + f.key + '">' + f.options.map(function (o) {
        return '<option value="' + esc(o) + '"' + (o === val ? ' selected' : '') + '>' + esc(o || 'Pilih…') + '</option>';
      }).join('') + '</select></div>';
    }
    if (f.type === 'textarea') {
      return '<div class="fld">' + label + '<textarea id="' + id + '" name="' + f.key + '" rows="' + (f.rows || 4) + '" maxlength="' + (f.max || 600) + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(val) + '</textarea></div>';
    }
    if (f.type === 'check') {
      return '<label class="chk"><input type="checkbox" name="' + f.key + '"' + (val ? ' checked' : '') + '><span>' + esc(f.label) + '</span></label>';
    }
    var type = f.type || 'text';
    var extra = type === 'number' ? ' inputmode="numeric"' : '';
    return '<div class="fld">' + label + '<input id="' + id + '" name="' + f.key + '" type="' + type + '"' + extra + ' value="' + esc(val) + '" maxlength="' + (f.max || 120) + '" placeholder="' + esc(f.placeholder || '') + '" autocomplete="off"></div>';
  }

  function collect(form, fields) {
    var out = {};
    fields.forEach(function (f) {
      var el = form.elements[f.key];
      if (!el) return;
      out[f.key] = f.type === 'check' ? !!el.checked : String(el.value || '').trim();
    });
    return out;
  }

  /** opts: {title, fields, values, saveText, onSave(values)->false untuk tetap terbuka, onDelete} */
  function openForm(opts) {
    var vals = opts.values || {};
    var html = '<div class="ov-head"><button class="iconbtn" data-ui="close" aria-label="Kembali">' + ic('back') + '</button><h2>' + esc(opts.title) + '</h2><span class="sp"></span></div>' +
      '<form class="ov-body form" novalidate>' + (opts.intro ? '<p class="mut intro">' + esc(opts.intro) + '</p>' : '') +
      opts.fields.map(function (f) { return fieldHtml(f, vals[f.key]); }).join('') + '<div class="form-err" hidden></div></form>' +
      '<div class="ov-foot">' + (opts.onDelete ? '<button class="btn-danger-ghost" data-ui="delete">' + ic('trash', 18) + '</button>' : '') +
      '<button class="btn-primary grow" data-ui="save">' + esc(opts.saveText || 'Simpan') + '</button></div>';
    var el = openOverlay(html);
    var form = $('form', el), err = $('.form-err', el);
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ui]');
      if (!b) return;
      var act = b.getAttribute('data-ui');
      if (act === 'close') closeTop();
      if (act === 'delete') { Promise.resolve(opts.onDelete()).then(function (ok) { if (ok !== false) closeTop(); }); }
      if (act === 'save') {
        var v = collect(form, opts.fields), miss = opts.fields.filter(function (f) { return f.required && !v[f.key]; });
        if (miss.length) { err.hidden = false; err.textContent = 'Lengkapi dulu: ' + miss.map(function (f) { return f.label; }).join(', '); return; }
        var r = opts.onSave(v);
        if (r !== false) closeTop();
      }
    });
    return el;
  }

  /** Editor daftar tag (keahlian, hobi, posisi). opts: {title, hint, tags, suggestions, placeholder, canon, onSave(tags)} */
  function openTagEditor(opts) {
    var tags = (opts.tags || []).slice();
    var el = openOverlay('<div class="ov-head"><button class="iconbtn" data-ui="close" aria-label="Kembali">' + ic('back') + '</button><h2>' + esc(opts.title) + '</h2><span class="sp"></span></div>' +
      '<div class="ov-body"><p class="mut intro">' + esc(opts.hint || '') + '</p>' +
      '<div class="tagadd"><input type="text" maxlength="40" placeholder="' + esc(opts.placeholder || 'Ketik lalu tekan Tambah') + '" autocomplete="off"><button class="btn-primary sm" data-ui="add">Tambah</button></div>' +
      '<div class="tagbox" data-role="tags"></div><h4 class="sugh">Saran</h4><div class="tagbox sug" data-role="sug"></div></div>' +
      '<div class="ov-foot"><button class="btn-primary grow" data-ui="save">Simpan</button></div>');
    var input = $('input', el), box = $('[data-role="tags"]', el), sug = $('[data-role="sug"]', el);
    var sugs = (opts.suggestions || []);

    function render() {
      box.innerHTML = tags.length ? tags.map(function (t, i) {
        return '<span class="tag">' + esc(t) + '<button data-rm="' + i + '" aria-label="Hapus ' + esc(t) + '">' + ic('x', 14) + '</button></span>';
      }).join('') : '<span class="mut small">Belum ada. Tambahkan di atas atau pilih dari saran.</span>';
      var q = (opts.canon ? root.SLCore.norm(input.value) : input.value.toLowerCase().trim());
      var have = {};
      tags.forEach(function (t) { have[t.toLowerCase()] = 1; });
      var list = sugs.filter(function (s) { return !have[s.toLowerCase()] && (!q || (opts.canon ? root.SLCore.norm(s) : s.toLowerCase()).indexOf(q) > -1); }).slice(0, 18);
      sug.innerHTML = list.map(function (s) { return '<button class="tag add" data-add="' + esc(s) + '">' + ic('plus', 14) + esc(s) + '</button>'; }).join('') || '<span class="mut small">Tidak ada saran yang cocok.</span>';
    }
    function add(text) {
      text = String(text || '').trim();
      if (!text) return;
      var name = opts.canon ? root.SLCore.canonSkill(text).name : root.SLCore.titleCase(text);
      if (!tags.some(function (t) { return t.toLowerCase() === name.toLowerCase(); })) tags.push(name);
      input.value = '';
      render();
    }
    input.addEventListener('input', render);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); add(input.value); } });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-rm')) { tags.splice(+b.getAttribute('data-rm'), 1); render(); return; }
      if (b.hasAttribute('data-add')) { add(b.getAttribute('data-add')); return; }
      var act = b.getAttribute('data-ui');
      if (act === 'close') closeTop();
      if (act === 'add') add(input.value);
      if (act === 'save') { if (input.value.trim()) add(input.value); opts.onSave(tags); closeTop(); }
    });
    render();
    return el;
  }

  root.SLUI = {
    ic: ic, esc: esc, $: $, $$: $$, toast: toast,
    openOverlay: openOverlay, openSheet: openSheet, closeTop: closeTop, closeAll: closeAll, depth: depth,
    confirmBox: confirmBox, openForm: openForm, openTagEditor: openTagEditor
  };
})(window);
