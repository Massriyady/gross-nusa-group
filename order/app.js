/* Gross Nusa Order — aplikasi utama (daftar order, editor, pengaturan, cetak). */
(function () {
  'use strict';
  var GNG = window.GNG;
  var U = GNG.util;
  var C = GNG.config;
  var esc = U.esc;
  var DOC_KEYS = ['quote', 'invoice', 'do', 'bast', 'kuitansi'];
  var L = GNG.lampiran;
  var EXTRA_KEYS = C.EXTRA_TYPES.map(function (x) {
    return x.key;
  });
  var LEGAL_KEYS = ['npwp', 'pkp', 'nib'];
  var VIEW_KEYS = DOC_KEYS.concat(EXTRA_KEYS);
  var DOC_SHORT = { quote: 'Quote', invoice: 'Invoice', do: 'DO', bast: 'BAST', kuitansi: 'Kuitansi' };
  var FILTERS = [
    { k: 'all', l: 'Semua' },
    { k: 'active', l: 'Penawaran' },
    { k: 'receivable', l: 'Belum lunas' },
    { k: 'overdue', l: 'Lewat jatuh tempo' },
    { k: 'paid', l: 'Lunas' },
    { k: 'cancelled', l: 'Batal' }
  ];

  var state = {
    settings: null,
    orders: [],
    route: { name: 'boot' },
    editor: { id: null, doc: 'quote' },
    filter: { q: '', status: 'all', year: 'all' },
    installPrompt: null,
    printing: false,
    prevTitle: null,

    pvPages: 1, // jumlah halaman dokumen di pratinjau
    lastBackup: null,
    lastDeleted: null,
    master: null, // daftar pelanggan & katalog dari paket data
    cloud: false, // true = login Firebase + data di server
    user: null, // { uid, email } admin yang sedang login
    ready: false, // data sudah dimuat & boleh dirender
    unsaved: new Set() // order baru yang belum pernah disimpan
  };

  function $(sel, root) {
    return (root || document).querySelector(sel);
  }
  function $$(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  // ---------- ikon ----------
  var ICONS = {
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    printer: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
    wallet: '<path d="M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1M16.5 14h.01"/>',
    sheet: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8M10 9H8"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
    down: '<path d="M12 5v14M19 12l-7 7-7-7"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    wand: '<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8M21 3v5h-5"/>'
  };
  function icon(n) {
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>';
  }

  // ---------- toast & modal ----------
  function toast(msg, tone, ms, action) {
    var root = $('#toasts');
    var el = document.createElement('div');
    el.className = 'toast ' + (tone || 'info');
    el.setAttribute('role', tone === 'danger' ? 'alert' : 'status');
    el.innerHTML =
      '<span class="toast-m">' + esc(msg) + '</span>' +
      (action ? '<button type="button" class="btn xs" data-act="' + action.act + '">' + esc(action.label) + '</button>' : '') +
      '<button type="button" class="toast-x" aria-label="Tutup">' + icon('x') + '</button>';
    el.querySelector('.toast-x').addEventListener('click', function () {
      el.remove();
    });
    if (action) {
      el.querySelector('[data-act]').addEventListener('click', function () {
        setTimeout(function () {
          el.remove();
        }, 0);
      });
    }
    root.appendChild(el);
    if (ms !== 0) {
      setTimeout(function () {
        el.classList.add('out');
        setTimeout(function () {
          el.remove();
        }, 260);
      }, ms || 3200);
    }
    return el;
  }
  function modal(opts) {
    return new Promise(function (resolve) {
      var dlg = $('#modal');
      dlg.innerHTML =
        '<form method="dialog" class="modal-box">' +
        '<h3>' + esc(opts.title) + '</h3>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        '<div class="modal-actions">' +
        opts.actions
          .map(function (a) {
            return '<button class="btn ' + (a.cls || '') + '" value="' + a.value + '">' + esc(a.label) + '</button>';
          })
          .join('') +
        '</div></form>';
      dlg.returnValue = '';
      dlg.onclose = function () {
        resolve(dlg.returnValue || 'cancel');
      };
      if (dlg.showModal) dlg.showModal();
      else resolve(window.confirm(opts.title) ? opts.actions[opts.actions.length - 1].value : 'cancel');
    });
  }
  function confirmBox(title, body, okLabel, danger) {
    return modal({
      title: title,
      body: body,
      actions: [
        { label: 'Batal', value: 'cancel' },
        { label: okLabel || 'Ya', value: 'ok', cls: danger ? 'danger solid' : 'primary' }
      ]
    }).then(function (v) {
      return v === 'ok';
    });
  }
  function pickFile(accept, multiple) {
    return new Promise(function (resolve) {
      var inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = accept || '';
      inp.multiple = !!multiple;
      inp.style.display = 'none';
      inp.addEventListener('change', function () {
        resolve(Array.prototype.slice.call(inp.files || []));
        inp.remove();
      });
      document.body.appendChild(inp);
      inp.click();
    });
  }

  // ---------- simpan ----------
  var dirty = new Set();
  var saveTimer = null;
  function currentOrder() {
    if (state.route.name !== 'editor') return null;
    var id = state.editor.id;
    return (
      state.orders.find(function (o) {
        return o.id === id;
      }) || null
    );
  }
  function findOrder(id) {
    return (
      state.orders.find(function (o) {
        return o.id === id;
      }) || null
    );
  }
  function markDirty(o) {
    o.updatedAt = new Date().toISOString();
    dirty.add(o.id);
    setSaveInd('saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flushSave, 450);
  }
  async function flushSave() {
    clearTimeout(saveTimer);
    if (!dirty.size) return;
    var ids = Array.from(dirty);
    dirty.clear();
    var list = ids.map(findOrder).filter(Boolean);
    try {
      await GNG.store.saveOrders(list);
      ids.forEach(function (id) {
        state.unsaved.delete(id);
      });
      setSaveInd('saved');
    } catch (e) {
      ids.forEach(function (id) {
        dirty.add(id);
      });
      setSaveInd('error');
      toast('Gagal menyimpan: ' + (e.message || e), 'danger', 6000);
    }
  }
  function setSaveInd(s) {
    var el = $('#save-ind');
    if (!el) return;
    el.dataset.s = s;
    el.innerHTML = s === 'saving' ? 'Menyimpan…' : s === 'error' ? 'Gagal menyimpan' : icon('check') + 'Tersimpan';
  }
  var settingsDirty = false; // ada perubahan pengaturan yang belum disimpan
  var saveSettingsNow = U.debounce(function () {
    settingsDirty = false;
    GNG.store.saveSettings(state.settings).catch(function (e) {
      toast('Gagal menyimpan pengaturan: ' + (e.message || e), 'danger');
    });
  }, 400);
  function saveSettingsSoon() {
    settingsDirty = true;
    saveSettingsNow();
  }
  function isPristine(o) {
    var noDocs = DOC_KEYS.every(function (k) {
      return !(o[k] && o[k].no);
    });
    return !o.customer.name && !o.customer.contact && !o.memo && noDocs && U.activeItems(o).length === 0;
  }

  // ---------- router ----------
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, '');
    var p = h.split('/').filter(Boolean);
    if (!p.length) return { name: 'home' };
    if (p[0] === 'order' && p[1] === 'new') return { name: 'new' };
    if (p[0] === 'order' && p[1]) return { name: 'editor', id: decodeURIComponent(p[1]), doc: p[2] };
    if (p[0] === 'settings') return { name: 'settings' };
    if (p[0] === 'keuangan') return { name: 'keuangan' };
    return { name: 'home' };
  }
  var routing = false;
  async function route() {
    if (routing || !state.ready) return;
    routing = true;
    try {
      await flushSave();
      var r = parseHash();
      var prev = state.route;
      if (prev && prev.name === 'editor' && !(r.name === 'editor' && r.id === prev.id)) {
        var po = findOrder(prev.id);
        if (po && isPristine(po)) {
          state.orders = state.orders.filter(function (o) {
            return o !== po;
          });
          dirty.delete(po.id);
          // order kosong yang belum pernah disimpan cukup dibuang
          if (state.unsaved.has(po.id)) state.unsaved.delete(po.id);
          else GNG.store.deleteOrder(po.id).catch(function () {});
        }
      }
      if (r.name === 'new') {
        // order baru baru disimpan setelah ada isinya
        var o = U.newOrder(state.settings);
        state.orders.push(o);
        state.unsaved.add(o.id);
        history.replaceState(null, '', '#/order/' + o.id);
        r = { name: 'editor', id: o.id };
      }
      state.route = r;
      $('#ganti-pt').href = r.name === 'keuangan' ? './#/keuangan' : './#/order';
      $$('.nav a').forEach(function (a) {
        a.classList.toggle('active', a.dataset.nav === r.name || (a.dataset.nav === 'home' && r.name === 'editor'));
      });
      if (r.name === 'editor') renderEditor(r.id, r.doc);
      else if (r.name === 'settings') renderSettings();
      else if (r.name === 'keuangan') GNG.keuangan.render();
      else renderHome();
      window.scrollTo(0, 0);
      updateSideMeta();
    } finally {
      routing = false;
    }
  }

  // ======================================================
  //  DAFTAR ORDER
  // ======================================================
  function computeStats() {
    var today = U.todayISO();
    var y = new Date().getFullYear();
    var s = { activeN: 0, activeSum: 0, recvN: 0, recvSum: 0, overdueN: 0, paidN: 0, paidSum: 0, yearN: 0 };
    state.orders.forEach(function (o) {
      if (o.cancelled) return;
      var st = U.orderStatus(o);
      var t = U.calcTotals(o);
      if (st === 'quote') {
        s.activeN++;
        s.activeSum += t.total;
      }
      if (U.isReceivable(o)) {
        s.recvN++;
        s.recvSum += t.total;
        if (U.overdueDays(o, today) > 0) s.overdueN++;
      }
      if (st === 'paid' && U.yearOf(o.kuitansi.date) === y) {
        s.paidN++;
        s.paidSum += o.kuitansi.amount !== '' && o.kuitansi.amount != null ? U.parseMoney(o.kuitansi.amount) : t.total;
      }
      if (U.yearOf(U.mainDate(o)) === y) s.yearN++;
    });
    return s;
  }
  function stat(label, value, sub, tone) {
    return '<div class="stat ' + tone + '"><div class="stat-l">' + label + '</div><div class="stat-v">' + value + '</div><div class="stat-s">' + sub + '</div></div>';
  }
  function backupBanner() {
    if (!state.orders.length) return '';
    var last = state.lastBackup ? new Date(state.lastBackup) : null;
    var days = last ? Math.floor((Date.now() - last.getTime()) / 86400000) : null;
    if (days !== null && days < 7) return '';
    return (
      '<div class="banner" id="backup-banner">' + icon('info') +
      '<div><b>' + (last ? 'Backup terakhir ' + days + ' hari lalu.' : 'Belum pernah backup.') + '</b> ' +
      (state.cloud
        ? 'Data tersimpan di server Firebase, tetapi paket gratis tidak membuat backup otomatis. Unduh backup secara berkala agar aman.'
        : 'Data order hanya tersimpan di browser ini. Unduh backup secara berkala agar aman.') +
      '</div>' +
      '<button type="button" class="btn sm" data-act="backup">' + icon('download') + 'Unduh backup</button></div>'
    );
  }
  function profileBanner() {
    var c = state.settings.company;
    var miss = LEGAL_KEYS.filter(function (k) {
      return !L.pages(k).length && (k !== 'pkp' || state.settings.tax.isPkp);
    });
    if (c.bankAccount && c.directorName && !miss.length) return '';
    return (
      '<div class="banner" id="profile-banner">' + icon('info') +
      '<div><b>Data ' + esc(GNG.company.pendek) + ' belum lengkap.</b> ' +
      'Impor paket data perusahaan (.json), atau isi rekening, direktur, dan dokumen legalitas di Pengaturan.</div>' +
      '<button type="button" class="btn sm" data-act="restore">' + icon('upload') + 'Impor paket data</button>' +
      '<a class="btn sm" href="#/settings">' + icon('sliders') + 'Pengaturan</a></div>'
    );
  }
  function requestBanner() {
    var n = (state.requests || []).length;
    if (!n) return '';
    return (
      '<div class="banner" id="request-banner">' + icon('info') +
      '<div><b>' + n + ' pendaftar menunggu persetujuan.</b> Mereka belum bisa membuka data sampai Anda setujui.</div>' +
      '<a class="btn sm" href="#/settings">Periksa</a></div>'
    );
  }
  function yearsList() {
    var set = {};
    state.orders.forEach(function (o) {
      var y = U.yearOf(U.mainDate(o));
      if (y) set[y] = true;
    });
    return Object.keys(set).sort().reverse();
  }
  function statsHtml() {
    var s = computeStats();
    var y = new Date().getFullYear();
    return (
      '<section class="stats" id="stats">' +
      stat('Penawaran aktif', esc(U.fmtRp(s.activeSum)), s.activeN + ' penawaran belum jadi invoice', 'info') +
      stat('Belum lunas', esc(U.fmtRp(s.recvSum)), s.recvN + ' invoice' + (s.overdueN ? ' · <b class="bad">' + s.overdueN + ' lewat jatuh tempo</b>' : ''), 'warn') +
      stat('Diterima ' + y, esc(U.fmtRp(s.paidSum)), s.paidN + ' kuitansi', 'ok') +
      stat('Order ' + y, String(s.yearN), state.orders.length + ' order tersimpan', 'neutral') +
      '</section>'
    );
  }
  function bannersHtml() {
    return requestBanner() + profileBanner() + backupBanner();
  }
  /* Perbarui daftar tanpa merender ulang kolom cari (dipakai saat data berubah dari komputer lain). */
  function refreshHome() {
    var st = $('#stats');
    var bn = $('#home-banners');
    if (!st || !bn) {
      renderHome();
      return;
    }
    st.outerHTML = statsHtml();
    bn.innerHTML = bannersHtml();
    renderOrderRows();
  }
  function renderHome() {
    var years = yearsList();
    if (state.filter.year !== 'all' && years.indexOf(state.filter.year) < 0) state.filter.year = 'all';
    $('#view').innerHTML =
      '<div class="page">' +
      '<header class="page-head"><div><h1>Daftar Order</h1><p class="sub">' + esc(GNG.company.name) + '. Quotation, invoice, delivery order, BAST, kuitansi, draf e-faktur, dan legalitas</p></div>' +
      '<div class="head-actions">' +
      '<button type="button" class="btn" data-act="export-rekap">' + icon('sheet') + 'Rekap Excel</button>' +
      '<a class="btn primary" href="#/order/new">' + icon('plus') + 'Order baru</a>' +
      '</div></header>' +
      '<div id="home-banners">' + bannersHtml() + '</div>' +
      statsHtml() +
      '<section class="card list-card">' +
      '<div class="toolbar">' +
      '<label class="search">' + icon('search') + '<input type="search" data-filter="q" placeholder="Cari pelanggan, nomor dokumen, atau barang…" value="' + esc(state.filter.q) + '" aria-label="Cari order"></label>' +
      '<div class="chips" role="group" aria-label="Saring status">' +
      FILTERS.map(function (f) {
        return '<button type="button" class="chip-btn' + (state.filter.status === f.k ? ' on' : '') + '" data-act="filter" data-k="' + f.k + '">' + f.l + ' <span class="cnt" data-cnt="' + f.k + '"></span></button>';
      }).join('') +
      '</div>' +
      '<select class="inp sel" data-filter="year" aria-label="Tahun"><option value="all">Semua tahun</option>' +
      years.map(function (yy) {
        return '<option value="' + yy + '"' + (state.filter.year === yy ? ' selected' : '') + '>' + yy + '</option>';
      }).join('') +
      '</select>' +
      '</div>' +
      '<div class="table-wrap"><table class="list"><thead><tr>' +
      '<th>Tanggal</th><th>Pelanggan</th><th>No. dokumen</th><th>Barang</th><th class="r">Total</th><th>Status</th><th>Keterangan</th><th><span class="sr">Aksi</span></th>' +
      '</tr></thead><tbody id="order-rows"></tbody></table></div>' +
      '</section></div>';
    renderOrderRows();
  }
  function matchFilter(o, f, today) {
    var s = U.orderStatus(o);
    if (f === 'active') return s === 'quote' || s === 'draft';
    if (f === 'receivable') return !!U.isReceivable(o);
    if (f === 'overdue') return U.overdueDays(o, today) > 0;
    if (f === 'paid') return s === 'paid';
    if (f === 'cancelled') return s === 'cancelled';
    return true;
  }
  function filteredOrders(ignoreStatus) {
    var q = state.filter.q.trim().toLowerCase();
    var today = U.todayISO();
    return state.orders
      .filter(function (o) {
        if (!ignoreStatus && !matchFilter(o, state.filter.status, today)) return false;
        if (state.filter.year !== 'all' && String(U.yearOf(U.mainDate(o))) !== state.filter.year) return false;
        if (q) {
          var hay = [o.customer.name, o.customer.contact, o.quote.no, o.invoice.no, o.do.no, o.bast.no, o.kuitansi.no, o.memo, o.do.poNumber, o.kuitansi.receivedFrom, o.kuitansi.forPayment]
            .concat(
              o.items.map(function (i) {
                return i.name + ' ' + i.desc;
              })
            )
            .join(' ')
            .toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      })
      .sort(function (a, b) {
        return (U.mainDate(b) || '').localeCompare(U.mainDate(a) || '') || String(b.updatedAt).localeCompare(String(a.updatedAt));
      });
  }
  function orderRow(o, today) {
    var s = U.orderStatus(o);
    var t = U.calcTotals(o);
    var meta = C.STATUS[s];
    var items = U.activeItems(o);
    var itemTxt = items.length ? (items[0].name || items[0].desc) + (items.length > 1 ? ' +' + (items.length - 1) + ' lainnya' : '') : '—';
    var info = '';
    if (U.isReceivable(o)) {
      var od = U.overdueDays(o, today);
      info = od > 0 ? '<span class="due bad">Lewat ' + od + ' hari</span>' : '<span class="due">Jatuh tempo ' + esc(U.fmtDateShort(U.dueDate(o))) + '</span>';
    } else if (s === 'paid') {
      info = '<span class="due ok">Lunas ' + esc(U.fmtDateShort(o.kuitansi.date)) + '</span>';
    } else if (s === 'quote') {
      var vu = U.addDays(o.quote.date, o.quote.validDays);
      info = U.diffDays(vu, today) > 0 ? '<span class="due muted">Penawaran kedaluwarsa</span>' : '<span class="due muted">Berlaku s.d. ' + esc(U.fmtDateShort(vu)) + '</span>';
    }
    var no = U.mainNo(o);
    return (
      '<tr data-open="' + o.id + '" tabindex="0">' +
      '<td class="nowrap">' + esc(U.fmtDateShort(U.mainDate(o))) + '</td>' +
      '<td><div class="cust">' + esc(o.customer.name || '(tanpa nama)') + '</div><div class="sub">' + esc(o.customer.contact || '') + '</div></td>' +
      '<td class="mono">' + (no ? esc(no) : '<span class="muted">—</span>') + '</td>' +
      '<td class="items-cell">' + esc(itemTxt) + '</td>' +
      '<td class="r nowrap num-cell">' + esc(U.fmtRp(t.total)) + '</td>' +
      '<td><span class="badge ' + meta.tone + '">' + meta.label + '</span></td>' +
      '<td>' + info + '</td>' +
      '<td class="row-act">' +
      '<button type="button" class="icon-btn" data-act="dup-order" data-id="' + o.id + '" title="Duplikat order" aria-label="Duplikat order">' + icon('copy') + '</button>' +
      '<button type="button" class="icon-btn danger" data-act="del-order" data-id="' + o.id + '" title="Hapus order" aria-label="Hapus order">' + icon('trash') + '</button>' +
      '</td></tr>'
    );
  }
  function renderOrderRows() {
    var body = $('#order-rows');
    if (!body) return;
    var today = U.todayISO();
    var list = filteredOrders();
    var base = filteredOrders(true);
    FILTERS.forEach(function (f) {
      var el = $('[data-cnt="' + f.k + '"]');
      if (!el) return;
      var n = base.filter(function (o) {
        return matchFilter(o, f.k, today);
      }).length;
      el.textContent = n ? String(n) : '';
    });
    if (!state.orders.length) {
      body.innerHTML =
        '<tr class="empty-row"><td colspan="8"><div class="empty">' +
        '<h3>Belum ada order</h3>' +
        '<p>Buat order baru untuk mulai menyusun dokumen.</p>' +
        '<div class="row-btns center"><a class="btn primary" href="#/order/new">' + icon('plus') + 'Order baru</a>' +
        '</div>' +
        '</div></td></tr>';
      return;
    }
    if (!list.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="8" class="muted center pad">Tidak ada order yang cocok dengan pencarian / filter.</td></tr>';
      return;
    }
    body.innerHTML = list
      .map(function (o) {
        return orderRow(o, today);
      })
      .join('');
  }

  // ======================================================
  //  EDITOR ORDER
  // ======================================================
  function field(label, inner, opts) {
    opts = opts || {};
    return (
      '<label class="field' + (opts.cls ? ' ' + opts.cls : '') + '">' +
      '<span class="lbl">' + esc(label) + (opts.hint ? ' <em>' + esc(opts.hint) + '</em>' : '') + '</span>' +
      inner +
      (opts.help ? '<small class="help">' + opts.help + '</small>' : '') +
      '</label>'
    );
  }
  function input(bind, value, a) {
    a = a || {};
    var kind = a.kind || 'text';
    var val = value == null ? '' : value;
    if (kind === 'money') val = val === '' ? '' : U.fmtNum(U.parseMoney(val));
    var attr = a.attr || 'data-bind';
    return (
      '<input class="inp' + (a.cls ? ' ' + a.cls : '') + (kind === 'money' ? ' money' : '') + '"' +
      ' type="' + (a.type || 'text') + '" ' + attr + '="' + bind + '" data-kind="' + kind + '"' +
      ' value="' + esc(val) + '"' +
      (a.placeholder ? ' placeholder="' + esc(a.placeholder) + '"' : '') +
      (a.list ? ' list="' + a.list + '"' : '') +
      (kind === 'money' ? ' inputmode="numeric"' : kind === 'num' ? ' inputmode="decimal"' : '') +
      (a.extra || '') +
      '>'
    );
  }
  function textarea(bind, value, a) {
    a = a || {};
    var attr = a.attr || 'data-bind';
    return (
      '<textarea class="inp auto" ' + attr + '="' + bind + '" rows="' + (a.rows || 2) + '"' +
      (a.placeholder ? ' placeholder="' + esc(a.placeholder) + '"' : '') + '>' +
      esc(value || '') +
      '</textarea>'
    );
  }
  function card(title, key, body, extraHead, cls) {
    return (
      '<section class="card ed-card' + (cls ? ' ' + cls : '') + '" data-card="' + key + '">' +
      '<header class="card-h"><h2>' + title + '</h2>' + (extraHead || '') + '</header>' +
      '<div class="card-b">' + body + '</div></section>'
    );
  }
  function docCard(type, title, body) {
    return (
      '<section class="card ed-card doc-card" data-card="' + type + '" data-doc="' + type + '">' +
      '<header class="card-h"><h2><span class="dd dd-' + type + '"></span>' + title + '</h2>' +
      '<div class="card-h-r"><span class="chip" data-c="chip-' + type + '"></span>' +
      '<button type="button" class="btn sm ghost" data-act="show-doc" data-doc="' + type + '">Lihat</button></div></header>' +
      '<div class="card-b">' + body + '</div></section>'
    );
  }
  function numberFields(type, o) {
    var d = o[type];
    return (
      '<div class="grid g-num">' +
      field(
        'Nomor ' + DOC_SHORT[type],
        '<div class="inp-group">' + input(type + '.no', d.no, { placeholder: 'Belum bernomor', cls: 'mono' }) +
          '<button type="button" class="btn sm" data-act="auto-no" data-doc="' + type + '" title="Isi dengan nomor urut berikutnya">' + icon('wand') + 'Nomor otomatis</button></div>',
        { help: '<span class="dup" data-c="dup-' + type + '"></span>' }
      ) +
      field('Tanggal', input(type + '.date', d.date, { type: 'date' })) +
      '</div>'
    );
  }
  function fmtInputMoney(v) {
    var n = U.parseMoney(v);
    return n ? U.fmtNum(n) : '';
  }
  function fmtInputQty(v) {
    if (v === '' || v == null) return '';
    return String(U.parseNum(v));
  }
  function itemRows(o) {
    var mk = state.settings.defaults.markupPct;
    return o.items
      .map(function (it, i) {
        var id = it.id;
        var n = i + 1;
        var a = ' data-item="' + id + '"';
        return (
          '<div class="it-row" data-row="' + id + '">' +
          '<div class="it-no">' + n + '</div>' +
          '<input class="inp it-name"' + a + ' data-f="name" list="dl-items" value="' + esc(it.name) + '" placeholder="Nama barang / jasa" aria-label="Item baris ' + n + '">' +
          '<input class="inp num it-qty"' + a + ' data-f="qty" data-kind="num" inputmode="decimal" value="' + esc(fmtInputQty(it.qty)) + '" aria-label="Qty baris ' + n + '">' +
          '<input class="inp it-unit"' + a + ' data-f="unit" list="dl-units" value="' + esc(it.unit) + '" placeholder="Satuan" aria-label="Satuan baris ' + n + '">' +
          '<input class="inp money it-price"' + a + ' data-f="price" data-kind="money" inputmode="numeric" value="' + esc(fmtInputMoney(it.price)) + '" placeholder="0" aria-label="Harga satuan baris ' + n + '">' +
          '<div class="it-total" data-line="' + id + '"></div>' +
          '<div class="it-act">' +
          '<button type="button" class="icon-btn" data-act="item-up" data-id="' + id + '" title="Naikkan" aria-label="Naikkan baris ' + n + '">' + icon('up') + '</button>' +
          '<button type="button" class="icon-btn" data-act="item-down" data-id="' + id + '" title="Turunkan" aria-label="Turunkan baris ' + n + '">' + icon('down') + '</button>' +
          '<button type="button" class="icon-btn danger" data-act="item-del" data-id="' + id + '" title="Hapus baris" aria-label="Hapus baris ' + n + '">' + icon('x') + '</button>' +
          '</div>' +
          '<textarea class="inp auto it-desc" rows="1"' + a + ' data-f="desc" placeholder="Deskripsi / spesifikasi (opsional)" aria-label="Deskripsi baris ' + n + '">' + esc(it.desc) + '</textarea>' +
          '<div class="it-cost inp-group"><input class="inp money"' + a + ' data-f="cost" data-kind="money" inputmode="numeric" value="' + esc(fmtInputMoney(it.cost)) + '" placeholder="Harga modal" aria-label="Harga modal baris ' + n + '">' +
          '<button type="button" class="btn xs" data-act="price-from-cost" data-id="' + id + '" title="Isi harga satuan = modal + ' + esc(mk) + '% (dibulatkan ke ribuan)">+' + esc(mk) + '%</button></div>' +
          '</div>'
        );
      })
      .join('');
  }
  /* Jenis, kode, dan satuan tiap barang untuk XML Coretax. */
  function fpRows(o) {
    var X = GNG.coretax;
    var list = U.activeItems(o);
    if (!list.length) return '<tr><td colspan="4" class="muted pad">Isi daftar barang terlebih dahulu.</td></tr>';
    return list
      .map(function (it) {
        var a = ' data-item="' + it.id + '" data-f="';
        var jasa = it.fpOpt === 'B';
        var auto = X.unitOf({ unit: it.unit, fpOpt: it.fpOpt });
        return (
          '<tr><td><div class="ship-name">' + esc(it.name || '(tanpa nama)') + '</div><div class="sub">' + esc(U.fmtQty(U.parseNum(it.qty)) + ' ' + it.unit) + '</div></td>' +
          '<td><select class="inp"' + a + 'fpOpt" aria-label="Barang atau jasa"><option value="">Barang</option><option value="B"' + (jasa ? ' selected' : '') + '>Jasa</option></select></td>' +
          '<td><input class="inp mono"' + a + 'fpCode" inputmode="numeric" maxlength="6" value="' + esc(it.fpCode) + '" placeholder="' + esc(state.settings.tax.goodsCode || '000000') + '" aria-label="Kode barang atau jasa"></td>' +
          '<td><select class="inp"' + a + 'fpUnit" aria-label="Satuan Coretax"><option value="">Otomatis: ' + esc(X.unitName(auto.code)) + '</option>' +
          X.UNITS.filter(function (u) {
            return (jasa ? u.jasa : u.barang) || u.code === it.fpUnit;
          })
            .map(function (u) {
              return '<option value="' + u.code + '"' + (u.code === it.fpUnit ? ' selected' : '') + '>' + esc(u.name) + '</option>';
            })
            .join('') +
          '</select></td></tr>'
        );
      })
      .join('');
  }
  function refreshItemTables(o) {
    var sb = $('#ship-body');
    if (sb) sb.innerHTML = shipRows(o);
    var fb = $('#fp-body');
    if (fb) fb.innerHTML = fpRows(o);
  }
  function shipRows(o) {
    var list = U.activeItems(o);
    if (!list.length) return '<tr><td colspan="4" class="muted pad">Isi daftar barang terlebih dahulu.</td></tr>';
    return list
      .map(function (it) {
        var sub = [U.fmtQty(U.parseNum(it.qty)) + (it.unit ? ' ' + it.unit : ''), it.desc].filter(Boolean).join(' · ');
        return (
          '<tr>' +
          '<td class="c-chk"><input type="checkbox" data-item="' + it.id + '" data-f="ship"' + (it.ship !== false ? ' checked' : '') + ' aria-label="Ikut dikirim"></td>' +
          '<td><div class="ship-name">' + esc(it.name || '(tanpa nama)') + '</div><div class="sub">' + esc(sub) + '</div></td>' +
          '<td class="c-del"><input class="inp" data-item="' + it.id + '" data-f="delivered" list="dl-delivered" value="' + esc(it.delivered) + '" aria-label="Terkirim"></td>' +
          '<td><input class="inp" data-item="' + it.id + '" data-f="condition" value="' + esc(it.condition) + '" placeholder="kosong = diisi tangan" aria-label="Kondisi barang"></td>' +
          '</tr>'
        );
      })
      .join('');
  }
  function datalists() {
    var cust = {};
    var items = {};
    state.orders
      .slice()
      .sort(function (a, b) {
        return String(b.updatedAt).localeCompare(String(a.updatedAt));
      })
      .forEach(function (o) {
        var n = String(o.customer.name || '').trim();
        if (n && !cust[n.toLowerCase()]) cust[n.toLowerCase()] = n;
        o.items.forEach(function (it) {
          var m = String(it.name || '').trim();
          if (m && !items[m.toLowerCase()]) items[m.toLowerCase()] = m;
        });
      });
    if (state.master) {
      (state.master.customers || []).forEach(function (c) {
        var n = String(c.name || '').trim();
        if (n && !cust[n.toLowerCase()]) cust[n.toLowerCase()] = n;
      });
      (state.master.items || []).forEach(function (c) {
        var n = String(c.name || '').trim();
        if (n && !items[n.toLowerCase()]) items[n.toLowerCase()] = n;
      });
    }
    var opt = function (v) {
      return '<option value="' + esc(v) + '"></option>';
    };
    return (
      '<datalist id="dl-customers">' + Object.keys(cust).map(function (k) { return opt(cust[k]); }).join('') + '</datalist>' +
      '<datalist id="dl-items">' + Object.keys(items).map(function (k) { return opt(items[k]); }).join('') + '</datalist>' +
      '<datalist id="dl-units">' + ['Unit', 'Set', 'Pcs', 'Buah', 'Meter', 'Roll', 'Lembar', 'Box', 'Paket', 'Lot', 'Ls', 'Liter', 'Kg'].map(opt).join('') + '</datalist>' +
      '<datalist id="dl-delivered">' + ['Yes', 'No', 'Partial'].map(opt).join('') + '</datalist>'
    );
  }
  function suggestDoc(o) {
    if (o.kuitansi.no) return 'kuitansi';
    if (o.bast.no) return 'bast';
    if (o.do.no) return 'do';
    if (o.invoice.no) return 'invoice';
    return 'quote';
  }

  function renderEditor(id, doc) {
    var o = findOrder(id);
    var v = $('#view');
    if (!o) {
      v.innerHTML =
        '<div class="page"><div class="card empty-card"><h2>Order tidak ditemukan</h2><p class="muted">Mungkin sudah dihapus.</p>' +
        '<a class="btn primary" href="#/">Kembali ke daftar</a></div></div>';
      return;
    }
    if (state.editor.id !== id) {
      state.editor.id = id;
      state.editor.doc = suggestDoc(o);
    }
    if (doc && VIEW_KEYS.indexOf(doc) >= 0) state.editor.doc = doc;
    var showCost = !!state.settings.ui.showCost;
    var k = o.kuitansi;
    var d = o.do;
    var b = o.bast;

    var customer = card(
      'Pelanggan & PIC',
      'customer',
      '<div class="grid g2">' +
        field('Nama pelanggan', input('customer.name', o.customer.name, { list: 'dl-customers', placeholder: 'mis. PT Raja Reman Solusi' }), { hint: 'CUSTOMER' }) +
        field('Kontak pelanggan', input('customer.contact', o.customer.contact, { placeholder: 'mis. Pak Agung' }), { hint: 'CONTACT CUSTOMER' }) +
        field('PIC', input('pic.name', o.pic.name)) +
        field('No. kontak PIC', input('pic.phone', o.pic.phone, { type: 'tel' })) +
        '</div>'
    );
    var items = card(
      'Barang / Jasa',
      'items',
      '<div class="items-wrap"><div class="items-ed">' +
        '<div class="it-head" aria-hidden="true"><span>#</span><span>Item</span><span>Qty</span><span>Satuan</span><span class="r">Harga satuan</span><span class="r">Jumlah</span><span></span></div>' +
        '<div id="items-body">' + itemRows(o) + '</div></div></div>' +
        '<div class="items-foot"><button type="button" class="btn sm" data-act="item-add">' + icon('plus') + 'Tambah baris</button></div>' +
        '<div class="totals">' +
        '<div class="tot-inputs">' +
        field('Diskon (%)', input('discountPct', o.discountPct, { kind: 'num', cls: 'num' })) +
        field('PPN (%)', input('ppnPct', o.ppnPct, { kind: 'num', cls: 'num' })) +
        '</div>' +
        '<dl class="tot-list">' +
        '<div><dt>Subtotal</dt><dd data-c="subtotal"></dd></div>' +
        '<div><dt>Diskon</dt><dd data-c="discount"></dd></div>' +
        '<div><dt>PPN</dt><dd data-c="ppn"></dd></div>' +
        '<div class="grand"><dt>Total</dt><dd data-c="total"></dd></div>' +
        '<div class="cost-row"><dt>Total modal</dt><dd data-c="cost"></dd></div>' +
        '<div class="cost-row"><dt>Laba kotor</dt><dd data-c="profit"></dd></div>' +
        '</dl></div>' +
        '<p class="hint">PPN dihitung dari subtotal setelah diskon. Harga modal hanya untuk catatan internal dan tidak ikut dicetak.</p>',
      '<label class="switch"><input type="checkbox" data-change="toggle-cost"' + (showCost ? ' checked' : '') + '><span>Harga modal & laba</span></label>',
      showCost ? 'show-cost' : ''
    );
    var quote = docCard(
      'quote',
      'Quotation',
      numberFields('quote', o) +
        '<div class="grid g2">' +
        field('Berlaku (hari)', input('quote.validDays', o.quote.validDays, { kind: 'int', type: 'number', extra: ' min="0"' }), { help: '<span data-c="quote-valid"></span>' }) +
        '</div>' +
        field('Catatan (NOTE)', textarea('quote.notes', o.quote.notes, { rows: 3, placeholder: 'Satu baris = satu poin catatan' }), { hint: 'satu baris per poin' })
    );
    var invoice = docCard(
      'invoice',
      'Invoice',
      numberFields('invoice', o) +
        '<div class="grid g2">' +
        field('Jatuh tempo (hari)', input('invoice.dueDays', o.invoice.dueDays, { kind: 'int', type: 'number', extra: ' min="0"' }), { help: '<span data-c="inv-due"></span>' }) +
        '</div>' +
        '<p class="hint">Rekening bank dan nama direktur diambil dari <a href="#/settings">Pengaturan</a>.</p>'
    );
    var deliv = docCard(
      'do',
      'Delivery Order',
      numberFields('do', o) +
        '<div class="grid g2">' +
        field('PO number', input('do.poNumber', d.poNumber)) +
        field('Nama driver', input('do.driverName', d.driverName)) +
        field('No. polisi kendaraan', input('do.policeNumber', d.policeNumber)) +
        field('Kontak driver', input('do.driverContact', d.driverContact, { type: 'tel' })) +
        field('Nama pengirim', input('do.senderName', d.senderName, { placeholder: 'opsional' }), { help: 'Dicetak di bawah tanda tangan SENDER' }) +
        field('Nama penerima', input('do.recipientName', d.recipientName, { placeholder: 'opsional' }), { help: 'Dicetak di bawah tanda tangan RECIPIENT' }) +
        '</div>' +
        '<h3 class="sub-h">Barang yang dikirim (DO & BAST)</h3>' +
        '<div class="ship-wrap"><table class="ship-ed"><thead><tr><th class="c-chk">Kirim</th><th>Barang</th><th class="c-del">Terkirim?</th><th>Kondisi barang (BAST)</th></tr></thead>' +
        '<tbody id="ship-body">' + shipRows(o) + '</tbody></table></div>'
    );
    var bast = docCard(
      'bast',
      'Berita Acara Serah Terima',
      numberFields('bast', o) +
        '<div class="grid g2">' +
        field('PIC BAST', input('bast.picName', b.picName), { help: 'Kosong = sama dengan PIC order' }) +
        field('Kontak PIC BAST', input('bast.picPhone', b.picPhone, { type: 'tel' })) +
        field('Nama Pihak I', input('bast.pihak1', b.pihak1, { placeholder: 'opsional' })) +
        field('Nama Pihak II', input('bast.pihak2', b.pihak2, { placeholder: 'opsional' })) +
        '</div>' +
        '<p class="hint">Status kirim dan kondisi barang diisi di bagian Delivery Order.</p>'
    );
    var kw = docCard(
      'kuitansi',
      'Kuitansi',
      numberFields('kuitansi', o) +
        '<div class="grid g2">' +
        field('Telah terima dari', input('kuitansi.receivedFrom', k.receivedFrom), { help: 'Kosong = nama pelanggan' }) +
        field('Uang sejumlah (Rp)', input('kuitansi.amount', k.amount, { kind: 'money' }), { help: 'Kosong = total invoice' }) +
        '</div>' +
        field('Untuk pembayaran', textarea('kuitansi.forPayment', k.forPayment, { rows: 3 }), { help: 'Kosong = otomatis dari daftar barang. Satu baris = satu baris di kuitansi.' }) +
        '<div class="terbilang"><span>Terbilang</span><b data-c="kw-words"></b></div>'
    );
    var f = o.efaktur;
    var faktur =
      '<section class="card ed-card doc-card" data-card="efaktur" data-doc="efaktur"><header class="card-h"><h2><span class="dd dd-efaktur"></span>Draf e-Faktur & XML Coretax</h2>' +
      '<div class="card-h-r"><button type="button" class="btn sm ghost" data-act="show-doc" data-doc="efaktur">Lihat</button></div></header><div class="card-b">' +
      '<div data-c="fp-issues"></div><div class="grid g2">' +
      field('Nama pembeli sesuai NPWP', input('efaktur.buyerName', f.buyerName), { help: 'Kosong = nama pelanggan' }) +
      field('Kode transaksi', '<select class="inp" data-bind="efaktur.kode"><option value="">Otomatis dari PPN</option>' +
        C.FAKTUR_KODE.map(function (k) { return '<option value="' + k[0] + '"' + (f.kode === k[0] ? ' selected' : '') + '>' + k[0] + ' - ' + esc(k[1]) + '</option>'; }).join('') + '</select>') +
      field('NPWP pembeli', input('efaktur.buyerNpwp', f.buyerNpwp, { placeholder: '16 digit', cls: 'mono' })) +
      field('NITKU pembeli', input('efaktur.buyerTku', f.buyerTku, { placeholder: 'kosong = pusat (000000)', cls: 'mono' })) +
      field('NIK pembeli', input('efaktur.buyerNik', f.buyerNik, { placeholder: 'jika tanpa NPWP', cls: 'mono' })) +
      field('Tanggal faktur', input('efaktur.date', f.date, { type: 'date' }), { help: 'Kosong = tanggal invoice' }) +
      field('Email pembeli', input('efaktur.buyerEmail', f.buyerEmail, { type: 'email' })) + '</div>' +
      field('Alamat pembeli sesuai NPWP', textarea('efaktur.buyerAddress', f.buyerAddress, { rows: 2 })) +
      field('Referensi', input('efaktur.ref', f.ref), { help: 'Kosong = nomor invoice' }) +
      '<div data-c="fp-fasilitas" hidden><h3 class="sub-h">Fasilitas PPN (kode 07 dan 08)</h3><div class="grid g2">' +
      field('Keterangan tambahan', input('efaktur.addInfo', f.addInfo, { placeholder: 'mis. 2 atau TD.00502', cls: 'mono' }), { help: 'Nomor sesuai daftar di template DJP' }) +
      field('Cap fasilitas', input('efaktur.facility', f.facility, { placeholder: 'mis. 2 atau TD.01102', cls: 'mono' }), { help: 'Nomor sesuai daftar di template DJP' }) +
      field('Dokumen pendukung', input('efaktur.doc', f.doc, { placeholder: 'jika diminta' })) +
      field('Periode dokumen pendukung', input('efaktur.docPeriod', f.docPeriod, { placeholder: 'MMYYYY', cls: 'mono' })) + '</div></div>' +
      '<h3 class="sub-h">Barang / jasa di faktur</h3>' +
      '<div class="ship-wrap"><table class="ship-ed fp-ed"><thead><tr><th>Nama</th><th class="c-opt">Jenis</th><th class="c-code">Kode</th><th class="c-um">Satuan Coretax</th></tr></thead>' +
      '<tbody id="fp-body">' + fpRows(o) + '</tbody></table></div>' +
      '<div class="items-foot"><button type="button" class="btn primary sm" data-act="export-xml">' + icon('download') + 'Unduh XML Coretax</button></div>' +
      '<p class="hint">Di Coretax: menu e-Faktur, e-Faktur Pajak Keluaran, Impor Data. Faktur baru sah setelah diunggah dan ditandatangani di Coretax DJP.</p></div></section>';
    var memo = card('Catatan internal', 'memo', textarea('memo', o.memo, { rows: 2, placeholder: 'Tidak dicetak. mis. info pembayaran, nomor resi, dll.' }));

    var preview =
      '<aside class="ed-preview" aria-label="Pratinjau dokumen">' +
      '<div class="pv-head"><div class="pv-tabs" role="tablist">' +
      C.DOC_TYPES.map(function (dt) {
        return '<button type="button" role="tab" class="pv-tab" data-act="show-doc" data-doc="' + dt.key + '">' + dt.tab + '<i data-c="tabdot-' + dt.key + '"></i></button>';
      }).join('') + '<span class="sep"></span>' +
      C.EXTRA_TYPES.map(function (dt) {
        return '<button type="button" role="tab" class="pv-tab x" data-act="show-doc" data-doc="' + dt.key + '">' + dt.tab + (dt.legal && !L.pages(dt.key).length ? '<i class="miss" title="Belum diunggah"></i>' : '') + '</button>';
      }).join('') +
      '</div><div class="pv-actions">' +
      '<div class="split">' +
      '<button type="button" class="btn primary sm" data-act="print">' + icon('printer') + 'Cetak / PDF</button>' +
      '<button type="button" class="btn primary sm caret" data-act="print-menu" aria-label="Pilihan cetak" aria-haspopup="true">' + icon('chev') + '</button>' +
      '<div class="menu" id="print-menu" hidden>' +
      '<button type="button" data-act="print">Dokumen ini saja</button>' +
      '<button type="button" data-act="print-numbered">Semua dokumen yang bernomor</button>' +
      '<button type="button" data-act="print-all">Kelima dokumen order</button>' +
      '<button type="button" data-act="print-extra">Draf e-Faktur + legalitas</button>' +
      '<button type="button" data-act="print-pack"><b>Paket lengkap</b> (order, e-Faktur, legalitas)</button>' +
      '</div></div>' +
      '<button type="button" class="btn sm" data-act="export-xlsx" title="Unduh 5 sheet seperti file Excel asli">' + icon('sheet') + 'Excel</button>' +
      '<button type="button" class="btn sm" data-act="export-xml" title="Unduh XML faktur pajak untuk Impor Data di Coretax">' + icon('download') + 'XML Coretax</button>' +
      '</div></div>' +
      '<div class="pv-opts"><span>Kertas A4 · Arial 12</span><span class="pv-scale" data-c="pv-pages"></span></div>' +
      '<div class="pv-note" data-c="pv-note" hidden></div>' +
      '<div class="pv-viewport" id="pv-viewport"><div class="pv-stage" id="pv-stage"><div class="pv-page" id="pv-page"></div></div></div>' +
      '</aside>';

    v.innerHTML =
      '<div class="page editor-page">' +
      '<header class="ed-head">' +
      '<div class="ed-head-l"><a class="back" href="#/">' + icon('back') + 'Daftar order</a>' +
      '<div class="ed-title"><h1 data-c="title"></h1><span class="badge" data-c="status"></span><span class="save-ind" id="save-ind" data-s="saved"></span></div></div>' +
      '<div class="head-actions">' +
      '<button type="button" class="btn" data-act="dup-current">' + icon('copy') + 'Duplikat</button>' +
      '<button type="button" class="btn" data-act="toggle-cancel" data-c="cancel-btn"></button>' +
      '<button type="button" class="btn danger" data-act="del-current">' + icon('trash') + 'Hapus</button>' +
      '</div></header>' +
      '<div class="editor">' +
      '<form class="ed-form" autocomplete="off" onsubmit="return false">' + customer + items + quote + invoice + deliv + bast + kw + faktur + memo + '</form>' +
      preview +
      '</div>' +
      datalists() +
      '</div>';
    setSaveInd('saved');
    $$('textarea.auto', v).forEach(autoGrow);
    refreshComputed();
    renderPreview();
    setupPreviewObserver();
  }

  function setC(key, text, html) {
    $$('[data-c="' + key + '"]').forEach(function (el) {
      if (html != null) el.innerHTML = html;
      else el.textContent = text;
    });
  }
  function placeholder(bind, val) {
    var el = $('[data-bind="' + bind + '"]');
    if (el) el.placeholder = val;
  }
  function setInput(bind, val) {
    var el = $('[data-bind="' + bind + '"]');
    if (el && document.activeElement !== el) el.value = val == null ? '' : val;
  }
  function dupInfo(type, o) {
    var no = String((o[type] && o[type].no) || '').trim().toLowerCase();
    if (!no) return '';
    var other = state.orders.find(function (x) {
      return x.id !== o.id && x[type] && String(x[type].no || '').trim().toLowerCase() === no;
    });
    return other ? 'Nomor ini juga dipakai di order ' + (other.customer.name || '(tanpa nama)') : '';
  }
  function refreshComputed() {
    var o = currentOrder();
    if (!o) return;
    var t = U.calcTotals(o);
    setC('title', o.customer.name || 'Order baru');
    var st = U.orderStatus(o);
    var meta = C.STATUS[st];
    var badge = $('[data-c="status"]');
    if (badge) {
      badge.className = 'badge ' + meta.tone;
      badge.textContent = meta.label;
    }
    setC('cancel-btn', null, o.cancelled ? icon('check') + 'Aktifkan lagi' : icon('ban') + 'Tandai batal');
    setC('subtotal', U.fmtRp(t.subtotal));
    setC('discount', (t.discount ? '− ' : '') + U.fmtRp(t.discount) + ' (' + U.fmtPct(t.discPct) + ')');
    setC('ppn', U.fmtRp(t.ppn) + ' (' + U.fmtPct(t.ppnPct) + ')');
    setC('total', U.fmtRp(t.total));
    setC('cost', t.hasCost ? U.fmtRp(t.cost) : '—');
    setC('profit', t.hasCost ? U.fmtRp(t.profit) + (t.dpp ? ' (' + U.fmtPct(Math.round((t.profit / t.dpp) * 1000) / 10) + ')' : '') : '—');
    o.items.forEach(function (it) {
      var el = $('[data-line="' + it.id + '"]');
      if (el) el.textContent = U.fmtRp(U.lineTotal(it));
    });
    setC('quote-valid', 'Berlaku sampai ' + U.fmtDate(U.addDays(o.quote.date || U.todayISO(), o.quote.validDays)));
    setC('inv-due', o.invoice.date ? 'Jatuh tempo ' + U.fmtDate(U.addDays(o.invoice.date, o.invoice.dueDays)) : 'Dihitung dari tanggal invoice');
    var ctx = GNG.docs.buildCtx(o, state.settings);
    setC('kw-words', U.rupiahWords(ctx.kuitansi.amount));
    placeholder('kuitansi.receivedFrom', o.customer.name || 'Nama pelanggan');
    placeholder('kuitansi.amount', U.fmtNum(t.total));
    placeholder('kuitansi.forPayment', U.autoForPayment(o) || 'Otomatis dari daftar barang');
    placeholder('bast.picName', o.pic.name || '');
    placeholder('bast.picPhone', o.pic.phone || '');
    DOC_KEYS.forEach(function (key) {
      var dd = o[key] || {};
      var chip = $('[data-c="chip-' + key + '"]');
      if (chip) {
        chip.className = 'chip ' + (dd.no ? 'on' : 'off');
        chip.textContent = dd.no ? dd.no : 'Belum bernomor';
      }
      var dot = $('[data-c="tabdot-' + key + '"]');
      if (dot) dot.className = dd.no ? 'on' : '';
      setC('dup-' + key, dupInfo(key, o));
    });
    $$('.pv-tab').forEach(function (bt) {
      var on = bt.dataset.doc === state.editor.doc;
      bt.classList.toggle('active', on);
      bt.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.doc-card').forEach(function (c) {
      c.classList.toggle('current', c.dataset.doc === state.editor.doc);
    });
    var fp = GNG.coretax.check(o, state.settings);
    var issues = fp.stop;
    var daftar = function (list, cls) {
      return list.length ? '<ul class="issues' + cls + '">' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '';
    };
    setC('fp-issues', null, (issues.length ? daftar(issues, '') : '<p class="fp-ok">' + icon('check') + 'Data lengkap, XML siap diunduh. DPP ' + U.fmtRp(fp.calc.sum.other / 100) + ', PPN ' + U.fmtRp(fp.calc.sum.vat / 100) + '.</p>') + daftar(fp.info, ' info'));
    $$('[data-c="fp-fasilitas"]').forEach(function (x) {
      x.hidden = fp.calc.kode !== '07' && fp.calc.kode !== '08';
    });
    placeholder('efaktur.buyerName', o.customer.name || 'Nama pelanggan');
    placeholder('efaktur.ref', o.invoice.no || 'Nomor invoice');
    var cur = o[state.editor.doc] || {};
    var pn = $('[data-c="pv-note"]');
    if (pn) {
      var extra = EXTRA_KEYS.indexOf(state.editor.doc) >= 0;
      var label = C.DOC_TYPES.concat(C.EXTRA_TYPES).find(function (x) {
        return x.key === state.editor.doc;
      }).label;
      var note = '';
      if (extra) {
        var need = state.editor.doc === 'legal' ? LEGAL_KEYS : LEGAL_KEYS.indexOf(state.editor.doc) >= 0 ? [state.editor.doc] : [];
        if (need.some(function (k) { return !L.pages(k).length; })) {
          note = '<span>' + icon('info') + 'Ada dokumen legalitas yang belum diunggah.</span><a class="btn xs" href="#/settings">' + icon('upload') + 'Unggah di Pengaturan</a>';
        } else if (state.editor.doc === 'efaktur') {
          note = '<span>' + icon('info') + (issues.length ? issues.length + ' hal perlu dilengkapi di bagian Draf e-Faktur.' : 'Data lengkap. XML Coretax siap diunduh.') + '</span>';
        }
      } else if (!cur.no) {
        note = '<span>' + icon('info') + esc(label) + ' belum bernomor.</span><button type="button" class="btn xs" data-act="auto-no" data-doc="' + state.editor.doc + '">' + icon('wand') + 'Buat nomor</button>';
      }
      pn.innerHTML = note;
      pn.hidden = !note;
    }
  }

  // ---------- pratinjau ----------
  var renderPreviewSoon = U.debounce(renderPreview, 140);
  var pvTurn = 0;
  async function renderPreview() {
    var o = currentOrder();
    if (!o || !$('#pv-page')) return;
    var turn = ++pvTurn;
    var tmp = document.createElement('div');
    tmp.innerHTML = GNG.docs.render(state.editor.doc, o, state.settings);
    await waitImages(tmp); // tinggi kop menentukan pembagian halaman
    var pg = $('#pv-page');
    if (turn !== pvTurn || !pg) return; // sudah ada ketikan yang lebih baru
    pg.style.transform = 'none'; // ukur tanpa skala layar; fitPreview memasangnya lagi
    pg.replaceChildren(tmp.firstElementChild);
    state.pvPages = GNG.docs.paginate(pg.firstElementChild);
    fitPreview();
  }
  var resizeObs = null;
  function setupPreviewObserver() {
    if (resizeObs) resizeObs.disconnect();
    var vp = $('#pv-viewport');
    if (!vp) return;
    if (window.ResizeObserver) {
      resizeObs = new ResizeObserver(function () {
        fitPreview();
      });
      resizeObs.observe(vp);
    }
  }
  function fitPreview() {
    var vp = $('#pv-viewport');
    var stage = $('#pv-stage');
    var pg = $('#pv-page');
    if (!vp || !stage || !pg || !pg.firstElementChild) return;
    var w = GNG.docs.PAPER.w * GNG.docs.PX_PER_MM;
    var avail = Math.max(220, vp.clientWidth - 28);
    var s = Math.min(1.15, avail / w);
    pg.style.width = w + 'px';
    pg.style.transform = 'scale(' + s + ')';
    stage.style.width = Math.round(w * s) + 'px';
    stage.style.height = Math.round(pg.offsetHeight * s) + 'px';
    setC('pv-pages', state.pvPages + ' halaman');
  }
  function showDoc(type) {
    if (VIEW_KEYS.indexOf(type) < 0) return;
    var changed = state.editor.doc !== type;
    state.editor.doc = type;
    if (state.editor.id) history.replaceState(null, '', '#/order/' + state.editor.id + '/' + type);
    refreshComputed();
    if (changed) renderPreview();
  }

  // ---------- operasi barang ----------
  function rerenderItems() {
    var o = currentOrder();
    if (!o) return;
    var body = $('#items-body');
    if (body) body.innerHTML = itemRows(o);
    $$('#items-body textarea.auto').forEach(autoGrow);
    refreshItemTables(o);
    refreshComputed();
    renderPreviewSoon();
  }
  function addItem() {
    var o = currentOrder();
    if (!o) return;
    var it = U.newItem();
    o.items.push(it);
    markDirty(o);
    rerenderItems();
    var el = $('[data-item="' + it.id + '"][data-f="name"]');
    if (el) el.focus();
  }
  function delItem(id) {
    var o = currentOrder();
    if (!o) return;
    var idx = o.items.findIndex(function (x) {
      return x.id === id;
    });
    if (idx < 0) return;
    var it = o.items[idx];
    o.items.splice(idx, 1);
    if (!o.items.length) o.items.push(U.newItem());
    markDirty(o);
    rerenderItems();
    if (!U.isItemEmpty(it)) {
      state.lastDeleted = { orderId: o.id, item: it, idx: idx };
      toast('Baris "' + (it.name || it.desc || 'tanpa nama') + '" dihapus.', 'info', 6000, { label: 'Urungkan', act: 'undo-item' });
    }
  }
  function undoItem() {
    var ld = state.lastDeleted;
    var o = currentOrder();
    if (!ld || !o || o.id !== ld.orderId) return;
    if (o.items.length === 1 && U.isItemEmpty(o.items[0])) o.items = [];
    o.items.splice(Math.min(ld.idx, o.items.length), 0, ld.item);
    state.lastDeleted = null;
    markDirty(o);
    rerenderItems();
  }
  function moveItem(id, dir) {
    var o = currentOrder();
    if (!o) return;
    var i = o.items.findIndex(function (x) {
      return x.id === id;
    });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= o.items.length) return;
    var tmp = o.items[i];
    o.items[i] = o.items[j];
    o.items[j] = tmp;
    markDirty(o);
    rerenderItems();
    var btn = $('[data-act="' + (dir < 0 ? 'item-up' : 'item-down') + '"][data-id="' + id + '"]');
    if (btn) btn.focus();
  }
  function priceFromCost(id) {
    var o = currentOrder();
    if (!o) return;
    var it = o.items.find(function (x) {
      return x.id === id;
    });
    if (!it) return;
    var cost = U.parseMoney(it.cost);
    if (!cost) {
      toast('Isi harga modal terlebih dahulu.', 'warn');
      return;
    }
    var mk = U.parseNum(state.settings.defaults.markupPct);
    it.price = Math.ceil((cost * (1 + mk / 100)) / 1000) * 1000;
    var inp = $('[data-item="' + id + '"][data-f="price"]');
    if (inp) inp.value = U.fmtNum(it.price);
    markDirty(o);
    refreshComputed();
    renderPreviewSoon();
  }
  function masterFind(list, n) {
    return ((state.master && state.master[list]) || []).find(function (x) {
      return String(x.name || '').trim().toLowerCase() === n;
    });
  }
  /* Kontak & data faktur pelanggan diisi dari order terakhirnya, lalu dari paket data. */
  function fillCustomer(name) {
    var o = currentOrder();
    var n = String(name || '').trim().toLowerCase();
    if (!o || !n) return;
    var prev = state.orders
      .filter(function (x) {
        return x.id !== o.id && String(x.customer.name || '').trim().toLowerCase() === n;
      })
      .sort(function (a, b) {
        return String(b.updatedAt).localeCompare(String(a.updatedAt));
      });
    var m = masterFind('customers', n) || {};
    var changed = false;
    var put = function (path, fallback) {
      if (U.getPath(o, path)) return;
      var src = prev.find(function (x) {
        return U.getPath(x, path);
      });
      var v = src ? U.getPath(src, path) : fallback;
      if (!v) return;
      U.setPath(o, path, v);
      setInput(path, v);
      changed = true;
    };
    put('customer.contact', m.contact);
    put('efaktur.buyerName');
    put('efaktur.buyerNpwp');
    put('efaktur.buyerNik');
    put('efaktur.buyerTku');
    put('efaktur.buyerAddress', m.address);
    put('efaktur.buyerEmail');
    if (!changed) return;
    markDirty(o);
    refreshComputed();
    renderPreviewSoon();
  }
  function fillItem(itemId, name) {
    var o = currentOrder();
    var n = String(name || '').trim().toLowerCase();
    if (!o || !n) return;
    var it = o.items.find(function (x) {
      return x.id === itemId;
    });
    if (!it) return;
    var found = null;
    var ts = '';
    state.orders.forEach(function (x) {
      x.items.forEach(function (y) {
        if (y.id !== itemId && String(y.name || '').trim().toLowerCase() === n && String(x.updatedAt) >= ts) {
          found = y;
          ts = String(x.updatedAt);
        }
      });
    });
    var dariMaster = !found;
    found = found || masterFind('items', n);
    if (!found) return;
    var changed = false;
    if (!it.desc && found.desc) {
      it.desc = found.desc;
      changed = true;
    }
    if (!it.unit && found.unit) {
      it.unit = found.unit;
      changed = true;
    }
    if (!U.parseMoney(it.price) && U.parseMoney(found.price)) {
      it.price = U.parseMoney(found.price);
      changed = true;
    }
    if (!U.parseMoney(it.cost) && U.parseMoney(found.cost)) {
      it.cost = U.parseMoney(found.cost);
      changed = true;
    }
    ['fpOpt', 'fpCode', 'fpUnit'].forEach(function (k) {
      if (it[k] || !found[k]) return;
      it[k] = found[k];
      changed = true;
    });
    if (!changed) return;
    markDirty(o);
    // perbarui kolom di tempat (tanpa render ulang) agar fokus keyboard tidak hilang
    var row = $('[data-row="' + itemId + '"]');
    var setF = function (f, v) {
      var el = row && row.querySelector('[data-f="' + f + '"]');
      if (!el || document.activeElement === el) return;
      el.value = v;
      if (el.tagName === 'TEXTAREA') autoGrow(el);
    };
    setF('desc', it.desc);
    setF('unit', it.unit);
    setF('price', fmtInputMoney(it.price));
    setF('cost', fmtInputMoney(it.cost));
    refreshItemTables(o);
    refreshComputed();
    renderPreviewSoon();
    toast('Data "' + found.name + '" diisi dari ' + (dariMaster ? 'katalog. Periksa harganya.' : 'order sebelumnya.'), 'info');
  }

  // ---------- nomor otomatis ----------
  async function autoNumber(type) {
    var o = currentOrder();
    if (!o || DOC_KEYS.indexOf(type) < 0) return;
    var d = o[type];
    if (d.no) {
      var ok = await confirmBox('Ganti nomor?', '<p>' + esc(DOC_SHORT[type]) + ' ini sudah bernomor <b>' + esc(d.no) + '</b>. Ganti dengan nomor urut berikutnya?</p>', 'Ganti nomor');
      if (!ok) return;
    }
    if (!d.date) d.date = U.todayISO();
    var seq = U.nextSeq(type, d.date, state.orders, state.settings, o.id);
    d.no = U.formatDocNo(state.settings.numbering[type].format, seq, d.date);
    var noEl = $('[data-bind="' + type + '.no"]');
    if (noEl) noEl.value = d.no;
    var dEl = $('[data-bind="' + type + '.date"]');
    if (dEl) dEl.value = d.date;
    markDirty(o);
    if (state.editor.doc !== type) showDoc(type);
    else {
      refreshComputed();
      renderPreviewSoon();
    }
    toast('Nomor ' + DOC_SHORT[type] + ': ' + d.no, 'ok');
  }

  // ---------- cetak ----------
  function waitImages(root) {
    var imgs = $$('img', root);
    return Promise.all(
      imgs.map(function (img) {
        if (img.complete) return Promise.resolve();
        return new Promise(function (res) {
          img.addEventListener('load', res, { once: true });
          img.addEventListener('error', res, { once: true });
        });
      })
    );
  }
  async function printDocs(types) {
    var o = currentOrder();
    if (!o || !types.length) return;
    closeMenus();
    await flushSave();
    var root = $('#print-root');
    root.innerHTML = types
      .map(function (t) {
        return GNG.docs.render(t, o, state.settings);
      })
      .join('');
    await waitImages(root);
    root.classList.add('measure');
    $$('.doc-set', root).forEach(GNG.docs.paginate);
    root.classList.remove('measure');
    state.prevTitle = document.title;
    document.title = GNG.docs.fileBase(types.length === 1 ? types[0] : 'all', o);
    document.body.classList.add('printing');
    state.printing = true;
    window.print();
    setTimeout(endPrint, 400);
  }
  /* Paket cetak: legalitas yang belum diunggah dilewati, e-Faktur hanya untuk PKP. */
  function printPack(base) {
    var skip = [];
    var list = base.slice();
    if (state.settings.tax.isPkp) list.push('efaktur');
    else skip.push('e-Faktur (belum PKP)');
    LEGAL_KEYS.forEach(function (k) {
      if (L.pages(k).length) list.push(k);
      else skip.push(k === 'pkp' ? 'SK PKP' : k.toUpperCase());
    });
    if (skip.length) toast('Tidak ikut dicetak: ' + skip.join(', ') + '.', 'warn', 7000);
    printDocs(list);
  }
  function endPrint() {
    document.body.classList.remove('printing');
    var root = $('#print-root');
    if (root) root.innerHTML = '';
    if (state.prevTitle) {
      document.title = state.prevTitle;
      state.prevTitle = null;
    }
    state.printing = false;
  }

  // ---------- XML Coretax ----------
  async function exportXml() {
    var o = currentOrder();
    if (!o) return;
    await flushSave();
    var r = GNG.coretax.check(o, state.settings);
    if (r.stop.length) {
      showDoc('efaktur');
      var c = $('[data-card="efaktur"]');
      if (c) c.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast('XML belum bisa dibuat. ' + r.stop.length + ' hal perlu dilengkapi di bagian Draf e-Faktur.', 'warn', 7000);
      return;
    }
    var no = (o.invoice.no || 'draf').replace(/\//g, '-');
    U.downloadBlob(new Blob([GNG.coretax.build(o, state.settings)], { type: 'application/xml' }), U.safeFileName('FAKTUR PAJAK ' + no + ' - ' + (o.customer.name || 'Tanpa nama')) + '.xml');
    toast('File XML diunduh. Periksa lagi di Coretax sebelum diunggah dan ditandatangani.' + (r.info.length ? ' Ada ' + r.info.length + ' catatan di bagian Draf e-Faktur.' : ''), 'ok', 7000);
  }

  // ---------- Excel ----------
  async function exportXlsx() {
    var o = currentOrder();
    if (!o) return;
    await flushSave();
    var t = toast('Menyiapkan file Excel…', 'info', 0);
    try {
      var blob = await GNG.excel.exportOrder(o, state.settings);
      U.downloadBlob(blob, GNG.docs.fileBase('all', o) + '.xlsx');
      t.remove();
      toast('File Excel (5 sheet) diunduh.', 'ok');
    } catch (e) {
      console.error(e);
      t.remove();
      toast(e.message || String(e), 'danger', 7000);
    }
  }
  async function exportRekap() {
    var list = state.route.name === 'home' ? filteredOrders() : state.orders;
    if (!list.length) {
      toast('Tidak ada order untuk direkap.', 'warn');
      return;
    }
    var t = toast('Menyiapkan rekap…', 'info', 0);
    try {
      var blob = await GNG.excel.exportRekap(list, state.settings);
      U.downloadBlob(blob, 'Rekap Order ' + GNG.company.pendek + ' ' + U.todayISO() + '.xlsx');
      t.remove();
      toast('Rekap ' + list.length + ' order diunduh.', 'ok');
    } catch (e) {
      console.error(e);
      t.remove();
      toast(e.message || String(e), 'danger', 7000);
    }
  }
  // ---------- duplikat / hapus ----------
  async function duplicate(id) {
    var src = findOrder(id);
    if (!src) return;
    await flushSave();
    var n = U.duplicateOrder(src, state.settings);
    state.orders.push(n);
    await GNG.store.saveOrder(n);
    toast('Order diduplikasi. Nomor dokumen dikosongkan.', 'ok');
    location.hash = '#/order/' + n.id;
  }
  async function removeOrder(id) {
    var o = findOrder(id);
    if (!o) return;
    var no = U.mainNo(o);
    var ok = await confirmBox(
      'Hapus order ini?',
      '<p>Order <b>' + esc(o.customer.name || '(tanpa nama)') + '</b>' + (no ? ' (' + esc(no) + ')' : '') +
        (state.cloud ? ' akan dihapus permanen dari server, untuk semua admin.</p>' : ' akan dihapus permanen dari browser ini.</p>'),
      'Hapus',
      true
    );
    if (!ok) return;
    dirty.delete(id);
    await GNG.store.deleteOrder(id);
    state.orders = state.orders.filter(function (x) {
      return x.id !== id;
    });
    toast('Order dihapus.', 'ok');
    if (state.route.name === 'editor') {
      state.route = { name: 'deleted' };
      location.hash = '#/';
    } else renderHome();
    updateSideMeta();
  }

  // ======================================================
  //  PENGATURAN
  // ======================================================
  function sfield(label, path, a) {
    a = a || {};
    var val = U.getPath(state.settings, path);
    return field(label, input(path, val, { attr: 'data-set', kind: a.kind, type: a.type, placeholder: a.placeholder }), { help: a.help });
  }
  function sarea(label, path, rows, help) {
    return field(label, textarea(path, U.getPath(state.settings, path), { attr: 'data-set', rows: rows }), { help: help });
  }
  function setCard(title, body, cls) {
    return '<section class="card set-card' + (cls ? ' ' + cls : '') + '"><header class="card-h"><h2>' + title + '</h2></header><div class="card-b">' + body + '</div></section>';
  }
  function renderSettings() {
    var s = state.settings;
    var numRows = C.DOC_TYPES.map(function (d) {
      var n = s.numbering[d.key];
      return (
        '<tr><td>' + d.label + '</td>' +
        '<td><input class="inp mono" data-set="numbering.' + d.key + '.format" value="' + esc(n.format) + '" aria-label="Format nomor ' + d.label + '"></td>' +
        '<td><input class="inp num" type="number" min="1" data-set="numbering.' + d.key + '.start" data-kind="int" value="' + esc(n.start) + '" aria-label="Nomor awal ' + d.label + '"></td>' +
        '<td class="mono next" data-c="next-' + d.key + '"></td></tr>'
      );
    }).join('');
    $('#view').innerHTML =
      '<div class="page settings-page">' +
      '<header class="page-head"><div><h1>Pengaturan</h1><p class="sub">' +
      (state.cloud ? 'Tersimpan otomatis di server dan berlaku untuk semua admin.' : 'Tersimpan otomatis di browser ini dan dipakai di semua dokumen.') +
      '</p></div></header>' +
      '<div class="set-grid"><div class="set-col">' +
      setCard(
        'Profil perusahaan',
        '<div class="grid g2">' +
          sfield('Nama perusahaan', 'company.name') +
          sfield('Bidang usaha di kop', 'company.tagline') +
          sfield('Alamat', 'company.address') +
          sfield('E-mail', 'company.email', { type: 'email' }) +
          sfield('No. telepon', 'company.phone', { type: 'tel', help: 'Ditulis di kalimat penutup setiap dokumen' }) +
          sfield('Kota', 'company.city', { help: 'Untuk tanggal di kuitansi' }) +
          sfield('Nama bank', 'company.bankName') +
          sfield('No. rekening', 'company.bankAccount') +
          sfield('Atas nama rekening', 'company.bankHolder') +
          sfield('Nama direktur', 'company.directorName', { help: 'Penanda tangan invoice & kuitansi' }) +
          sfield('Jabatan', 'company.directorTitle') +
          '</div>'
      ) +
      setCard(
        'Identitas pajak',
        '<label class="switch"><input type="checkbox" data-set="tax.isPkp"' + (s.tax.isPkp ? ' checked' : '') + '><span>Perusahaan sudah dikukuhkan sebagai PKP</span></label>' +
          '<p class="hint">Jika belum PKP, isi PPN bawaan 0% dan jangan terbitkan faktur pajak.</p><div class="grid g2">' +
          sfield('Nama sesuai NPWP', 'tax.name') +
          sfield('NPWP (16 digit)', 'tax.npwp') +
          sfield('Kota penerbitan', 'tax.city') +
          sfield('Penanda tangan faktur', 'tax.signer') +
          sfield('Kode tempat usaha / 6 digit akhir NITKU', 'tax.tku') +
          sfield('Kode barang/jasa bawaan', 'tax.goodsCode') +
          '</div>' + sarea('Alamat sesuai NPWP', 'tax.address', 2)
      ) +
      setCard(
        'Nilai bawaan order baru',
        '<div class="grid g2">' +
          sfield('Nama PIC', 'defaults.picName') +
          sfield('No. kontak PIC', 'defaults.picPhone', { type: 'tel' }) +
          sfield('PPN (%)', 'defaults.ppnPct', { kind: 'num' }) +
          sfield('Diskon (%)', 'defaults.discountPct', { kind: 'num' }) +
          sfield('Quote berlaku (hari)', 'defaults.quoteValidDays', { kind: 'int', type: 'number' }) +
          sfield('Jatuh tempo invoice (hari)', 'defaults.invoiceDueDays', { kind: 'int', type: 'number' }) +
          sfield('Markup harga dari modal (%)', 'defaults.markupPct', { kind: 'num', help: 'Untuk tombol "+%" di kolom harga modal' }) +
          field(
            'Format angka',
            '<select class="inp" data-set="defaults.numberStyle">' +
              '<option value="en"' + (s.defaults.numberStyle !== 'id' ? ' selected' : '') + '>1,900,000 (seperti cetakan Excel)</option>' +
              '<option value="id"' + (s.defaults.numberStyle === 'id' ? ' selected' : '') + '>1.900.000 (format Indonesia)</option>' +
              '</select>'
          ) +
          '</div>' +
          sarea('Catatan bawaan Quote (NOTE)', 'defaults.quoteNotes', 3, 'Satu baris = satu poin')
      ) +
      '</div><div class="set-col">' +
      (state.cloud ? accountCard() : '') +
      setCard('Dokumen legalitas', '<div id="legal-slots"></div><p class="hint">Unggah JPG, PNG, atau PDF. Dokumen tersimpan di server dan di file backup, hanya terbaca akun yang disetujui, tidak ikut ke GitHub.</p>') +
      setCard(
        'Logo perusahaan',
        '<img class="logo-prev" id="logo-prev" alt="Logo" hidden><p class="hint" id="logo-none" hidden>Logo belum ada. Kop surat memakai inisial sementara.</p>' +
          '<div class="row-btns"><button type="button" class="btn" data-act="logo-upload">' + icon('upload') + 'Unggah logo</button><button type="button" class="btn ghost" data-act="logo-reset">Hapus logo unggahan</button></div>' +
          '<p class="hint">Kop surat otomatis disusun dari logo, nama, bidang usaha, alamat, dan telepon.</p>'
      ) +
      setCard(
        'Kop surat',
        '<div class="kop-prev"><img id="kop-img" alt="Pratinjau kop surat"></div>' +
          '<div class="row-btns"><button type="button" class="btn" data-act="kop-upload">' + icon('upload') + 'Ganti gambar kop</button>' +
          '<button type="button" class="btn ghost" data-act="kop-reset">Pakai kop bawaan</button></div>' +
          '<p class="hint">Gunakan gambar memanjang (PNG/JPG), mis. 3508 × 788 piksel. Dipakai di semua dokumen dan file Excel.</p>'
      ) +
      setCard(
        'Data & backup',
        (state.cloud
          ? '<p>Data order tersimpan di server Firebase (Jakarta) dan bisa dibuka semua admin dari laptop mana pun. Paket gratis tidak punya backup otomatis, jadi <b>unduh backup secara berkala</b> dan simpan di tempat aman (mis. Google Drive).</p>'
          : '<p>Semua order tersimpan di browser komputer ini. <b>Unduh backup secara berkala</b> dan simpan di tempat aman (mis. Google Drive). File backup juga dipakai untuk memindahkan data ke komputer lain.</p>') +
          '<div class="row-btns"><button type="button" class="btn primary" data-act="backup">' + icon('download') + 'Unduh backup (.json)</button>' +
          '<button type="button" class="btn" data-act="restore">' + icon('upload') + 'Pulihkan dari backup</button></div>' +
          '<div class="storage-info" id="storage-info"></div>' +
          '<div class="danger-zone"><div><b>Hapus semua data</b><p>' +
          (state.cloud ? 'Menghapus semua order dan pengaturan di server, untuk semua admin.' : 'Menghapus semua order dan pengaturan dari browser ini.') +
          '</p></div>' +
          '<button type="button" class="btn danger" data-act="clear-all">' + icon('trash') + 'Hapus semua</button></div>'
      ) +
      setCard(
        'Aplikasi',
        '<p>Gross Nusa Order versi ' + esc(C.APP_VERSION) + '. Bisa dipasang seperti program desktop (Chrome / Edge). ' +
          (state.cloud
            ? 'Jika saat login "Ingat saya" dicentang, data terakhir tetap bisa dibuka saat internet putus; perubahan dikirim otomatis begitu online lagi.'
            : 'Tetap berjalan tanpa internet.') +
          '</p>' +
          '<div class="row-btns"><button type="button" class="btn primary" data-act="install" data-install-btn hidden>' + icon('monitor') + 'Instal di komputer ini</button></div>' +
          '<p class="hint" id="install-hint"></p>'
      ) +
      '</div>' +
      setCard(
        'Penomoran dokumen',
        '<label class="switch"><input type="checkbox" data-set="numbering.resetYearly"' + (s.numbering.resetYearly ? ' checked' : '') + '><span>Nomor urut kembali ke 1 setiap tahun baru</span></label>' +
          '<div class="grid g2 mt">' + sfield('Nomor awal berlaku untuk tahun', 'numbering.startYear', { kind: 'int', type: 'number' }) + '</div>' +
          '<div class="table-wrap"><table class="num-table"><thead><tr><th>Dokumen</th><th>Format</th><th>Nomor awal</th><th>Nomor berikutnya</th></tr></thead><tbody>' + numRows + '</tbody></table></div>' +
          '<p class="hint">Kode: <code>{NO:4}</code> nomor urut 4 digit · <code>{NO}</code> tanpa nol di depan · <code>{BLN}</code> bulan romawi · <code>{BLN2}</code> bulan 2 digit · <code>{THN}</code> tahun · <code>{THN2}</code> tahun 2 digit. ' +
          'Nomor berikutnya = nomor terbesar yang sudah dipakai + 1, minimal sama dengan nomor awal.</p>',
        'wide'
      ) +
      setCard(
        'Teks pada dokumen',
        '<div class="grid g2">' +
          sfield('Pembuka Quote', 'texts.quoteIntro') +
          sfield('Pembuka Invoice', 'texts.invoiceIntro') +
          sfield('Pembuka Delivery Order', 'texts.doIntro') +
          sfield('Pembuka BAST', 'texts.bastIntro') +
          '</div>' +
          sarea('Penutup Quote', 'texts.quoteFooter', 2) +
          sfield('Kalimat persetujuan Quote', 'texts.quoteAgree') +
          sfield('Terima kasih (Inggris: Quote, Invoice, DO)', 'texts.thanksEn') +
          sfield('Terima kasih (Indonesia: BAST)', 'texts.thanksId'),
        'wide'
      ) +
      '</div></div>';
    $$('textarea.auto').forEach(autoGrow);
    refreshKop();
    renderLegalSlots();
    updateNextNumbers();
    updateStorageInfo();
    updateInstallUI();
    if (state.cloud) loadAdmins();
  }

  // ---------- akun & admin (mode server) ----------
  function accountCard() {
    var u = state.user || {};
    return setCard(
      'Akun & admin',
      '<div class="acct-line"><div class="acct-who"><span class="lbl">Masuk sebagai</span><b>' + esc(u.email || '-') + '</b></div>' +
        '<div class="row-btns"><button type="button" class="btn sm" data-act="change-pw">' + icon('key') + 'Ganti password</button>' +
        '<button type="button" class="btn sm" data-act="logout">' + icon('logout') + 'Keluar</button></div></div>' +
        '<h3 class="sub-h">Daftar admin</h3>' +
        '<div class="admin-list" id="admin-list"><div class="admin-row muted">Memuat…</div></div>' +
        (isOwner() ? '<h3 class="sub-h mt">Pendaftar</h3><div class="admin-list" id="request-list"></div>' : '') +
        '<p class="hint">Hanya akun di daftar admin yang bisa membuka dan mengubah data ketiga perusahaan. Orang baru mendaftar sendiri lewat halaman masuk, lalu menunggu persetujuan. Hanya akun pemilik yang bisa menyetujui, menolak, dan mencabut. Emailnya tidak diperiksa otomatis, jadi pastikan dulu ke orangnya sebelum menyetujui. <b>Manajer</b> adalah admin yang juga boleh menyetujui pengeluaran di menu Payroll &amp; Kas.</p>'
    );
  }
  function isOwner() {
    return !!state.user && state.user.role === 'pemilik';
  }
  async function loadRequests() {
    if (!isOwner()) return;
    var all = await GNG.cloud.listRequests();
    state.requests = all.filter(function (r) {
      return r.status === 'menunggu';
    });
    var el = $('#request-list');
    if (!el) return;
    var btn = function (act, cls, label, r) {
      return '<button type="button" class="btn xs ' + cls + '" data-act="' + act + '" data-uid="' + esc(r.uid) + '" data-email="' + esc(r.email) + '">' + label + '</button>';
    };
    el.innerHTML =
      all.map(function (r) {
        var wait = r.status === 'menunggu';
        return '<div class="admin-row"><div class="who"><b>' + esc(r.email) + '</b><small>' + (wait ? 'Menunggu persetujuan' : r.status === 'dicabut' ? 'Akses dicabut' : 'Ditolak') + '</small></div>' +
          btn('approve', 'primary', 'Setujui', r) + (wait ? btn('reject', 'danger', 'Tolak', r) : '') + '</div>';
      }).join('') || '<div class="admin-row muted">Tidak ada pendaftar.</div>';
  }
  async function loadAdmins() {
    loadRequests().catch(function (e) {
      toast(errText(e), 'danger', 7000);
    });
    var el = $('#admin-list');
    if (!el) return;
    try {
      var list = await GNG.cloud.listAdmins();
      list.sort(function (a, b) {
        return String(a.email || '~' + a.uid).localeCompare(String(b.email || '~' + b.uid));
      });
      el = $('#admin-list');
      if (!el) return;
      el.innerHTML =
        list
          .map(function (a) {
            var me = state.user && a.uid === state.user.uid;
            return (
              '<div class="admin-row"><div class="who"><b>' + esc(a.email || '(email tercatat setelah login pertama)') +
              (me ? ' <span class="badge info">Anda</span>' : '') + '</b>' +
              '<small>Sejak ' + esc(U.fmtDateShort(String(a.addedAt || '').slice(0, 10))) + '</small></div>' +
              (a.role === 'pemilik' ? '<span class="badge">Pemilik</span>' : a.role === 'manajer' ? '<span class="badge ok">Manajer</span>' : '') +
              (me || !isOwner() || a.role === 'pemilik' ? '' : '<button type="button" class="btn xs" data-act="set-role" data-role="' + (a.role === 'manajer' ? 'admin' : 'manajer') + '" data-uid="' + esc(a.uid) + '" data-email="' + esc(a.email || '') + '">' + (a.role === 'manajer' ? 'Jadikan admin biasa' : 'Jadikan Manajer') + '</button>') +
              (me || !isOwner() || a.role === 'pemilik' ? '' : '<button type="button" class="btn xs danger" data-act="remove-admin" data-uid="' + esc(a.uid) + '" data-email="' + esc(a.email || '') + '">Cabut akses</button>') +
              '</div>'
            );
          })
          .join('') || '<div class="admin-row muted">Belum ada admin.</div>';
    } catch (e) {
      el = $('#admin-list');
      if (el) el.innerHTML = '<div class="admin-row bad">' + esc(GNG.cloud.errorText(e)) + '</div>';
    }
  }
  function pwInput(name, ac) {
    return (
      '<span class="pw-wrap"><input class="inp" type="password" name="' + name + '" autocomplete="' + ac + '" spellcheck="false">' +
      '<button type="button" class="pw-eye" data-act="pw-toggle" aria-label="Tampilkan password" title="Tampilkan password">' + icon('eye') + '</button></span>'
    );
  }
  function errText(e) {
    return GNG.cloud.errorText(e);
  }
  /* Dialog berisi formulir; tetap terbuka sampai isian valid atau dibatalkan. */
  function formModal(opts) {
    return new Promise(function (resolve) {
      var dlg = $('#modal');
      dlg.innerHTML =
        '<form class="modal-box' + (opts.cls ? ' ' + opts.cls : '') + '" novalidate autocomplete="off">' +
        '<h3>' + esc(opts.title) + '</h3>' +
        '<div class="modal-body">' + opts.body + '<p class="form-msg err" hidden></p></div>' +
        '<div class="modal-actions"><button type="button" class="btn" data-x>Batal</button>' +
        '<button type="submit" class="btn primary">' + esc(opts.okLabel || 'Simpan') + '</button></div></form>';
      var form = dlg.querySelector('form');
      var msg = form.querySelector('.form-msg');
      var done = false;
      form.querySelector('[data-x]').addEventListener('click', function () {
        dlg.close();
      });
      form.addEventListener('submit', async function (ev) {
        ev.preventDefault();
        var btn = form.querySelector('[type="submit"]');
        btn.disabled = true;
        msg.hidden = true;
        try {
          var res = await opts.submit(form);
          done = true;
          dlg.close();
          resolve(res);
        } catch (e) {
          msg.textContent = errText(e);
          msg.hidden = false;
          btn.disabled = false;
        }
      });
      dlg.onclose = function () {
        if (!done) resolve(null);
      };
      dlg.returnValue = '';
      dlg.showModal();
      // formulir yang sudah diisi tidak tertutup tanpa sengaja oleh tombol Esc
      dlg.oncancel = function (ev) {
        if (opts.jaga && form.dataset.isi) ev.preventDefault();
      };
      form.addEventListener('input', function () {
        form.dataset.isi = '1';
      });
      if (opts.open) opts.open(form);
      var first = form.querySelector('input:not([type="radio"])');
      if (first && !opts.jaga) first.focus();
    });
  }
  async function decide(el, fn, done) {
    el.disabled = true;
    try {
      await fn(el.dataset.uid, el.dataset.email);
      toast(el.dataset.email + ' ' + done, 'ok', 5000);
      loadAdmins();
    } catch (e) {
      el.disabled = false;
      toast(errText(e), 'danger', 7000);
    }
  }
  async function changePasswordDialog() {
    var ok = await formModal({
      title: 'Ganti password',
      okLabel: 'Simpan password',
      body:
        field('Password sekarang', pwInput('current', 'current-password')) +
        field('Password baru', pwInput('next', 'new-password'), { help: 'Minimal 8 karakter.' }) +
        field('Ulangi password baru', pwInput('again', 'new-password')),
      submit: async function (f) {
        if (!f.current.value) throw new Error('Isi password sekarang.');
        if (f.next.value.length < 8) throw new Error('Password baru minimal 8 karakter.');
        if (f.next.value !== f.again.value) throw new Error('Ulangan password baru tidak sama.');
        try {
          await GNG.cloud.changePassword(f.current.value, f.next.value);
        } catch (e) {
          if (/invalid-credential|wrong-password|invalid-login-credentials/.test((e && e.code) || '')) throw new Error('Password sekarang salah.');
          throw e;
        }
        return true;
      }
    });
    if (ok) toast('Password diganti.', 'ok');
  }
  async function removeAdmin(el) {
    var uid = el.dataset.uid;
    var who = el.dataset.email || uid;
    var ok = await confirmBox(
      'Cabut akses admin?',
      '<p><b>' + esc(who) + '</b> tidak akan bisa membuka data lagi. Anda bisa menyetujuinya kembali kapan saja di daftar Pendaftar.</p>',
      'Cabut akses',
      true
    );
    if (!ok) return;
    try {
      await GNG.cloud.removeAdmin(uid, who);
      toast('Akses ' + who + ' dicabut.', 'ok');
      loadAdmins();
    } catch (e) {
      toast(GNG.cloud.errorText(e), 'danger', 7000);
    }
  }
  async function logout() {
    var n = GNG.cloud.pending();
    if (n > 0) {
      var ok = await confirmBox(
        'Keluar sekarang?',
        '<p>Masih ada <b>' + n + ' perubahan</b> yang belum terkirim ke server' + (navigator.onLine ? '' : ' (sedang offline)') + '. Jika keluar sekarang, perubahan itu bisa hilang.</p>',
        'Tetap keluar',
        true
      );
      if (!ok) return;
    }
    await flushSave();
    state.ready = false;
    toast('Keluar…', 'info', 0);
    await GNG.cloud.signOut();
    location.replace(location.pathname + location.search);
  }
  function renderLegalSlots() {
    var el = $('#legal-slots');
    if (!el) return;
    el.innerHTML = '<div class="lg-slots">' + LEGAL_KEYS.map(function (k) {
      var d = GNG.legal[k] || {};
      var p = L.pages(k);
      return (
        '<div class="lg-slot"><b>' + (k === 'pkp' ? 'SK PKP' : k.toUpperCase()) + '</b>' +
        '<div class="th">' + (p.length ? '<img src="' + esc(p[0]) + '" alt="">' : 'Belum diunggah') + '</div>' +
        '<input class="inp" data-legal-no="' + k + '" value="' + esc(d.no || '') + '" placeholder="Nomor dokumen" aria-label="Nomor ' + esc(L.LABEL[k]) + '">' +
        '<div class="row-btns"><button type="button" class="btn sm" data-act="legal-up" data-k="' + k + '">' + icon('upload') + (p.length ? 'Ganti' : 'Unggah') + '</button>' +
        (p.length ? '<button type="button" class="btn sm danger" data-act="legal-del" data-k="' + k + '" aria-label="Hapus ' + k + '">' + icon('trash') + '</button>' : '') + '</div>' +
        (p.length > 1 ? '<small class="help">' + p.length + ' lembar</small>' : '') + '</div>'
      );
    }).join('') + '</div>';
  }
  function saveLegal() {
    return GNG.store.setMeta('legal', GNG.legal).catch(function (e) {
      toast('Gagal menyimpan dokumen: ' + (e.message || e), 'danger', 7000);
    });
  }
  async function uploadLegal(k) {
    var files = await pickFile('image/png,image/jpeg,image/webp,application/pdf', true);
    if (!files.length) return;
    var w = toast('Memproses dokumen…', 'info', 0);
    try {
      var pages = await L.filesToPages(files);
      GNG.legal[k] = { no: (GNG.legal[k] || {}).no || '', pages: pages };
      await saveLegal();
      toast('Dokumen tersimpan (' + pages.length + ' lembar).', 'ok');
    } catch (e) {
      toast(e.message || String(e), 'danger', 7000);
    }
    w.remove();
    renderLegalSlots();
  }
  async function removeLegal(k) {
    if (!(await confirmBox('Hapus dokumen ini?', '<p>' + esc(L.LABEL[k]) + ' dihapus dari server, untuk semua admin.</p>', 'Hapus', true))) return;
    GNG.legal[k] = { no: (GNG.legal[k] || {}).no || '', pages: [] };
    await saveLegal();
    renderLegalSlots();
  }
  async function uploadLogo() {
    var files = await pickFile('image/png,image/jpeg,image/webp');
    if (!files.length) return;
    try {
      state.settings.company.logo = await fitForCloud(await downscaleImage(await U.readFileAs(files[0], 'dataurl'), 800));
      await GNG.store.saveSettings(state.settings);
      await refreshKop();
      toast('Logo disimpan.', 'ok');
    } catch (e) {
      toast('Logo tidak bisa dipakai: ' + (e.message || e), 'danger');
    }
  }
  async function refreshKop() {
    await GNG.kop.refresh(state.settings);
    updateKopPreview();
    showLogo($('.brand img'));
    showLogo($('#logo-prev'), $('#logo-none'));
  }
  function showLogo(img, none) {
    if (!img) return;
    img.onload = function () {
      img.hidden = false;
      if (none) none.hidden = true;
    };
    img.onerror = function () {
      img.hidden = true;
      if (none) none.hidden = false;
    };
    img.src = state.settings.company.logo || GNG.company.logo;
  }
  var refreshKopSoon = U.debounce(refreshKop, 500);
  function updateKopPreview() {
    var img = $('#kop-img');
    if (img) img.src = state.settings.company.letterhead || C.DEFAULT_LETTERHEAD;
  }
  function updateNextNumbers() {
    DOC_KEYS.forEach(function (k) {
      setC('next-' + k, U.previewNextNo(k, state.settings, state.orders));
    });
  }
  async function updateStorageInfo() {
    var el = $('#storage-info');
    if (!el) return;
    if (state.cloud) {
      var cp = [state.orders.length + ' order di server'];
      cp.push(GNG.cloud.cacheMode() === 'persistent' ? 'salinan offline aktif di komputer ini' : 'tanpa salinan offline di komputer ini');
      if (state.lastBackup) cp.push('backup terakhir ' + esc(U.fmtDateShort(state.lastBackup.slice(0, 10))));
      el.innerHTML = cp.join(' · ');
      return;
    }
    var persisted = await GNG.store.persisted();
    var parts = [state.orders.length + ' order tersimpan'];
    if (GNG.store.volatile) parts.push('<b class="bad">penyimpanan sementara (data hilang saat tab ditutup)</b>');
    else parts.push(persisted ? 'penyimpanan permanen aktif' : 'penyimpanan biasa (aktifkan dengan memasang aplikasi)');
    if (state.lastBackup) parts.push('backup terakhir ' + esc(U.fmtDateShort(state.lastBackup.slice(0, 10))));
    el.innerHTML = parts.join(' · ');
  }
  function downscaleImage(dataUrl, maxW) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        if (img.naturalWidth <= maxW && /^data:image\/(png|jpeg)/.test(dataUrl)) {
          resolve(dataUrl);
          return;
        }
        var w = Math.min(maxW, img.naturalWidth);
        var h = Math.round((img.naturalHeight * w) / img.naturalWidth);
        var cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        var g = cv.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, w, h);
        g.drawImage(img, 0, 0, w, h);
        resolve(cv.toDataURL('image/png'));
      };
      img.onerror = function () {
        reject(new Error('format gambar tidak didukung'));
      };
      img.src = dataUrl;
    });
  }
  function reencodeJpeg(dataUrl, maxW, quality) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () {
        var w = Math.min(maxW, img.naturalWidth);
        var h = Math.round((img.naturalHeight * w) / img.naturalWidth);
        var cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        var g = cv.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, w, h);
        g.drawImage(img, 0, 0, w, h);
        resolve(cv.toDataURL('image/jpeg', quality));
      };
      img.onerror = function () {
        reject(new Error('format gambar tidak didukung'));
      };
      img.src = dataUrl;
    });
  }
  /* Dokumen Firestore maksimal 1 MB: kecilkan kop surat bila perlu. */
  async function fitForCloud(url) {
    var LIMIT = 900000;
    if (url.length <= LIMIT) return url;
    var widths = [2600, 2000, 1600];
    for (var i = 0; i < widths.length; i++) {
      var j = await reencodeJpeg(url, widths[i], 0.88);
      if (j.length <= LIMIT) return j;
    }
    throw new Error('ukuran gambar terlalu besar untuk disimpan di server. Kecilkan dulu gambarnya.');
  }
  GNG.fitForCloud = fitForCloud;
  async function uploadLetterhead() {
    var files = await pickFile('image/png,image/jpeg,image/webp');
    if (!files.length) return;
    try {
      var url = await U.readFileAs(files[0], 'dataurl');
      url = await downscaleImage(url, 2600);
      if (state.cloud) url = await fitForCloud(url);
      state.settings.company.letterhead = url;
      await GNG.store.saveSettings(state.settings);
      updateKopPreview();
      toast('Kop surat diganti.', 'ok');
    } catch (e) {
      toast('Gambar tidak bisa dipakai: ' + (e.message || e), 'danger');
    }
  }
  async function downloadBackup() {
    await flushSave();
    var data = await GNG.store.exportBackup();
    var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    U.downloadBlob(blob, 'backup-' + GNG.company.key + '-' + U.todayISO() + '.json');
    state.lastBackup = new Date().toISOString();
    await GNG.store.setMeta('lastBackup', state.lastBackup);
    toast('Backup diunduh (' + data.orders.length + ' order).', 'ok');
    var bn = $('#backup-banner');
    if (bn) bn.remove();
    updateStorageInfo();
  }
  async function reloadState() {
    state.settings = await GNG.store.loadSettings();
    U.setNumberStyle(state.settings.defaults.numberStyle);
    GNG.legal = (await GNG.store.getMeta('legal')) || {};
    state.master = (await GNG.store.getMeta('master')) || null;
    await refreshKop();
    state.orders = (await GNG.store.listOrders()).map(function (o) {
      return U.normalizeOrder(o, state.settings);
    });
  }
  async function restoreBackup() {
    var files = await pickFile('.json,application/json');
    if (!files.length) return;
    var data;
    try {
      data = JSON.parse(await U.readFileAs(files[0], 'text'));
    } catch (e) {
      toast('File tidak bisa dibaca sebagai backup.', 'danger');
      return;
    }
    if (!data || data.app !== 'gng-order' || !Array.isArray(data.orders)) {
      toast('File ini bukan backup Gross Nusa Order.', 'danger');
      return;
    }
    if (data.company !== GNG.company.key) {
      var other = GNG.COMPANIES[data.company];
      toast('File ini milik ' + (other ? other.name : 'perusahaan lain') + ', bukan ' + GNG.company.name + '. Pilih perusahaan yang sesuai dulu.', 'danger', 8000);
      return;
    }
    var where = state.cloud ? 'di server (untuk semua admin)' : 'di browser ini';
    // file berisi pengaturan saja (mis. pengaturan-awal-naf.json): nilainya ditimpakan ke pengaturan sekarang
    if (!data.orders.length && data.settings && typeof data.settings === 'object' && data.importSettings) {
      var PARTS = { company: 'profil perusahaan', tax: 'identitas pajak', defaults: 'nilai bawaan order', numbering: 'penomoran', texts: 'teks dokumen', ui: 'tampilan' };
      var parts = Object.keys(data.settings)
        .filter(function (k) {
          return PARTS[k];
        })
        .map(function (k) {
          return PARTS[k];
        });
      var okSet = await confirmBox(
        'Impor paket data?',
        '<p>Paket data <b>' + esc(GNG.company.name) + '</b> berisi ' + esc(parts.concat(data.legal ? ['dokumen legalitas'] : [], data.master ? ['daftar pelanggan dan katalog barang'] : []).join(', ')) + '.</p>' +
          '<p>Nilai di file ini menggantikan pengaturan yang sama ' + where + '. Bagian lain dan data order tidak berubah.</p>',
        'Terapkan'
      );
      if (!okSet) return;
      try {
        state.settings = U.mergeDeep(U.clone(state.settings), U.clone(data.settings));
        await GNG.store.saveSettings(state.settings);
        if (data.legal) await GNG.store.setMeta('legal', Object.assign({}, GNG.legal, data.legal));
        if (data.master) await GNG.store.setMeta('master', data.master);
        await flushSave();
        await reloadState();
        toast('Paket data ' + GNG.company.pendek + ' diterapkan.', 'ok');
        state.route = { name: 'restored' };
        route();
      } catch (e) {
        toast(e.message || String(e), 'danger', 7000);
      }
      return;
    }
    var choice = await modal({
      title: 'Pulihkan backup',
      body:
        '<p>Backup berisi <b>' + data.orders.length + ' order</b>' + (data.exportedAt ? ' (dibuat ' + esc(U.fmtDateShort(String(data.exportedAt).slice(0, 10))) + ')' : '') + '.</p>' +
        '<ul class="opts"><li><b>Gabungkan</b>: order di backup ditambahkan, order yang sama diganti versi backup. Pengaturan tidak berubah.</li>' +
        '<li><b>Ganti semua</b>: semua data dan pengaturan ' + where + ' dihapus, lalu diganti isi backup.</li></ul>',
      actions: [
        { label: 'Batal', value: 'cancel' },
        { label: 'Ganti semua', value: 'replace', cls: 'danger' },
        { label: 'Gabungkan', value: 'merge', cls: 'primary' }
      ]
    });
    if (choice !== 'merge' && choice !== 'replace') return;
    try {
      await flushSave();
      var res = await GNG.store.importBackup(data, choice);
      await reloadState();
      toast(res.orders + ' order dipulihkan.', 'ok');
      state.route = { name: 'restored' };
      route();
    } catch (e) {
      toast(e.message || String(e), 'danger', 7000);
    }
  }
  async function clearAll() {
    if (state.cloud) {
      var v = await modal({
        title: 'Hapus semua data di server?',
        body:
          '<p>Semua <b>' + state.orders.length + ' order</b> dan pengaturan akan dihapus permanen dari server, untuk semua admin. ' +
          'Paket gratis Firebase tidak punya backup otomatis, jadi data tidak bisa dikembalikan tanpa file backup Anda sendiri.</p>' +
          '<p>Unduh backup terlebih dahulu. Ketik <b>HAPUS</b> untuk melanjutkan:</p>' +
          '<input class="inp" name="confirm-text" autocomplete="off" spellcheck="false" aria-label="Ketik HAPUS">',
        actions: [
          { label: 'Batal', value: 'cancel' },
          { label: 'Hapus semua', value: 'ok', cls: 'danger solid' }
        ]
      });
      var typed = ($('#modal [name="confirm-text"]') || {}).value || '';
      if (v !== 'ok') return;
      if (typed.trim().toUpperCase() !== 'HAPUS') {
        toast('Tidak jadi menghapus: ketik HAPUS untuk mengonfirmasi.', 'warn', 5000);
        return;
      }
    } else {
      var ok = await confirmBox(
        'Hapus semua data?',
        '<p>Semua <b>' + state.orders.length + ' order</b> dan pengaturan di browser ini akan dihapus permanen dan tidak bisa dikembalikan.</p><p>Sebaiknya unduh backup terlebih dahulu.</p>',
        'Hapus semua',
        true
      );
      if (!ok) return;
    }
    dirty.clear();
    await GNG.store.clearAll();
    state.lastBackup = null;
    await reloadState();
    toast('Semua data dihapus.', 'ok');
    state.route = { name: 'cleared' };
    if (location.hash !== '#/settings') location.hash = '#/settings';
    else route();
  }

  // ---------- PWA ----------
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  }
  function updateInstallUI() {
    $$('[data-install-btn]').forEach(function (b) {
      b.hidden = !state.installPrompt;
    });
    var hint = $('#install-hint');
    if (hint) {
      if (isStandalone()) hint.textContent = 'Aplikasi sudah berjalan sebagai aplikasi desktop.';
      else if (state.installPrompt) hint.textContent = 'Klik tombol di atas untuk memasang Gross Nusa Order seperti program biasa (muncul di Start Menu / desktop).';
      else if (!/^https?:$/.test(location.protocol)) hint.textContent = 'Pemasangan aplikasi hanya tersedia jika dibuka lewat alamat web (GitHub Pages), bukan dari file lokal.';
      else hint.textContent = 'Jika tombol tidak muncul: di Chrome/Edge buka menu ⋮ → "Cast, save, and share / Apps" → "Install Gross Nusa Order", atau klik ikon pasang di kolom alamat.';
    }
  }
  async function installApp() {
    if (!state.installPrompt) {
      updateInstallUI();
      toast('Gunakan menu browser: ⋮ → Install / Pasang aplikasi.', 'info', 6000);
      return;
    }
    state.installPrompt.prompt();
    try {
      await state.installPrompt.userChoice;
    } catch (e) {
      /* abaikan */
    }
    state.installPrompt = null;
    updateInstallUI();
  }
  function setupPWA() {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      var reg = function () {
        navigator.serviceWorker.register('sw.js').catch(function (e) {
          console.warn('[GNG] service worker gagal:', e);
        });
      };
      if (document.readyState === 'complete') reg();
      else window.addEventListener('load', reg);
    }
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      state.installPrompt = e;
      updateInstallUI();
    });
    window.addEventListener('appinstalled', function () {
      state.installPrompt = null;
      updateInstallUI();
      toast('Gross Nusa Order terpasang. Buka dari Start Menu atau ikon desktop.', 'ok', 6000);
    });
  }
  function syncInfo() {
    var n = GNG.cloud.pending();
    if (!navigator.onLine) return { cls: 'off', text: n ? 'Offline · ' + n + ' perubahan menunggu' : 'Offline · data dari salinan terakhir' };
    if (n) return { cls: 'busy', text: 'Menyinkronkan ' + n + ' perubahan…' };
    return { cls: 'ok', text: 'Tersinkron dengan server' };
  }
  function updateSideMeta() {
    var el = $('#side-meta');
    if (!el) return;
    if (state.cloud) {
      var s = syncInfo();
      el.innerHTML =
        '<span class="sync" title="' + esc(s.text) + '"><i class="sync-dot ' + s.cls + '"></i>' + esc(s.text) + '</span><br>' +
        state.orders.length + ' order · Versi ' + esc(C.APP_VERSION);
      return;
    }
    el.innerHTML =
      (GNG.store.volatile ? '<b class="bad">Penyimpanan sementara</b><br>' : '') +
      state.orders.length + ' order · tersimpan di browser ini<br>Versi ' + esc(C.APP_VERSION);
  }
  function renderSideUser() {
    var el = $('#side-user');
    if (!el) return;
    if (!state.cloud || !state.user) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.innerHTML =
      '<div class="su-email" title="' + esc(state.user.email) + '"><small>Masuk sebagai</small>' + esc(state.user.email) + '</div>' +
      '<button type="button" class="btn sm" data-act="logout" title="Keluar">' + icon('logout') + '<span>Keluar</span></button>';
  }

  // ======================================================
  //  LOGIN (mode server)
  // ======================================================
  function authShell(inner) {
    return (
      '<div class="auth-wrap"><div class="auth-card">' +
      '<div class="auth-brand"><img src="../assets/logo-tech.png" alt=""><div><b>Gross Nusa Order</b><span>' + esc(GNG.company ? GNG.company.name : 'Gross Nusa Group') + '</span></div></div>' +
      inner +
      '<p class="auth-alt"><a href="../index.html">Kembali ke website</a></p></div></div>'
    );
  }
  function lockScreen() {
    state.ready = false;
    document.body.classList.add('locked');
    var su = $('#side-user');
    if (su) su.hidden = true;
  }
  function setBootMsg(text) {
    $('#view').innerHTML = '<div class="boot">' + esc(text) + '</div>';
  }
  function renderLogin(daftar) {
    lockScreen();
    var rem = true;
    try {
      rem = localStorage.getItem('gng-remember') !== '0';
    } catch (e) {
      /* abaikan */
    }
    document.title = (daftar ? 'Daftar' : 'Masuk') + ' · Gross Nusa Order';
    $('#view').innerHTML = authShell(
      (daftar
        ? '<h1>Daftar akun</h1><p class="sub">Pemilik akan memeriksa pendaftaran Anda sebelum data bisa dibuka.</p>'
        : '<h1>Masuk</h1><p class="sub">Dokumen order hanya untuk admin Gross Nusa Group.</p>') +
        '<form id="login-form" class="auth-form" novalidate' + (daftar ? ' data-daftar' : '') + '>' +
        field('Email', '<input class="inp" type="email" name="email" autocomplete="username" spellcheck="false">') +
        (daftar
          ? field('Buat password', pwInput('password', 'new-password'), { help: 'Minimal 8 karakter. Jangan pakai password email Anda.' }) +
            field('Ulangi password', pwInput('again', 'new-password'))
          : field('Password', pwInput('password', 'current-password')) +
            '<div class="auth-row"><label class="check"><input type="checkbox" name="remember"' + (rem ? ' checked' : '') + '><span>Ingat saya di komputer ini</span></label>' +
            '<button type="button" class="linkish" data-act="pw-forgot">Lupa password?</button></div>') +
        '<p class="form-msg" id="login-msg" hidden></p>' +
        '<button type="submit" class="btn primary block">' + (daftar ? 'Daftar' : 'Masuk') + '</button>' +
        '</form>' +
        '<p class="auth-alt">' + (daftar ? 'Sudah punya akun? <button type="button" class="linkish" data-act="show-login">Masuk</button>' : 'Belum punya akun? <button type="button" class="linkish" data-act="show-register">Daftar</button>') + '</p>' +
        (daftar ? '' : '<p class="auth-note">' + icon('lock') + '<span>Jangan centang "Ingat saya" di komputer umum atau milik orang lain.</span></p>')
    );
    var em = $('#login-form [name="email"]');
    if (em) em.focus();
  }
  function loginMsg(text, tone) {
    var el = $('#login-msg');
    if (!el) return;
    el.className = 'form-msg ' + (tone || 'err');
    el.textContent = text;
    el.hidden = !text;
  }
  async function submitLogin(form) {
    var email = form.email.value.trim();
    var pw = form.password.value;
    if (!email || !pw) {
      loginMsg('Isi email dan password.');
      (email ? form.password : form.email).focus();
      return;
    }
    var daftar = 'daftar' in form.dataset;
    if (daftar) {
      var salah = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Isi email yang valid.' : pw.length < 8 ? 'Password minimal 8 karakter.' : pw !== form.again.value ? 'Ulangan password tidak sama.' : '';
      if (salah) {
        loginMsg(salah);
        return;
      }
    }
    var btn = form.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.textContent = daftar ? 'Mendaftarkan…' : 'Memeriksa…';
    loginMsg('');
    try {
      var user = daftar ? await GNG.cloud.register(email, pw) : await GNG.cloud.signIn(email, pw, form.remember.checked);
      await enterApp(user);
    } catch (e) {
      console.warn(e);
      btn.disabled = false;
      btn.textContent = daftar ? 'Daftar' : 'Masuk';
      loginMsg(GNG.cloud.errorText(e));
      form.password.select();
    }
  }
  async function forgotPassword() {
    var form = $('#login-form');
    if (!form) return;
    var email = form.email.value.trim();
    if (!email) {
      loginMsg('Isi email Anda dulu, lalu klik "Lupa password?" lagi.');
      form.email.focus();
      return;
    }
    try {
      await GNG.cloud.resetPassword(email);
      loginMsg('Jika email itu terdaftar, link untuk membuat password baru sudah dikirim ke ' + email + '. Periksa juga folder Spam.', 'ok');
    } catch (e) {
      loginMsg(GNG.cloud.errorText(e));
    }
  }
  var NO_ACCESS = {
    verifikasi: ['Verifikasi email pemilik', 'Alamat ini terdaftar sebagai pemilik, jadi perlu dipastikan sekali. Kami mengirim link ke <b>{E}</b>. Klik link di email itu, lalu kembali ke sini dan klik <b>Saya sudah verifikasi</b>. Bila tidak ada, periksa folder Spam.'],
    menunggu: ['Menunggu persetujuan', 'Akun <b>{E}</b> sudah terdaftar. Anda tidak perlu konfirmasi apa pun. Data bisa dibuka setelah pemilik menyetujui akun ini.'],
    ditolak: ['Pendaftaran ditolak', 'Akun <b>{E}</b> tidak disetujui. Hubungi pemilik bila ini keliru.'],
    dicabut: ['Akses dicabut', 'Akun <b>{E}</b> tidak lagi terdaftar sebagai admin. Hubungi pemilik bila ini keliru.']
  };
  function renderNoAccess(user, why) {
    lockScreen();
    var m = NO_ACCESS[why] || NO_ACCESS.menunggu;
    document.title = 'Gross Nusa Order';
    $('#view').innerHTML = authShell(
      '<h1>' + m[0] + '</h1><p class="auth-p">' + m[1].replace('{E}', esc((user || {}).email || '')) + '</p>' +
        '<div class="row-btns mt"><button type="button" class="btn primary" data-act="reload">' + icon('refresh') + (why === 'verifikasi' ? 'Saya sudah verifikasi' : 'Periksa lagi') + '</button>' +
        (why === 'verifikasi' ? '<button type="button" class="btn" data-act="resend-verify">Kirim ulang email</button>' : '') +
        '<button type="button" class="btn" data-act="logout">' + icon('logout') + 'Keluar</button></div>'
    );
  }
  function renderFatal(title, msg, canLogout) {
    lockScreen();
    $('#view').innerHTML = authShell(
      '<h1>' + esc(title) + '</h1><p class="sub">' + esc(msg) + '</p>' +
        '<div class="row-btns mt"><button type="button" class="btn primary" data-act="reload">' + icon('refresh') + 'Coba lagi</button>' +
        (canLogout ? '<button type="button" class="btn" data-act="logout">' + icon('logout') + 'Keluar</button>' : '') +
        '</div>'
    );
  }

  // ---------- perubahan dari komputer lain ----------
  function typingInView() {
    var a = document.activeElement;
    var v = $('#view');
    return !!(a && v && v.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  }
  function rerenderView() {
    var y = window.scrollY;
    var r = state.route.name;
    if (r === 'editor') renderEditor(state.editor.id, state.editor.doc);
    else if (r === 'settings') renderSettings();
    else if (r === 'keuangan') GNG.keuangan.render();
    else if (r === 'home') renderHome();
    window.scrollTo(0, y);
  }
  var remoteToast = null;
  function remoteNotice(text) {
    if (remoteToast && remoteToast.isConnected) remoteToast.remove();
    remoteToast = toast(text, 'info', 0, { act: 'show-remote', label: 'Tampilkan' });
  }
  function onRemoteOrders(changes) {
    var cur = currentOrder();
    var curId = cur && cur.id;
    var touchedCur = false;
    var removedCur = false;
    var n = 0;
    changes.forEach(function (ch) {
      // perubahan sendiri, atau order yang sedang diedit & belum tersimpan: versi lokal yang dipakai
      if (ch.local || dirty.has(ch.id)) return;
      var idx = -1;
      for (var i = 0; i < state.orders.length; i++) {
        if (state.orders[i].id === ch.id) {
          idx = i;
          break;
        }
      }
      if (ch.type === 'removed') {
        if (idx < 0) return;
        state.orders.splice(idx, 1);
        n++;
        if (ch.id === curId) removedCur = true;
        return;
      }
      var o = U.normalizeOrder(ch.data, state.settings);
      if (idx >= 0) state.orders[idx] = o;
      else state.orders.push(o);
      n++;
      if (ch.id === curId) touchedCur = true;
    });
    if (!n || !state.ready) return;
    if (removedCur) {
      toast('Order yang sedang dibuka dihapus oleh admin lain.', 'warn', 7000);
      state.route = { name: 'deleted' };
      location.hash = '#/';
      return;
    }
    var r = state.route.name;
    if (r === 'home') refreshHome();
    else if (r === 'settings') {
      updateNextNumbers();
      updateStorageInfo();
    } else if (r === 'editor' && touchedCur) {
      if (typingInView()) remoteNotice('Order ini baru diubah di komputer lain.');
      else rerenderView();
    }
    updateSideMeta();
  }
  function onRemoteApp(ids) {
    if (!state.ready) return;
    var r = state.route.name;
    if (ids.indexOf('meta') >= 0) {
      state.lastBackup = GNG.cloud.meta('lastBackup') || state.lastBackup;
      if (r === 'settings') updateStorageInfo();
    }
    if (ids.some(function (id) { return /^legal|^master$/.test(id); })) {
      GNG.legal = GNG.cloud.readMeta('legal') || {};
      state.master = GNG.cloud.readMeta('master') || null;
      if (r === 'settings') renderLegalSlots();
      else if (r === 'editor') renderPreviewSoon();
    }
    var setChanged = ids.indexOf('settings') >= 0 || ids.indexOf('letterhead') >= 0;
    if (setChanged && !settingsDirty) {
      state.settings = GNG.cloud.buildSettings();
      U.setNumberStyle(state.settings.defaults.numberStyle);
      if (r === 'settings') {
        if (typingInView()) remoteNotice('Pengaturan baru diubah di komputer lain.');
        else rerenderView();
        return;
      }
      if (r === 'editor') {
        refreshComputed();
        renderPreviewSoon();
        return;
      }
    }
    if (r === 'home') refreshHome();
  }
  function onCloudError(e) {
    if (e && e.code === 'permission-denied') {
      renderNoAccess(GNG.cloud.userInfo(), 'dicabut');
      return;
    }
    toast('Gagal sinkron dengan server: ' + GNG.cloud.errorText(e), 'danger', 9000);
  }

  // ======================================================
  //  EVENT
  // ======================================================
  function autoGrow(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight + 2, 420) + 'px';
  }
  function readInput(el) {
    var kind = el.dataset.kind;
    if (el.type === 'checkbox') return el.checked;
    var v = el.value;
    if (kind === 'money') return v.trim() === '' ? '' : U.parseMoney(v);
    if (kind === 'num') return v.trim() === '' ? '' : U.parseNum(v);
    if (kind === 'int') return v.trim() === '' ? '' : parseInt(v, 10) || 0;
    return v;
  }
  function closeMenus(except) {
    $$('.menu').forEach(function (m) {
      if (m !== except) m.hidden = true;
    });
  }
  var ACTIONS = {
    filter: function (el) {
      state.filter.status = el.dataset.k;
      $$('.chip-btn').forEach(function (b) {
        b.classList.toggle('on', b === el);
      });
      renderOrderRows();
    },
    'dup-order': function (el) {
      duplicate(el.dataset.id);
    },
    'del-order': function (el) {
      removeOrder(el.dataset.id);
    },
    'dup-current': function () {
      duplicate(state.editor.id);
    },
    'del-current': function () {
      removeOrder(state.editor.id);
    },
    'toggle-cancel': function () {
      var o = currentOrder();
      if (!o) return;
      o.cancelled = !o.cancelled;
      markDirty(o);
      refreshComputed();
      toast(o.cancelled ? 'Order ditandai batal.' : 'Order diaktifkan lagi.', 'info');
    },
    'item-add': addItem,
    'item-del': function (el) {
      delItem(el.dataset.id);
    },
    'item-up': function (el) {
      moveItem(el.dataset.id, -1);
    },
    'item-down': function (el) {
      moveItem(el.dataset.id, 1);
    },
    'undo-item': undoItem,
    'price-from-cost': function (el) {
      priceFromCost(el.dataset.id);
    },
    'auto-no': function (el) {
      autoNumber(el.dataset.doc);
    },
    'show-doc': function (el) {
      showDoc(el.dataset.doc);
    },
    print: function () {
      printDocs([state.editor.doc]);
    },
    'print-numbered': function () {
      var o = currentOrder();
      if (!o) return;
      var list = DOC_KEYS.filter(function (k) {
        return o[k] && o[k].no;
      });
      printDocs(list.length ? list : DOC_KEYS.slice());
    },
    'print-all': function () {
      printDocs(DOC_KEYS.slice());
    },
    'print-extra': function () {
      printPack([]);
    },
    'print-pack': function () {
      printPack(DOC_KEYS);
    },
    'legal-up': function (el) {
      uploadLegal(el.dataset.k);
    },
    'legal-del': function (el) {
      removeLegal(el.dataset.k);
    },
    'logo-upload': uploadLogo,
    'logo-reset': function () {
      state.settings.company.logo = '';
      GNG.store.saveSettings(state.settings);
      refreshKop();
    },
    'print-menu': function () {
      var m = $('#print-menu');
      if (m) {
        m.hidden = !m.hidden;
        closeMenus(m);
      }
    },
    'export-xlsx': exportXlsx,
    'export-xml': exportXml,
    'export-rekap': exportRekap,
    backup: downloadBackup,
    restore: restoreBackup,
    'clear-all': clearAll,
    'kop-upload': uploadLetterhead,
    'kop-reset': function () {
      state.settings.company.letterhead = '';
      GNG.store.saveSettings(state.settings);
      updateKopPreview();
      toast('Kop surat dikembalikan ke bawaan.', 'ok');
    },
    install: installApp,
    reload: function () {
      location.reload();
    },
    logout: logout,
    'change-pw': changePasswordDialog,
    approve: function (el) {
      decide(el, GNG.cloud.approve, 'sekarang admin.');
    },
    reject: function (el) {
      decide(el, GNG.cloud.reject, 'ditolak.');
    },
    'show-register': function () {
      renderLogin(true);
    },
    'show-login': function () {
      renderLogin();
    },
    'resend-verify': async function (el) {
      el.disabled = true;
      try {
        await GNG.cloud.resendVerification();
        toast('Email verifikasi dikirim ulang. Periksa juga folder Spam.', 'ok', 6000);
      } catch (e) {
        toast(errText(e), 'danger', 7000);
      }
      el.disabled = false;
    },
    'remove-admin': removeAdmin,
    'set-role': async function (el) {
      var d = el.dataset;
      var naik = d.role === 'manajer';
      var ok = await confirmBox(
        naik ? 'Jadikan Manajer?' : 'Jadikan admin biasa?',
        '<p><b>' + esc(d.email) + '</b> ' + (naik ? 'akan bisa menyetujui dan menolak pengeluaran di ketiga perusahaan, kecuali pengajuannya sendiri.' : 'tidak akan bisa menyetujui pengeluaran lagi.') + '</p>',
        'Ya, ubah'
      );
      if (ok) decide(el, function (uid, email) { return GNG.cloud.setRole(uid, email, d.role); }, naik ? 'sekarang Manajer.' : 'sekarang admin biasa.');
    },
    'pw-forgot': forgotPassword,
    'pw-toggle': function (el) {
      var inp = el.parentNode && el.parentNode.querySelector('input');
      if (!inp) return;
      var show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      el.setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
      el.classList.toggle('on', show);
      inp.focus();
    },
    'show-remote': function () {
      rerenderView();
    }
  };
  function onClick(ev) {
    var a = ev.target.closest('[data-act]');
    if (a && !a.disabled) {
      var fn = ACTIONS[a.dataset.act];
      if (fn) {
        ev.preventDefault();
        if (a.dataset.act !== 'print-menu') closeMenus();
        fn(a, ev);
      }
      return;
    }
    if (!ev.target.closest('.split')) closeMenus();
    var row = ev.target.closest('tr[data-open]');
    if (row) location.hash = '#/order/' + row.dataset.open;
  }
  function onInput(ev) {
    var el = ev.target;
    if (el.tagName === 'TEXTAREA' && el.classList.contains('auto')) autoGrow(el);
    var o;
    if (el.dataset.bind) {
      o = currentOrder();
      if (!o) return;
      U.setPath(o, el.dataset.bind, readInput(el));
      markDirty(o);
      refreshComputed();
      renderPreviewSoon();
      return;
    }
    if (el.dataset.item) {
      o = currentOrder();
      if (!o) return;
      var it = o.items.find(function (x) {
        return x.id === el.dataset.item;
      });
      if (!it) return;
      var f = el.dataset.f;
      if (el.type === 'checkbox') it[f] = el.checked;
      else if (f === 'price' || f === 'cost') it[f] = U.parseMoney(el.value);
      else if (f === 'qty') it[f] = el.value.trim() === '' ? 0 : U.parseNum(el.value);
      else it[f] = el.value;
      markDirty(o);
      if (['name', 'desc', 'qty', 'unit', 'price'].indexOf(f) >= 0 && el.closest('#items-body')) {
        refreshItemTables(o);
      } else if (f === 'fpOpt') {
        // pilihan satuan ikut berganti; fokus dikembalikan karena tabel digambar ulang
        it.fpUnit = '';
        refreshItemTables(o);
        var sel = $('#fp-body [data-item="' + it.id + '"][data-f="fpOpt"]');
        if (sel) sel.focus();
      }
      refreshComputed();
      renderPreviewSoon();
      return;
    }
    if (el.dataset.set) {
      var path = el.dataset.set;
      var val = readInput(el);
      U.setPath(state.settings, path, val);
      saveSettingsSoon();
      if (path === 'defaults.numberStyle') U.setNumberStyle(val);
      if (path.indexOf('company.') === 0) refreshKopSoon();
      updateNextNumbers();
      return;
    }
    if (el.dataset.legalNo) {
      var lk = el.dataset.legalNo;
      GNG.legal[lk] = { no: el.value, pages: (GNG.legal[lk] || {}).pages || [] };
      saveLegal();
      return;
    }
    if (el.dataset.filter) {
      state.filter[el.dataset.filter] = el.value;
      renderOrderRows();
    }
  }
  function onChange(ev) {
    var el = ev.target;
    if (el.dataset.change === 'toggle-cost') {
      state.settings.ui.showCost = el.checked;
      saveSettingsSoon();
      var c = $('[data-card="items"]');
      if (c) c.classList.toggle('show-cost', el.checked);
      return;
    }
    if (el.dataset.bind === 'customer.name') fillCustomer(el.value);
    if (el.dataset.item && el.dataset.f === 'name') fillItem(el.dataset.item, el.value);
  }
  function onFocusIn(ev) {
    var el = ev.target;
    if (!el || !el.classList) return;
    if (el.classList.contains('money') && el.value.trim() !== '') el.value = String(U.parseMoney(el.value));
    var cardEl = el.closest && el.closest('.doc-card');
    if (cardEl && state.route.name === 'editor' && cardEl.dataset.doc !== state.editor.doc) showDoc(cardEl.dataset.doc);
  }
  function onFocusOut(ev) {
    var el = ev.target;
    if (el && el.classList && el.classList.contains('money') && el.value.trim() !== '') el.value = U.fmtNum(U.parseMoney(el.value));
  }
  function onSubmit(ev) {
    if (ev.target && ev.target.id === 'login-form') {
      ev.preventDefault();
      submitLogin(ev.target);
    }
  }
  function onKey(ev) {
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 's' || ev.key === 'S')) {
      ev.preventDefault();
      flushSave().then(function () {
        toast('Tersimpan.', 'ok', 1500);
      });
    }
    if (ev.key === 'Escape') closeMenus();
    if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('tr[data-open]')) location.hash = '#/order/' + ev.target.dataset.open;
  }

  // ======================================================
  //  MULAI
  // ======================================================
  async function loadState() {
    await reloadState();
    state.lastBackup = (await GNG.store.getMeta('lastBackup')) || null;
    // order kosong yang tertinggal (mis. tab ditutup saat order baru) dibersihkan
    var cur = parseHash();
    var now = Date.now();
    var stale = state.orders.filter(function (o) {
      if (!isPristine(o) || (cur.name === 'editor' && cur.id === o.id)) return false;
      if (!state.cloud) return true;
      // mode server: jangan ganggu order baru milik admin lain yang mungkin sedang dibuka
      var t = Date.parse(o.updatedAt || o.createdAt || '');
      return !t || now - t > 12 * 3600 * 1000;
    });
    if (stale.length) {
      state.orders = state.orders.filter(function (o) {
        return stale.indexOf(o) < 0;
      });
      stale.forEach(function (o) {
        GNG.store.deleteOrder(o.id).catch(function () {});
      });
    }
  }
  /* Data dari versi lama (sebelum ada login) masih ada di browser ini: tawarkan pindah ke server. */
  async function offerMigration(local) {
    if (!GNG.cloud.isEmpty()) return;
    await local.init();
    var data = await local.exportBackup();
    if (!data.settings && !data.orders.length) return;
    var ok = await confirmBox(
      'Pindahkan data dari browser ini?',
      '<p>Browser ini menyimpan <b>' + data.orders.length + ' order</b> dan pengaturan ' + esc(GNG.company.name) + ' dari sebelum ada login. Server masih kosong.</p><p>Data disalin ke server. Salinan di browser ini tidak dihapus.</p>',
      'Pindahkan'
    );
    if (!ok) return;
    await GNG.store.importBackup(data, 'replace');
    await reloadState();
    toast('Data dipindahkan ke server.', 'ok', 6000);
  }
  async function bootCloud() {
    state.cloud = true;
    lockScreen();
    setBootMsg('Memeriksa login…');
    var user;
    try {
      user = await GNG.cloud.currentUser();
    } catch (e) {
      console.error(e);
      renderFatal('Modul login tidak bisa dimuat', 'Periksa koneksi internet, lalu klik Coba lagi. (' + ((e && e.message) || e) + ')');
      return;
    }
    if (!user) renderLogin();
    else await enterApp(user);
  }
  var cloudHooked = false;
  async function enterApp(user) {
    setBootMsg('Memuat data…');
    var access;
    try {
      access = await GNG.cloud.openForUser(user);
    } catch (e) {
      console.error(e);
      renderFatal('Gagal memeriksa akses', GNG.cloud.errorText(e), true);
      return;
    }
    if (!access.ok) {
      renderNoAccess(user, access.why);
      return;
    }
    state.user = { uid: user.uid, email: user.email || '', role: access.role };
    if (!GNG.company) {
      renderPicker();
      return;
    }
    var local = GNG.store;
    GNG.store = GNG.cloud.store;
    try {
      await GNG.cloud.start({ orders: onRemoteOrders, app: onRemoteApp, error: onCloudError });
      await loadState();
    } catch (e) {
      console.error(e);
      if (e && e.code === 'permission-denied') renderNoAccess(user, 'dicabut');
      else renderFatal('Gagal memuat data', GNG.cloud.errorText(e), true);
      return;
    }
    if (!cloudHooked) {
      cloudHooked = true;
      GNG.cloud.onSync(updateSideMeta);
      window.addEventListener('online', updateSideMeta);
      window.addEventListener('offline', updateSideMeta);
      // keluar / ganti akun di tab lain → muat ulang halaman ini juga
      GNG.cloud.onAuthChange(function (u) {
        if (state.user && (!u || u.uid !== state.user.uid)) location.reload();
      });
    }
    state.ready = true;
    state.route = { name: 'login' };
    document.body.classList.remove('locked');
    document.title = 'Gross Nusa Order — ' + GNG.company.name;
    renderSideUser();
    GNG.keuangan.start();
    try {
      await offerMigration(local);
      await loadRequests();
    } catch (e) {
      toast(errText(e), 'danger', 7000);
    }
    await route();
    if (access.offline) toast('Sedang offline: menampilkan data terakhir di komputer ini. Perubahan dikirim otomatis saat online.', 'warn', 8000);
  }
  /* Tanpa ?c= : pilih menu dulu (E-Order atau Payroll & Kas), lalu perusahaannya. */
  function renderPicker() {
    document.body.classList.remove('locked');
    document.body.classList.add('picking');
    document.title = 'Gross Nusa Order';
    var d = document.createElement('main');
    d.className = 'pick';
    document.body.appendChild(d);
    function kartu(href, warna, lg, judul, ket) {
      return '<a class="pick-c" style="--c:' + warna + '" href="' + esc(href) + '"><span class="lg">' + lg + '</span><b>' + esc(judul) + '</b><span>' + esc(ket) + '</span><span class="go">Pilih</span></a>';
    }
    function isi() {
      var menu = !location.hash.replace(/^#\/?/, '');
      var r = parseHash().name;
      var kas = r === 'keuangan';
      var tuju = r === 'home' ? '#/' : location.hash;
      d.innerHTML =
        '<div class="in"><div class="pick-top"><a class="home" href="' + (menu ? '../index.html">Kembali ke website' : '#/">Kembali ke pilihan menu') + '</a><span>' + esc(state.user.email) + ' <button type="button" class="linkish" data-act="logout">Keluar</button></span></div>' +
        '<h1 tabindex="-1">' + (menu ? 'Mau buka menu apa?' : (kas ? 'Payroll &amp; Kas' : 'E-Order') + ' perusahaan mana?') + '</h1>' +
        '<p>' + (menu ? 'Setelah ini Anda memilih perusahaannya.' : kas ? 'Kas dan laporan tiap perusahaan disimpan terpisah.' : 'Kop surat, rekening, nomor dokumen, dan legalitas mengikuti perusahaan yang dipilih. Data tiap perusahaan disimpan terpisah.') + '</p>' +
        '<div class="pick-g">' +
        (menu
          ? kartu('#/order', '#262262', icon('sheet'), 'E-Order', 'Quotation, invoice, delivery order, BAST, kuitansi, dan draf e-faktur') +
            kartu('#/keuangan', '#1c5b3a', icon('wallet'), 'Payroll & Kas', 'Kas masuk, pengajuan kas keluar, dan laporan keuangan')
          : Object.keys(GNG.COMPANIES).map(function (k) {
              var c = GNG.COMPANIES[k];
              return kartu('?c=' + k + tuju, c.brand, c.huruf + '<img src="' + c.logo + '" alt="" onerror="this.remove()">', c.name, c.bidang);
            }).join('')) + '</div></div>';
    }
    isi();
    window.addEventListener('hashchange', function () {
      isi();
      window.scrollTo(0, 0);
      $('h1', d).focus();
    });
  }
  async function boot() {
    if (GNG.company) {
      $('.brand b').textContent = GNG.company.pendek;
      $('.brand span').textContent = GNG.company.bidang;
    }
    document.addEventListener('submit', onSubmit);
    document.addEventListener('click', onClick);
    document.addEventListener('input', onInput);
    document.addEventListener('change', onChange);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', route);
    window.addEventListener('beforeprint', function () {
      if (state.printing) return;
      var o = currentOrder();
      if (!o) return;
      var root = $('#print-root');
      var set = $('#pv-page .doc-set'); // Ctrl+P: pakai halaman yang sudah jadi di pratinjau
      if (!set) return;
      root.replaceChildren(set.cloneNode(true));
      state.prevTitle = document.title;
      document.title = GNG.docs.fileBase(state.editor.doc, o);
      document.body.classList.add('printing');
      state.printing = true;
    });
    window.addEventListener('afterprint', endPrint);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushSave();
    });
    window.addEventListener('pagehide', function () {
      flushSave();
    });
    setupPWA();
    if (GNG.cloud.enabled()) await bootCloud();
    else renderFatal('Login belum diaktifkan', 'Proyek Firebase belum dihubungkan, jadi halaman order dikunci. Langkahnya ada di PANDUAN.md.');
  }

  GNG.app = { state: state, route: route, actions: ACTIONS, icon: icon, toast: toast, modal: modal, confirmBox: confirmBox, formModal: formModal, field: field, pickFile: pickFile, isOwner: isOwner, errText: errText };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
