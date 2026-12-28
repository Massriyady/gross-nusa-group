/* Gross Nusa Order — tampilan Payroll & Kas: input kas, persetujuan, dasbor. Hitungan ada di kas.js. */
(function () {
  'use strict';
  var GNG = (window.GNG = window.GNG || {});
  var U = GNG.util;
  var K = GNG.kas;
  var esc = U.esc;
  var MAKS_BUKTI = 10;

  var data = new Map();
  var siap = false; // data awal sudah diterima
  var galat = '';
  var terbuka = null; // id transaksi yang sedang dilihat di dialog
  var tampil = { per: 'm', tab: 'semua', bulan: '', q: '', batas: 100 };
  var cacheBukti = {};

  function A() {
    return GNG.app;
  }
  function S() {
    return GNG.app.state;
  }
  function $(s, r) {
    return (r || document).querySelector(s);
  }
  function rp(n) {
    return esc((n < 0 ? '-' : '') + U.fmtRp(Math.abs(n)));
  }
  function ikon(n) {
    return A().icon(n);
  }
  function semua() {
    return Array.from(data.values());
  }
  function saya(d) {
    return !!(d.pengaju && S().user && d.pengaju.uid === S().user.uid);
  }
  function manajer() {
    return !!S().user && (S().user.role === 'pemilik' || S().user.role === 'manajer');
  }
  function bolehPutus(d) {
    return manajer() && d.arah === 'out' && (A().isOwner() || !saya(d));
  }
  function bolehUbah(d) {
    return ['diajukan', 'ditolak', 'diterima'].indexOf(d.status) >= 0 && (d.arah === 'in' || saya(d) || A().isOwner());
  }
  function kasAwal() {
    return GNG.cloud.meta('kasAwal') || {};
  }
  function halamanAktif() {
    return S().route.name === 'keuangan' && !!$('#kas-page');
  }

  // ======================================================
  //  DATA
  // ======================================================
  function start() {
    GNG.cloud.kas.start(onChange, function (e) {
      siap = true;
      galat =
        e && e.code === 'permission-denied'
          ? 'Menu ini belum aktif di server. Pemilik perlu memasang Aturan Firestore terbaru (lihat PANDUAN.md bagian Payroll & Kas).'
          : GNG.cloud.errorText(e);
      if (halamanAktif()) render();
    });
  }
  function onChange(list) {
    var pertama = !siap;
    galat = '';
    list.forEach(function (c) {
      var lama = data.get(c.id);
      if (!c.data) data.delete(c.id);
      else data.set(c.id, c.data);
      if (!pertama && c.data) kabari(lama, c.data);
    });
    siap = true;
    lencana();
    if (halamanAktif()) segarkan();
    if (terbuka && list.some(function (c) { return c.id === terbuka; })) {
      if (data.has(terbuka)) lihat(terbuka);
      else tutup();
    }
  }
  /* Pemberitahuan langsung selama aplikasi terbuka. Perubahan sendiri tidak diberitahukan. */
  function kabari(lama, d) {
    var r = d.riwayat && d.riwayat[d.riwayat.length - 1];
    if (!S().user || !r || r.oleh === S().user.email || (lama && lama.riwayat.length === d.riwayat.length)) return;
    var isi = d.pihak + ', ' + U.fmtRp(d.kas);
    var t = { act: 'kas-lihat-toast', label: 'Lihat' };
    var el = null;
    if (d.status === 'diajukan' && bolehPutus(d)) el = A().toast('Pengajuan ' + (d.sifat === 'urgen' ? 'URGEN' : 'baru') + ': ' + isi, 'warn', 12000, t);
    else if (saya(d) && r.aksi === 'Disetujui') el = A().toast('Disetujui: ' + isi, 'ok', 10000, t);
    else if (saya(d) && r.aksi === 'Ditolak') el = A().toast('Ditolak: ' + isi, 'danger', 12000, t);
    if (el) el.querySelector('[data-act]').dataset.id = d.id;
  }
  function lencana() {
    var n = semua().filter(function (d) {
      return manajer() ? d.status === 'diajukan' && bolehPutus(d) : d.status === 'disetujui';
    }).length;
    var el = $('#kas-n');
    if (!el) return;
    el.hidden = !n;
    el.textContent = n;
    el.title = manajer() ? n + ' pengajuan menunggu persetujuan' : n + ' pengeluaran sudah disetujui dan perlu dibayar';
  }

  // ======================================================
  //  DIALOG
  // ======================================================
  function tutup() {
    terbuka = null;
    var dlg = $('#modal');
    return new Promise(function (ok) {
      if (!dlg.open) return ok();
      dlg.addEventListener('close', function () { setTimeout(ok, 0); }, { once: true });
      dlg.close();
    });
  }
  /* Jalankan perubahan di server, tampilkan hasilnya. */
  async function jalan(fn, pesan) {
    try {
      await fn();
      A().toast(pesan, 'ok', 5000);
      return true;
    } catch (e) {
      A().toast(pesanGalat(e), 'danger', 9000);
      return false;
    }
  }
  function pesanGalat(e) {
    if (e && e.code === 'permission-denied') return 'Ditolak server: Anda tidak berhak melakukan ini, atau status transaksinya sudah berubah.';
    if (e && e.code === 'timeout') return 'Server lambat merespons. Cek dulu daftar transaksi sebelum mengulang, supaya tidak tercatat dua kali.';
    return A().errText(e);
  }

  // ---------- bukti ----------
  function gambar(src) {
    return new Promise(function (ok, no) {
      var im = new Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { no(new Error('Gambar tidak bisa dibaca.')); };
      im.src = src;
    });
  }
  /* Kecilkan foto supaya hemat ruang server, tetapi tulisan di kuitansi tetap terbaca. */
  async function kecilkan(url) {
    var im = await gambar(url);
    var hasil = url;
    var ukuran = [1500, 1250, 1000, 800];
    for (var i = 0; i < ukuran.length; i++) {
      var s = Math.min(1, ukuran[i] / Math.max(im.naturalWidth, im.naturalHeight));
      var cv = document.createElement('canvas');
      cv.width = Math.round(im.naturalWidth * s);
      cv.height = Math.round(im.naturalHeight * s);
      cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
      hasil = cv.toDataURL('image/jpeg', 0.72);
      if (hasil.length < 420000) break;
    }
    if (hasil.length > 900000) throw new Error('Gambar terlalu besar. Foto ulang dengan ukuran lebih kecil.');
    return hasil;
  }
  function kotakBukti(judul) {
    return (
      '<div class="field kas-bukti"><span class="lbl">' + judul + '</span><div class="kb-list"></div>' +
      '<button type="button" class="btn sm" data-tambah>' + ikon('upload') + 'Foto / unggah bukti</button>' +
      '<small class="help">JPG, PNG, atau PDF. Paling banyak ' + MAKS_BUKTI + ' halaman.</small></div>'
    );
  }
  /* Pasang pengunggah di formulir. Hasil: { lama: [id], baru: [{id, url}] } */
  function pasangBukti(form, lama) {
    var st = {
      lama: (lama || []).slice(),
      baru: [],
      sibuk: false,
      cek: function () {
        if (st.sibuk) throw new Error('Bukti masih diproses. Tunggu sebentar, lalu simpan lagi.');
      }
    };
    var el = form.querySelector('.kas-bukti');
    var daftar = el.querySelector('.kb-list');
    function gambarUlang() {
      daftar.innerHTML =
        st.lama.map(function (id) { return '<span class="kb"><img data-b="' + esc(id) + '" alt="Bukti"><button type="button" data-lepas="' + esc(id) + '" aria-label="Lepas bukti">' + ikon('x') + '</button></span>'; }).join('') +
        st.baru.map(function (b) { return '<span class="kb"><img src="' + b.url + '" alt="Bukti baru"><button type="button" data-lepas="' + b.id + '" aria-label="Lepas bukti">' + ikon('x') + '</button></span>'; }).join('');
      muatBukti(daftar);
    }
    el.addEventListener('click', async function (ev) {
      var x = ev.target.closest('[data-lepas]');
      if (x) {
        st.lama = st.lama.filter(function (id) { return id !== x.dataset.lepas; });
        st.baru = st.baru.filter(function (b) { return b.id !== x.dataset.lepas; });
        gambarUlang();
        return;
      }
      var t = ev.target.closest('[data-tambah]');
      if (!t) return;
      var files = await A().pickFile('image/*,application/pdf', true);
      if (!files.length) return;
      var msg = form.querySelector('.form-msg');
      t.disabled = st.sibuk = true;
      msg.hidden = true;
      try {
        var hal = await GNG.lampiran.filesToPages(files);
        if (st.lama.length + st.baru.length + hal.length > MAKS_BUKTI) throw new Error('Bukti paling banyak ' + MAKS_BUKTI + ' halaman.');
        for (var i = 0; i < hal.length; i++) st.baru.push({ id: U.uid(), url: await kecilkan(hal[i]) });
        form.dataset.isi = '1';
        var cek = form.elements.tanpaBukti;
        if (cek) cek.checked = false;
      } catch (e) {
        msg.textContent = 'Bukti tidak bisa dipakai: ' + (e.message || e);
        msg.hidden = false;
      }
      t.disabled = st.sibuk = false;
      gambarUlang();
    });
    gambarUlang();
    return st;
  }
  async function muatBukti(root) {
    var el = Array.prototype.slice.call(root.querySelectorAll('img[data-b]'));
    for (var i = 0; i < el.length; i++) {
      var id = el[i].dataset.b;
      try {
        if (!cacheBukti[id]) cacheBukti[id] = (await GNG.cloud.kas.bukti([id]))[0];
        if (cacheBukti[id]) el[i].src = cacheBukti[id];
        else el[i].alt = 'Bukti tidak ditemukan';
      } catch (e) {
        el[i].alt = 'Gagal memuat bukti';
      }
    }
  }

  // ---------- formulir kas masuk / keluar ----------
  function pil(nama, nilai, daftar) {
    return daftar
      .map(function (x) {
        return '<label class="pil"><input type="radio" name="' + nama + '" value="' + x[0] + '"' + (x[0] === nilai ? ' checked' : '') + '><span><b>' + x[1] + '</b><small>' + x[2] + '</small></span></label>';
      })
      .join('');
  }
  function opsi(list, nilai) {
    return list
      .map(function (x) {
        return '<option value="' + esc(x[0]) + '"' + (String(x[0]) === String(nilai) ? ' selected' : '') + '>' + esc(x[1]) + '</option>';
      })
      .join('');
  }
  function uang(nama, v, extra) {
    return '<input class="inp money' + (extra || '') + '" name="' + nama + '" inputmode="numeric" autocomplete="off" value="' + (v ? esc(U.fmtNum(v)) : '') + '" placeholder="0">';
  }
  function daftarOrder(arah) {
    var dicatat = {};
    semua().forEach(function (d) {
      if (d.arah === 'in' && d.orderId && d.status !== 'batal') dicatat[d.orderId] = true;
    });
    return S()
      .orders.filter(function (o) { return !o.cancelled && o.customer.name && (arah === 'out' || (o.invoice && o.invoice.no)); })
      .sort(function (a, b) { return String(U.mainDate(b)).localeCompare(String(U.mainDate(a))); })
      .map(function (o) {
        return [o.id, o.customer.name + ' · ' + (U.mainNo(o) || 'tanpa nomor') + (arah === 'in' && dicatat[o.id] ? ' (sudah pernah dicatat)' : '')];
      });
  }
  async function formulir(arah, d) {
    await tutup();
    var keluar = arah === 'out';
    var baru = !d;
    var ppnBawaan = Number(S().settings.defaults.ppnPct) || 11;
    d = d || {
      arah: arah, tgl: U.todayISO(), sifat: 'non', kategori: '', pihak: '', uraian: '', ref: '', proyek: '', orderId: '',
      mode: !keluar && S().settings.tax.isPkp ? 'termasuk' : 'tanpa', ppnPct: ppnBawaan, bruto: 0, dpp: 0, pphJenis: '', pph: 0, wapu: false, bukti: []
    };
    var orders = daftarOrder(arah);
    if (d.orderId && !orders.some(function (o) { return o[0] === d.orderId; })) orders.unshift([d.orderId, d.proyek || d.pihak || 'Order']);
    var kat = K.KATEGORI.filter(function (x) { return x.arah === arah; }).map(function (x) { return [x.k, x.l]; });
    var nominal = d.mode === 'belum' ? d.dpp : d.bruto;
    var pctPph = d.pph && d.dpp ? Math.round((d.pph / d.dpp) * 10000) / 100 : '';
    var pihakList = {};
    semua().forEach(function (x) { if (x.arah === arah) pihakList[x.pihak] = 1; });
    if (!keluar) S().orders.forEach(function (o) { if (o.customer.name) pihakList[o.customer.name] = 1; });
    var F = A().field;
    var bk;
    var peringatan = '';
    var hasil = await A().formModal({
      title: baru ? (keluar ? 'Ajukan kas keluar' : 'Catat kas masuk') : keluar ? 'Ubah pengajuan kas keluar' : 'Ubah kas masuk',
      okLabel: !baru && !keluar ? 'Simpan perubahan' : keluar ? 'Ajukan ke Manajer / Direktur' : 'Simpan kas masuk',
      cls: 'kas-form',
      jaga: true,
      body:
        (keluar
          ? '<div class="pil-g">' + pil('sifat', d.sifat, [['urgen', 'Urgen', 'Dibayar paling lama 3 hari'], ['non', 'Non urgen', 'Dibayar paling lama tanggal 20 bulan berikutnya']]) + '</div>'
          : orders.length
            ? F('Ambil dari invoice', '<select class="inp" name="orderId"><option value="">Tidak dari invoice</option>' + opsi(orders, d.orderId) + '</select>', { hint: 'opsional, isian terisi otomatis' })
            : '') +
        '<div class="grid g2">' +
        F(keluar ? 'Tanggal pengajuan' : 'Tanggal uang diterima', '<input class="inp" type="date" name="tgl" value="' + esc(d.tgl) + '" max="' + U.todayISO() + '">') +
        F('Kategori', '<select class="inp" name="kategori"><option value="">Pilih kategori</option>' + opsi(kat, d.kategori) + '</select>') +
        F(keluar ? 'Dibayar kepada' : 'Diterima dari (customer)', '<input class="inp" name="pihak" maxlength="160" list="kas-pihak" value="' + esc(d.pihak) + '" placeholder="' + (keluar ? 'Toko, supplier, atau karyawan' : 'Nama customer') + '">') +
        F('No. invoice / kuitansi', '<input class="inp" name="ref" maxlength="80" value="' + esc(d.ref) + '">', { hint: 'opsional' }) +
        '</div>' +
        F('Keterangan', '<input class="inp" name="uraian" maxlength="500" value="' + esc(d.uraian) + '" placeholder="' + (keluar ? 'Contoh: beli plat 6 mm untuk flange' : 'Contoh: pelunasan flange PN16') + '">') +
        (keluar ? F('Untuk customer / order', '<select class="inp" name="orderId"><option value="">Biaya umum, tidak terkait customer</option>' + opsi(orders, d.orderId) + '</select>', { help: 'Dipakai untuk menghitung profit per customer.' }) : '') +
        '<div class="grid g2">' +
        F(keluar ? 'Nominal' : 'Nominal harga', uang('nominal', nominal, ' besar')) +
        F('PPN', '<select class="inp" name="mode">' + opsi([['tanpa', 'Tanpa PPN'], ['termasuk', 'Nominal sudah termasuk PPN'], ['belum', 'Nominal belum termasuk PPN']], d.mode) + '</select>') +
        F('Tarif PPN %', '<input class="inp num" name="ppnPct" inputmode="decimal" value="' + esc(U.fmtQty(d.ppnPct || ppnBawaan)) + '">', { cls: 'kf-ppn' }) +
        F(keluar ? 'PPh yang kita potong' : 'PPh yang dipotong customer', '<select class="inp" name="pphJenis"><option value="">Tidak ada</option>' + opsi(K.PPH.map(function (x) { return [x.k, x.l]; }), d.pphJenis) + '</select>') +
        F('Tarif PPh %', '<input class="inp num" name="pphPct" inputmode="decimal" value="' + esc(pctPph === '' ? '' : U.fmtQty(pctPph)) + '">', { cls: 'kf-pph', hint: 'periksa tarifnya' }) +
        F('Nilai PPh', uang('pph', d.pph), { cls: 'kf-pph', hint: 'bisa diketik langsung' }) +
        '</div>' +
        (keluar ? '' : '<label class="switch kf-ppn"><input type="checkbox" name="wapu"' + (d.wapu ? ' checked' : '') + '><span>PPN dipungut pembeli (instansi pemerintah / BUMN), tidak ikut diterima</span></label>') +
        '<div class="kas-ring" aria-live="polite"></div>' +
        kotakBukti(keluar ? 'Bukti (nota, kuitansi, atau penawaran)' : 'Bukti (kuitansi atau bukti transfer)') +
        '<label class="switch"><input type="checkbox" name="tanpaBukti"' + (!baru && !d.bukti.length ? ' checked' : '') + '><span>Bukti menyusul</span></label>' +
        '<datalist id="kas-pihak">' + Object.keys(pihakList).sort().map(function (n) { return '<option value="' + esc(n) + '">'; }).join('') + '</datalist>',
      open: function (form) {
        bk = pasangBukti(form, d.bukti);
        var e = form.elements;
        function segar(ev) {
          var t = ev && ev.target && ev.target.name;
          peringatan = '';
          if (t === 'orderId' && !keluar) {
            var o = S().orders.find(function (x) { return x.id === e.orderId.value; });
            if (o) {
              var tot = U.calcTotals(o);
              e.pihak.value = o.customer.name;
              e.ref.value = o.invoice.no;
              e.uraian.value = 'Pembayaran ' + o.invoice.no;
              e.nominal.value = U.fmtNum(tot.total);
              e.mode.value = tot.ppn ? 'termasuk' : 'tanpa';
              e.ppnPct.value = U.fmtQty(U.parseNum(o.ppnPct) || ppnBawaan);
              if (!e.kategori.value) e.kategori.value = 'jual';
            }
          }
          // modal, pinjaman, cicilan, dan setoran pajak bukan jual beli: tanpa PPN dan PPh
          var pajak = !e.kategori.value || K.kategori(e.kategori.value).laba;
          if (t === 'kategori' && (!pajak || e.kategori.value === 'gaji')) {
            e.mode.value = 'tanpa';
            if (!pajak) e.pphJenis.value = '';
            t = 'mode';
          }
          ['mode', 'pphJenis'].forEach(function (n) {
            e[n].disabled = !pajak;
          });
          if (t === 'pphJenis') {
            var p = K.PPH.find(function (x) { return x.k === e.pphJenis.value; });
            e.pphPct.value = p ? U.fmtQty(p.pct) : '';
            t = 'pphPct';
          }
          var x = baca(form);
          // nilai PPh mengikuti tarif, kecuali angkanya diketik sendiri
          if (['pphPct', 'nominal', 'mode', 'ppnPct', 'orderId'].indexOf(t) >= 0) {
            x.pph = x.pphPct === '' ? x.pph : null;
            x.pph = K.hitung(x).pph;
            e.pph.value = x.pph ? U.fmtNum(x.pph) : '';
          } else if (t === 'pph') e.pphPct.value = '';
          form.querySelectorAll('.kf-ppn').forEach(function (n) { n.hidden = x.mode === 'tanpa'; });
          form.querySelectorAll('.kf-pph').forEach(function (n) { n.hidden = !x.pphJenis; });
          var h = K.hitung(x);
          form.querySelector('.kas-ring').innerHTML =
            '<div><span>DPP</span><b>' + rp(h.dpp) + '</b></div><div><span>PPN</span><b>' + rp(h.ppn) + '</b></div><div><span>Harga bruto</span><b>' + rp(h.bruto) + '</b></div>' +
            (h.pph ? '<div><span>PPh ' + esc(x.pphJenis) + '</span><b>' + esc('-' + U.fmtRp(h.pph)) + '</b></div>' : '') +
            '<div class="tot"><span>' + (keluar ? 'Kas yang dibayar' : 'Kas yang diterima') + '</span><b>' + rp(h.kas) + '</b></div>' +
            (keluar ? '<div class="bts"><span>Batas bayar</span><b>' + esc(U.fmtDateID(K.tempo({ arah: 'out', sifat: x.sifat, tgl: x.tgl }))) + '</b></div>' : '');
        }
        form.addEventListener('input', segar);
        segar();
      },
      submit: async function (form) {
        bk.cek();
        var x = baca(form);
        var h = K.hitung(x);
        if (!U.parseISO(x.tgl)) throw new Error('Tanggal belum diisi.');
        if (x.tgl > U.todayISO()) throw new Error('Tanggal tidak boleh lebih dari hari ini.');
        if (!x.kategori) throw new Error('Pilih kategori.');
        if (!x.pihak) throw new Error(keluar ? 'Isi "Dibayar kepada".' : 'Isi nama customer.');
        if (!x.uraian) throw new Error('Isi keterangan.');
        if (h.dpp <= 0) throw new Error('Nominal belum diisi.');
        if (h.kas <= 0) throw new Error('Potongan pajak lebih besar dari nominalnya. Periksa PPh.');
        var ids = bk.lama.concat(bk.baru.map(function (b) { return b.id; }));
        if (!ids.length && !form.elements.tanpaBukti.checked) throw new Error('Unggah bukti, atau centang "Bukti menyusul".');
        var o = S().orders.find(function (y) { return y.id === x.orderId; });
        var isi = {
          arah: arah, status: keluar ? 'diajukan' : 'diterima', tgl: x.tgl, pihak: x.pihak, uraian: x.uraian, kategori: x.kategori, sifat: keluar ? x.sifat : '', ref: x.ref,
          proyek: keluar && x.orderId ? (o ? o.customer.name : d.proyek) : '', orderId: x.orderId,
          mode: x.mode, ppnPct: x.mode === 'tanpa' ? 0 : x.ppnPct, wapu: x.mode !== 'tanpa' && x.wapu, pphJenis: x.pphJenis,
          dpp: h.dpp, ppn: h.ppn, bruto: h.bruto, pph: h.pph, kas: h.kas, bukti: ids
        };
        var kembar = semua().find(function (y) {
          return y.id !== d.id && y.arah === arah && y.status !== 'batal' && y.status !== 'ditolak' && y.bruto === isi.bruto && y.tgl === isi.tgl && y.pihak.toLowerCase() === isi.pihak.toLowerCase();
        });
        if (kembar && !peringatan) {
          peringatan = '1';
          throw new Error('Transaksi dengan nama, tanggal, dan nominal yang sama sudah ada. Kalau memang berbeda, klik simpan sekali lagi.');
        }
        try {
          if (baru) {
            isi.id = U.uid();
            await GNG.cloud.kas.tambah(isi, bk.baru);
          } else {
            var ket = d.kas !== isi.kas ? 'Nilai ' + U.fmtRp(d.kas) + ' menjadi ' + U.fmtRp(isi.kas) : '';
            await GNG.cloud.kas.ubah(d.id, isi, d.versi, ket, bk.baru);
            isi.id = d.id;
          }
        } catch (e) {
          throw new Error(pesanGalat(e));
        }
        return isi;
      }
    });
    if (!hasil) return;
    A().toast(keluar ? 'Pengajuan terkirim. Statusnya terlihat di daftar transaksi.' : 'Kas masuk tersimpan.', 'ok', 5000);
    if (keluar && !manajer()) lihat(hasil.id);
  }
  function baca(form) {
    var e = form.elements;
    var v = function (n) { return e[n] ? String(e[n].value).trim() : ''; };
    return {
      sifat: v('sifat') || 'non', tgl: v('tgl'), kategori: v('kategori'), pihak: v('pihak'), uraian: v('uraian'), ref: v('ref'), orderId: v('orderId'),
      nominal: U.parseMoney(v('nominal')), mode: v('mode'), ppnPct: U.parseNum(v('ppnPct')), wapu: !!(e.wapu && e.wapu.checked),
      pphJenis: v('pphJenis'), pphPct: v('pphPct') === '' ? '' : U.parseNum(v('pphPct')), pph: v('pph') === '' ? 0 : U.parseMoney(v('pph'))
    };
  }

  // ---------- rincian ----------
  function badge(d) {
    var s = K.STATUS[d.status] || { l: d.status, tone: '' };
    return '<span class="badge ' + s.tone + '">' + s.l + '</span>';
  }
  function badgeSifat(d) {
    return d.arah === 'out' ? '<span class="badge ' + (d.sifat === 'urgen' ? 'danger' : '') + '">' + (d.sifat === 'urgen' ? 'Urgen' : 'Non urgen') + '</span>' : '';
  }
  function infoTempo(d) {
    if (d.arah !== 'out' || (d.status !== 'diajukan' && d.status !== 'disetujui')) return '';
    var t = K.tempo(d);
    var n = U.diffDays(U.todayISO(), t);
    var teks = n < 0 ? 'Lewat batas ' + -n + ' hari' : n === 0 ? 'Batas bayar hari ini' : 'Bayar paling lambat ' + U.fmtDateShort(t);
    return '<span class="due' + (n <= 0 ? ' bad' : '') + '">' + esc(teks) + '</span>';
  }
  function lihat(id) {
    var d = data.get(id);
    if (!d) return;
    var dlg = $('#modal');
    var b = function (l, v) { return v ? '<div><dt>' + l + '</dt><dd>' + v + '</dd></div>' : ''; };
    var tb = function (act, cls, ic, l) { return '<button type="button" class="btn ' + cls + '" data-act="' + act + '" data-id="' + esc(id) + '">' + (ic ? ikon(ic) : '') + l + '</button>'; };
    var putus = bolehPutus(d);
    var foto = (d.bukti || []).concat((d.bayar && d.bayar.bukti) || []);
    var aksi =
      (d.status === 'diajukan' && putus ? tb('kas-tolak', 'danger', 'x', 'Tolak') + tb('kas-setuju', 'primary', 'check', 'Setujui') : '') +
      (d.status === 'diajukan' && !putus ? tb('kas-wa', '', '', 'Kabari Direktur lewat WhatsApp') : '') +
      (d.status === 'disetujui' ? tb('kas-bayar', 'primary', 'check', 'Tandai sudah dibayar') : '');
    var lain =
      (bolehUbah(d) ? tb('kas-ubah', 'sm', '', d.status === 'ditolak' ? 'Perbaiki dan ajukan lagi' : 'Ubah') : '') +
      (d.status === 'disetujui' && putus ? tb('kas-tolak', 'sm danger', '', 'Batalkan persetujuan') : '') +
      (d.status === 'dibayar' && manajer() ? tb('kas-batalbayar', 'sm danger', '', 'Batalkan pembayaran') : '') +
      (['diajukan', 'ditolak', 'diterima'].indexOf(d.status) >= 0 && (saya(d) || manajer()) ? tb('kas-batal', 'sm danger', '', 'Batalkan transaksi') : '') +
      (A().isOwner() ? tb('kas-hapus', 'sm danger', 'trash', 'Hapus permanen') : '');
    dlg.oncancel = null;
    dlg.onclose = function () { terbuka = null; };
    dlg.innerHTML =
      '<div class="modal-box kas-form kas-lihat"><button type="button" class="icon-btn kl-x" data-act="kas-tutup" aria-label="Tutup">' + ikon('x') + '</button>' +
      '<div class="kl-top"><span class="sub">' + (d.arah === 'in' ? 'Kas masuk' : 'Kas keluar') + ' · ' + esc(K.kategori(d.kategori).l) + '</span>' +
      '<h3>' + esc(d.pihak) + '</h3><div class="kl-n">' + rp(d.kas) + '</div><div class="kl-b">' + badge(d) + badgeSifat(d) + infoTempo(d) + '</div></div>' +
      (d.status === 'ditolak' && d.putusan ? '<p class="form-msg err">Ditolak: ' + esc(d.putusan.catatan || '-') + '</p>' : '') +
      '<dl class="kl-d">' +
      b('Keterangan', esc(d.uraian)) + b(d.arah === 'in' ? 'Tanggal diterima' : 'Tanggal pengajuan', esc(U.fmtDateID(d.tgl))) + b('Batas bayar', d.arah === 'out' ? esc(U.fmtDateID(K.tempo(d))) : '') +
      b('Tanggal dibayar', d.bayar ? esc(U.fmtDateID(d.bayar.tgl) + (d.bayar.metode ? ' (' + d.bayar.metode + ')' : '')) : '') +
      b('No. invoice / kuitansi', esc(d.ref)) + b('Untuk customer', esc(d.proyek)) +
      b('DPP', rp(d.dpp)) + b('PPN', d.ppn ? rp(d.ppn) + (d.wapu ? ' <small>dipungut pembeli</small>' : '') : '') + b('Harga bruto', rp(d.bruto)) + b('PPh ' + esc(d.pphJenis), d.pph ? rp(d.pph) : '') +
      '</dl>' +
      '<h4>Bukti</h4>' +
      (foto.length ? '<div class="kb-list">' + foto.map(function (x) { return '<button type="button" class="kb" data-act="kas-foto" data-b="' + esc(x) + '"><img data-b="' + esc(x) + '" alt="Bukti transaksi"></button>'; }).join('') + '</div>' : '<p class="due bad">Belum ada bukti.</p>') +
      '<h4>Riwayat</h4><ul class="kl-r">' +
      (d.riwayat || []).map(function (r) { return '<li><b>' + esc(r.aksi) + '</b> oleh ' + esc(r.oleh) + '<small>' + esc(new Date(r.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })) + (r.ket ? ' · ' + esc(r.ket) : '') + '</small></li>'; }).join('') +
      '</ul>' + (lain ? '<div class="row-btns">' + lain + '</div>' : '') + (aksi ? '<div class="modal-actions">' + aksi + '</div>' : '') + '</div>';
    terbuka = id;
    if (!dlg.open) dlg.showModal();
    muatBukti(dlg);
  }

  // ---------- tindakan ----------
  async function setujui(id) {
    var d = data.get(id);
    await tutup();
    var ok = await A().confirmBox('Setujui pengeluaran ini?', '<p><b>' + esc(d.pihak) + '</b><br>' + esc(d.uraian) + '</p><p class="kl-n">' + rp(d.kas) + '</p><p>' + (d.bukti.length ? d.bukti.length + ' lampiran bukti.' : '<b class="bad">Belum ada bukti.</b>') + ' Batas bayar ' + esc(U.fmtDateID(K.tempo(d))) + '.</p>', 'Setujui');
    if (ok) jalan(function () { return GNG.cloud.kas.putuskan(id, d.versi, 'disetujui', ''); }, 'Pengeluaran disetujui.');
  }
  async function alasan(id, judul, ket, okLabel, fn, pesan) {
    await tutup();
    var ok = await A().formModal({
      title: judul,
      okLabel: okLabel,
      body: (ket ? '<p>' + ket + '</p>' : '') + A().field('Alasan', '<input class="inp" name="alasan" maxlength="300">'),
      submit: async function (f) {
        var v = f.elements.alasan.value.trim();
        if (!v) throw new Error('Isi alasannya, supaya yang mengajukan tahu.');
        try {
          await fn(v);
        } catch (e) {
          throw new Error(pesanGalat(e));
        }
        return true;
      }
    });
    if (ok) A().toast(pesan, 'ok', 5000);
  }
  async function bayar(id) {
    var d = data.get(id);
    await tutup();
    var bk;
    var ok = await A().formModal({
      title: 'Tandai sudah dibayar',
      okLabel: 'Simpan pembayaran',
      cls: 'kas-form',
      jaga: true,
      body:
        '<p><b>' + esc(d.pihak) + '</b>, ' + rp(d.kas) + '. Kas keluar tercatat pada tanggal ini.</p><div class="grid g2">' +
        A().field('Tanggal dibayar', '<input class="inp" type="date" name="tgl" value="' + U.todayISO() + '" max="' + U.todayISO() + '">') +
        A().field('Cara bayar', '<select class="inp" name="metode">' + opsi([['Transfer', 'Transfer'], ['Tunai', 'Tunai'], ['Kartu', 'Kartu']], 'Transfer') + '</select>') + '</div>' +
        kotakBukti('Bukti pembayaran'),
      open: function (form) { bk = pasangBukti(form, []); },
      submit: async function (f) {
        bk.cek();
        var t = f.elements.tgl.value;
        if (!U.parseISO(t) || t > U.todayISO()) throw new Error('Tanggal bayar tidak valid.');
        if (!bk.baru.length && !d.bukti.length) throw new Error('Transaksi ini belum punya bukti. Unggah minimal satu.');
        try {
          await GNG.cloud.kas.bayar(id, t, f.elements.metode.value, bk.baru);
        } catch (e) {
          throw new Error(pesanGalat(e));
        }
        return true;
      }
    });
    if (ok) A().toast('Pembayaran tercatat di kas keluar.', 'ok', 5000);
  }
  async function aturAwal() {
    var a = kasAwal();
    var ok = await A().formModal({
      title: 'Saldo kas awal',
      okLabel: 'Simpan',
      body:
        '<p>Isi jumlah uang perusahaan sebelum transaksi pertama dicatat di sini.</p><div class="grid g2">' +
        A().field('Saldo awal', uang('nominal', a.nominal)) +
        A().field('Berlaku mulai', '<input class="inp" type="date" name="tgl" value="' + esc(a.tgl || U.todayISO().slice(0, 4) + '-01-01') + '">') + '</div>',
      submit: async function (f) {
        if (!U.parseISO(f.elements.tgl.value)) throw new Error('Tanggal belum diisi.');
        await GNG.store.setMeta('kasAwal', { nominal: U.parseMoney(f.elements.nominal.value), tgl: f.elements.tgl.value });
        return true;
      }
    });
    if (ok && halamanAktif()) segarkan();
  }
  async function laporan() {
    var t = U.todayISO();
    var y = t.slice(0, 4);
    var akhirLalu = U.addDays(t.slice(0, 7) + '-01', -1);
    var pilihan = {
      y: [y + '-01-01', t], m: [t.slice(0, 7) + '-01', t], ml: [akhirLalu.slice(0, 7) + '-01', akhirLalu], w: [K.periode('w').a, t], yl: [y - 1 + '-01-01', y - 1 + '-12-31']
    };
    await A().formModal({
      title: 'Laporan keuangan Excel',
      okLabel: 'Unduh Excel',
      body:
        A().field('Periode', '<select class="inp" name="p">' + opsi([['y', 'Tahun ini (YTD)'], ['m', 'Bulan ini (MTD)'], ['ml', 'Bulan lalu'], ['w', 'Minggu ini (WTD)'], ['yl', 'Tahun lalu'], ['', 'Pilih tanggal sendiri']], 'y') + '</select>') +
        '<div class="grid g2">' + A().field('Dari', '<input class="inp" type="date" name="a" value="' + pilihan.y[0] + '">') + A().field('Sampai', '<input class="inp" type="date" name="b" value="' + t + '">') + '</div>' +
        '<p class="hint">Berisi arus kas, laba rugi, profit per customer, buku kas, rekap pajak, dan pengeluaran yang belum dibayar.</p>',
      open: function (f) {
        f.addEventListener('input', function (ev) {
          if (ev.target.name !== 'p') f.elements.p.value = '';
          else if (pilihan[ev.target.value]) {
            f.elements.a.value = pilihan[ev.target.value][0];
            f.elements.b.value = pilihan[ev.target.value][1];
          }
        });
      },
      submit: async function (f) {
        var a = f.elements.a.value;
        var b = f.elements.b.value;
        if (!U.parseISO(a) || !U.parseISO(b) || a > b) throw new Error('Periksa tanggal dari dan sampai.');
        var blob = await K.excel({ list: semua(), a: a, b: b, settings: S().settings, awal: kasAwal() });
        U.downloadBlob(blob, U.safeFileName('LAPORAN KEUANGAN ' + GNG.company.pendek + ' ' + a + ' sd ' + b) + '.xlsx');
        return true;
      }
    });
  }
  function kabariWa(d) {
    var t = 'Mohon persetujuan pengeluaran ' + GNG.company.pendek + ':\n' + d.pihak + '\n' + d.uraian + '\n' + U.fmtRp(d.kas) + ' (' + (d.sifat === 'urgen' ? 'URGEN' : 'Non urgen') + ', batas bayar ' + U.fmtDateID(K.tempo(d)) + ')\n\n' + location.origin + location.pathname + '?c=' + GNG.company.key + '#/keuangan';
    window.open('https://wa.me/' + GNG.config.WA_DIREKTUR + '?text=' + encodeURIComponent(t), '_blank', 'noopener');
  }
  async function bukaFoto(id) {
    var url = cacheBukti[id];
    if (!url) return;
    var w = window.open('', '_blank'); // dibuka dulu supaya tidak diblokir browser
    var blob = await (await fetch(url)).blob();
    if (w) w.location = URL.createObjectURL(blob);
  }
  function daftarkan() {
    var on = function (fn) { return function (el) { fn(el.dataset.id, el); }; };
    Object.assign(A().actions, {
      'kas-masuk': function () { formulir('in'); },
      'kas-keluar': function () { formulir('out'); },
      'kas-laporan': laporan,
      'kas-awal': aturAwal,
      'kas-lihat': on(lihat),
      'kas-lihat-toast': on(async function (id) { await tutup(); lihat(id); }),
      'kas-tutup': tutup,
      'kas-setuju': on(setujui),
      'kas-tolak': on(function (id) {
        var d = data.get(id);
        var batal = d.status === 'disetujui';
        alasan(id, batal ? 'Batalkan persetujuan?' : 'Tolak pengajuan?', esc(d.pihak) + ', ' + rp(d.kas), batal ? 'Batalkan persetujuan' : 'Tolak', function (v) { return GNG.cloud.kas.putuskan(id, d.versi, 'ditolak', v); }, batal ? 'Persetujuan dibatalkan.' : 'Pengajuan ditolak.');
      }),
      'kas-bayar': on(bayar),
      'kas-batalbayar': on(function (id) { alasan(id, 'Batalkan pembayaran?', 'Status kembali menjadi disetujui, dan nilainya keluar dari kas.', 'Batalkan pembayaran', function (v) { return GNG.cloud.kas.batalBayar(id, v); }, 'Pembayaran dibatalkan.'); }),
      'kas-batal': on(function (id) { alasan(id, 'Batalkan transaksi?', 'Transaksi tetap terlihat dengan status Batal, tetapi tidak dihitung.', 'Batalkan transaksi', function (v) { return GNG.cloud.kas.batalkan(id, v); }, 'Transaksi dibatalkan.'); }),
      'kas-ubah': on(function (id) { var d = data.get(id); formulir(d.arah, d); }),
      'kas-wa': on(function (id) { kabariWa(data.get(id)); }),
      'kas-foto': function (el) { bukaFoto(el.dataset.b); },
      'kas-hapus': on(async function (id) {
        var d = data.get(id);
        await tutup();
        if (await A().confirmBox('Hapus permanen?', '<p>' + esc(d.pihak) + ', ' + rp(d.kas) + ', beserta bukti dan riwayatnya dihapus dari server dan tidak bisa dikembalikan. Untuk salah input biasa, pakai "Batalkan transaksi".</p>', 'Hapus permanen', true))
          jalan(function () { return GNG.cloud.kas.hapus(id); }, 'Transaksi dihapus.');
      }),
      'kas-per': function (el) { tampil.per = el.dataset.k; segarkan(); },
      'kas-tab': function (el) { tampil.tab = el.dataset.k; tampil.batas = 100; segarkan(); },
      'kas-lagi': function () { tampil.batas += 200; segarkan(); }
    });
    document.addEventListener('input', function (ev) {
      var k = ev.target.dataset && ev.target.dataset.kasF;
      if (!k) return;
      tampil[k] = ev.target.value;
      tampil.batas = 100;
      baris();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && ev.target.matches && ev.target.matches('tr[data-act="kas-lihat"]')) lihat(ev.target.dataset.id);
    });
  }

  // ======================================================
  //  HALAMAN
  // ======================================================
  var PER = [['w', 'Minggu ini', 'WTD'], ['m', 'Bulan ini', 'MTD'], ['y', 'Tahun ini', 'YTD']];
  var TAB = [
    ['semua', 'Semua', function (d) { return d.status !== 'batal'; }],
    ['diajukan', 'Menunggu persetujuan', function (d) { return d.status === 'diajukan'; }],
    ['disetujui', 'Perlu dibayar', function (d) { return d.status === 'disetujui'; }],
    ['ditolak', 'Ditolak', function (d) { return d.status === 'ditolak'; }],
    ['in', 'Kas masuk', function (d) { return d.arah === 'in' && d.status !== 'batal'; }],
    ['out', 'Kas keluar', function (d) { return d.arah === 'out' && d.status !== 'batal'; }],
    ['tanpa', 'Tanpa bukti', function (d) { return d.status !== 'batal' && !d.bukti.length && !((d.bayar && d.bayar.bukti) || []).length; }],
    ['batal', 'Batal', function (d) { return d.status === 'batal'; }]
  ];
  function render() {
    var v = $('#view');
    if (!siap) {
      v.innerHTML = '<div class="page" id="kas-page"><div class="boot">Memuat data kas…</div></div>';
      return;
    }
    v.innerHTML =
      '<div class="page" id="kas-page"><header class="page-head"><div><h1>Payroll &amp; Kas</h1><p class="sub">' + esc(GNG.company.name) + '. Kas masuk, pengajuan kas keluar, dan laporan keuangan</p></div>' +
      (galat ? '' : '<div class="head-actions"><button type="button" class="btn" data-act="kas-laporan">' + ikon('sheet') + 'Laporan Excel</button>' +
        '<button type="button" class="btn" data-act="kas-masuk">' + ikon('down') + 'Kas masuk</button><button type="button" class="btn primary" data-act="kas-keluar">' + ikon('up') + 'Kas keluar</button></div>') +
      '</header>' +
      (galat ? '<div class="banner">' + ikon('info') + '<div>' + esc(galat) + '</div></div>'
        : '<div id="kas-atas"></div><section class="card list-card"><div class="toolbar"><label class="search">' + ikon('search') + '<span class="sr">Cari transaksi</span><input type="search" data-kas-f="q" value="' + esc(tampil.q) + '" placeholder="Cari nama, keterangan, atau nomor"></label>' +
          '<label class="sr" for="kas-bulan">Bulan</label><input class="inp sel" id="kas-bulan" type="month" data-kas-f="bulan" value="' + esc(tampil.bulan) + '" title="Saring per bulan"></div><div class="toolbar"><div class="chips" id="kas-tab" role="group" aria-label="Saring transaksi"></div></div>' +
          '<div class="table-wrap"><table class="list kas-list"><thead><tr><th>Tanggal</th><th>Nama dan keterangan</th><th>Kategori</th><th class="r">Nilai kas</th><th>Status</th></tr></thead><tbody id="kas-rows"></tbody></table></div><div id="kas-kaki"></div></section>') +
      '</div>';
    if (!galat) segarkan();
  }
  /* Gambar ulang angka dan daftar tanpa mengganggu kolom cari. */
  function segarkan() {
    var el = $('#kas-atas');
    if (!el) return render();
    el.innerHTML = antre() + kartu() + grafik();
    pasangTip(el);
    baris();
  }
  function antre() {
    var l = semua().filter(function (d) { return d.status === 'diajukan' && bolehPutus(d); }).sort(urutTempo);
    if (!l.length) return '';
    return (
      '<section class="card kas-antre"><div class="card-h"><h2>Menunggu persetujuan Anda</h2><span class="badge warn">' + l.length + ' pengajuan</span></div><ul>' +
      l.slice(0, 8).map(function (d) {
        var id = 'data-id="' + esc(d.id) + '"';
        return '<li><button type="button" class="ka-i" data-act="kas-lihat" ' + id + '><b>' + esc(d.pihak) + '</b><span>' + esc(d.uraian) + '</span><span class="ka-m">' + badgeSifat(d) + infoTempo(d) + (d.bukti.length ? '' : '<span class="due bad">Tanpa bukti</span>') + '</span></button>' +
          '<strong>' + rp(d.kas) + '</strong><span class="ka-t"><button type="button" class="btn sm danger" data-act="kas-tolak" ' + id + '>Tolak</button><button type="button" class="btn sm primary" data-act="kas-setuju" ' + id + '>Setujui</button></span></li>';
      }).join('') + '</ul>' + (l.length > 8 ? '<p class="hint pad">Sisanya ada di tab Menunggu persetujuan.</p>' : '') + '</section>'
    );
  }
  function kartu() {
    var l = semua();
    var a = kasAwal();
    var hari = U.todayISO();
    var perlu = l.filter(function (d) { return d.status === 'disetujui' || d.status === 'diajukan'; });
    var telat = perlu.filter(function (d) { return K.tempo(d) < hari; }).length;
    return (
      '<section class="kas-kartu" aria-label="Arus kas">' +
      PER.map(function (p) {
        var x = K.periode(p[0]);
        var r = K.ringkas(l, x.a, x.b);
        return '<button type="button" class="kk' + (tampil.per === p[0] ? ' on' : '') + '" data-act="kas-per" data-k="' + p[0] + '" aria-pressed="' + (tampil.per === p[0]) + '"><span class="kk-l">' + p[1] + ' <em>' + p[2] + '</em></span>' +
          '<span class="kk-v">' + rp(r.bersih) + '</span><span class="kk-s">Arus kas bersih</span>' +
          '<span class="kk-r"><i class="k-in"></i>Masuk<b>' + rp(r.masuk) + '</b></span><span class="kk-r"><i class="k-out"></i>Keluar<b>' + rp(r.keluar) + '</b></span></button>';
      }).join('') +
      '<div class="kk diam"><span class="kk-l">Saldo kas</span><span class="kk-v">' + rp(K.saldo(l, a, hari)) + '</span><span class="kk-s">' + (a.tgl ? 'Dari saldo awal ' + rp(a.nominal) : 'Saldo awal belum diisi') + ' <button type="button" class="linkish" data-act="kas-awal">' + (a.tgl ? 'Ubah' : 'Isi') + '</button></span>' +
      '<span class="kk-r">Belum dibayar<b>' + rp(perlu.reduce(function (n, d) { return n + d.kas; }, 0)) + '</b></span><span class="kk-r">' + (telat ? '<span class="due bad">' + telat + ' lewat batas bayar</span>' : perlu.length + ' pengajuan') + '</span></div></section>'
    );
  }

  // ---------- grafik ----------
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  function ember() {
    var x = K.periode(tampil.per);
    var out = [];
    if (tampil.per === 'y') {
      for (var m = 1; m <= +x.b.slice(5, 7); m++) {
        var p = x.b.slice(0, 5) + String(m).padStart(2, '0');
        out.push({ l: BLN[m - 1], j: BLN[m - 1] + ' ' + x.b.slice(0, 4), a: p + '-01', b: p + '-31' });
      }
    } else {
      for (var t = x.a, i = 0; t <= x.b; t = U.addDays(t, 1), i++) out.push({ l: tampil.per === 'w' ? HARI[i] : String(i + 1), j: U.fmtDateID(t), a: t, b: t });
    }
    var l = semua();
    out.forEach(function (o) {
      Object.assign(o, K.ringkas(l, o.a, o.b));
    });
    return out;
  }
  function pendek(n) {
    var s = [[1e9, ' M'], [1e6, ' jt'], [1e3, ' rb']].find(function (x) { return n >= x[0]; });
    return s ? U.fmtNum(Math.round((n / s[0]) * 10) / 10, 1).replace(/,0$/, '') + s[1] : String(n);
  }
  function skala(maks) {
    var p = Math.pow(10, Math.floor(Math.log10(maks)));
    var n = [1, 2, 4, 5, 10].find(function (k) { return k * p >= maks; });
    return n * p;
  }
  function grafik() {
    var e = ember();
    var nama = PER.find(function (p) { return p[0] === tampil.per; })[1].toLowerCase();
    var maks = Math.max.apply(null, e.map(function (o) { return Math.max(o.masuk, o.keluar); }));
    var x = K.periode(tampil.per);
    var perKat = {};
    semua().forEach(function (d) {
      var t = K.tglKas(d);
      if (d.arah === 'out' && t && t >= x.a && t <= x.b) perKat[d.kategori] = (perKat[d.kategori] || 0) + d.kas;
    });
    var kat = Object.keys(perKat).sort(function (a, b) { return perKat[b] - perKat[a]; });
    var isi;
    if (!maks) isi = '<p class="empty muted">Belum ada kas masuk atau keluar ' + nama + '.</p>';
    else {
      var W = 720, H = 230, L = 58, B = 24, T = 10;
      var top = skala(maks);
      var h = H - T - B;
      var w = (W - L) / e.length;
      var bw = Math.min(24, Math.max(3, (w - 2) * 0.36));
      var bar = function (cx, v, c) {
        var t = (v / top) * h;
        if (!v) return '';
        t = Math.max(t, 1.5);
        var r = Math.min(4, bw / 2, t);
        var y = T + h - t;
        return '<path class="' + c + '" d="M' + cx + ' ' + (T + h) + 'V' + (y + r) + 'q0-' + r + ' ' + r + '-' + r + 'h' + (bw - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'V' + (T + h) + 'z"/>';
      };
      var sela = e.length > 16 ? 5 : 1;
      isi =
        '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Grafik kas masuk dan keluar ' + nama + '">' +
        [0, 0.5, 1].map(function (q) { var y = T + h - q * h; return '<line class="g" x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + pendek(top * q) + '</text>'; }).join('') +
        e.map(function (o, i) {
          var c = L + w * i + w / 2;
          return '<g class="gb" data-tip="' + i + '" tabindex="0" aria-label="' + esc(o.j + ', masuk ' + U.fmtRp(o.masuk) + ', keluar ' + U.fmtRp(o.keluar)) + '"><rect class="hit" x="' + (L + w * i) + '" y="' + T + '" width="' + w + '" height="' + h + '"/>' + bar(c - bw - 1, o.masuk, 'k-in') + bar(c + 1, o.keluar, 'k-out') +
            (i % sela === 0 || i === e.length - 1 && i % sela > 2 ? '<text x="' + c + '" y="' + (H - 6) + '" text-anchor="middle">' + o.l + '</text>' : '') + '</g>';
        }).join('') + '</svg><div class="tip" hidden></div>' +
        '<details class="kas-tabel"><summary>Lihat sebagai tabel</summary><div class="table-wrap"><table class="list"><thead><tr><th>Waktu</th><th class="r">Masuk</th><th class="r">Keluar</th><th class="r">Bersih</th></tr></thead><tbody>' +
        e.filter(function (o) { return o.n; }).map(function (o) { return '<tr><td>' + esc(o.j) + '</td><td class="r">' + rp(o.masuk) + '</td><td class="r">' + rp(o.keluar) + '</td><td class="r">' + rp(o.bersih) + '</td></tr>'; }).join('') + '</tbody></table></div></details>';
    }
    return (
      '<div class="kas-g"><section class="card"><div class="card-h"><h2>Kas masuk dan keluar ' + nama + '</h2><span class="kas-leg"><i class="k-in"></i>Masuk<i class="k-out"></i>Keluar</span></div><div class="card-b kas-chart">' + isi + '</div></section>' +
      '<section class="card"><div class="card-h"><h2>Pengeluaran per kategori</h2></div><div class="card-b">' +
      (kat.length
        ? '<ul class="kas-kat">' + kat.map(function (k) { return '<li><span>' + esc(K.kategori(k).l) + '</span><b>' + rp(perKat[k]) + '</b><i style="width:' + Math.max(1, (perKat[k] / perKat[kat[0]]) * 100).toFixed(1) + '%"></i></li>'; }).join('') + '</ul>'
        : '<p class="empty muted">Belum ada pengeluaran ' + nama + '.</p>') +
      '</div></section></div>'
    );
  }
  function pasangTip(root) {
    var svg = root.querySelector('.kas-chart svg');
    if (!svg) return;
    var tip = root.querySelector('.tip');
    var e = ember();
    function buka(ev) {
      var g = ev.target.closest('.gb');
      if (!g) return;
      var o = e[+g.dataset.tip];
      tip.innerHTML = '<b>' + esc(o.j) + '</b><span><i class="k-in"></i>Masuk ' + rp(o.masuk) + '</span><span><i class="k-out"></i>Keluar ' + rp(o.keluar) + '</span><span>Bersih ' + rp(o.bersih) + '</span>';
      tip.hidden = false;
      var p = svg.parentNode.getBoundingClientRect();
      var r = g.getBoundingClientRect();
      tip.style.left = Math.max(4, Math.min(p.width - tip.offsetWidth - 4, r.left - p.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    }
    svg.addEventListener('pointerover', buka);
    svg.addEventListener('focusin', buka);
    svg.addEventListener('pointerleave', function () { tip.hidden = true; });
    svg.addEventListener('focusout', function () { tip.hidden = true; });
  }

  // ---------- daftar ----------
  function urutTempo(a, b) {
    return K.tempo(a).localeCompare(K.tempo(b));
  }
  function baris() {
    var el = $('#kas-rows');
    if (!el) return;
    var l = semua();
    $('#kas-tab').innerHTML = TAB.map(function (t) {
      var n = l.filter(t[2]).length;
      if (!n && ['semua', 'in', 'out'].indexOf(t[0]) < 0 && tampil.tab !== t[0]) return '';
      return '<button type="button" class="chip-btn' + (tampil.tab === t[0] ? ' on' : '') + '" data-act="kas-tab" data-k="' + t[0] + '" aria-pressed="' + (tampil.tab === t[0]) + '">' + t[1] + ' <span class="cnt">' + n + '</span></button>';
    }).join('');
    var q = tampil.q.trim().toLowerCase();
    var tab = TAB.find(function (t) { return t[0] === tampil.tab; });
    var tgl = function (d) { return K.tglKas(d) || d.tgl; };
    l = l
      .filter(tab[2])
      .filter(function (d) { return !tampil.bulan || tgl(d).slice(0, 7) === tampil.bulan; })
      .filter(function (d) { return !q || [d.pihak, d.uraian, d.ref, d.proyek, K.kategori(d.kategori).l, d.pengaju && d.pengaju.oleh].join(' ').toLowerCase().indexOf(q) >= 0; })
      .sort(tampil.tab === 'diajukan' || tampil.tab === 'disetujui' ? urutTempo : function (a, b) { return tgl(b).localeCompare(tgl(a)) || String(b.ubah).localeCompare(String(a.ubah)); });
    el.innerHTML =
      l.slice(0, tampil.batas).map(function (d) {
        var masuk = d.arah === 'in';
        return '<tr data-act="kas-lihat" data-id="' + esc(d.id) + '" tabindex="0"><td class="nowrap t">' + esc(U.fmtDateShort(tgl(d))) + '</td><td class="n"><div class="cust">' + esc(d.pihak) + '</div><div class="sub">' + esc(d.uraian) + (d.proyek ? ' · untuk ' + esc(d.proyek) : '') + '</div></td><td class="k">' + esc(K.kategori(d.kategori).l) + '</td>' +
          '<td class="r num-cell nowrap v"><i class="' + (masuk ? 'k-in' : 'k-out') + '"></i>' + (masuk ? '+' : '-') + ' ' + rp(d.kas) + '</td><td class="s">' + badge(d) + (d.status === 'diajukan' || d.status === 'disetujui' ? badgeSifat(d) + infoTempo(d) : '') + '</td></tr>';
      }).join('') || '<tr><td colspan="5" class="empty muted">' + (data.size ? 'Tidak ada transaksi yang cocok.' : 'Belum ada transaksi. Mulai dengan tombol Kas masuk atau Kas keluar di atas.') + '</td></tr>';
    $('#kas-kaki').innerHTML = l.length > tampil.batas ? '<p class="pad center"><button type="button" class="btn sm" data-act="kas-lagi">Tampilkan lebih banyak (' + (l.length - tampil.batas) + ' lagi)</button></p>' : '';
  }

  var sudah = false;
  GNG.keuangan = {
    render: render,
    start: function () {
      if (!sudah) daftarkan();
      sudah = true;
      start();
    }
  };
})();
