/*
 * Gross Nusa Order — file XML faktur pajak keluaran untuk menu Impor Data di Coretax DJP.
 *
 * Susunan elemen mengikuti contoh resmi DJP "Sample Faktur PK Template v1.4" (root TaxInvoiceBulk),
 * termasuk ejaan BuyerAdress. Kode satuan mengikuti template Excel v1.6 (UM.0001 - UM.0039).
 * Bila DJP mengganti template, sesuaikan UNITS dan build() di file ini.
 *
 * Semua hitungan memakai sen (rupiah x 100) supaya tidak ada selisih pembulatan.
 */
(function () {
  'use strict';
  var GNG = (window.GNG = window.GNG || {});
  var U = GNG.util;

  var UNITS = ['Metrik Ton', 'Wet Ton', 'Kilogram', 'Gram', 'Karat', 'Kiloliter', 'Liter', 'Barrel', 'MMBTU', 'Ampere', 'Sentimeter Kubik', 'Meter Persegi', 'Meter', 'Inci', 'Sentimeter', 'Yard', 'Lusin', 'Unit', 'Set', 'Lembar', 'Piece', 'Boks', 'Tahun', 'Bulan', 'Minggu', 'Hari', 'Jam', 'Menit', 'Persen', 'Kegiatan', 'Laporan', 'Bahan', 'Lainnya', 'Meter Kubik', 'Sentimeter Persegi', 'Drum', 'Karton', 'Kwh', 'Roll'];
  var KEGIATAN = 30;
  var LAINNYA = 33;
  // Satuan yang biasa ditulis di order -> nomor satuan Coretax
  var ALIAS = {
    ton: 1, kg: 3, kilo: 3, gr: 4, g: 4, kl: 6, ltr: 7, lt: 7, l: 7, cc: 11, cm3: 11, m2: 12, 'm²': 12, m: 13, mtr: 13, inch: 14, '"': 14, cm: 15, lsn: 17, dozen: 17,
    units: 18, sets: 19, lbr: 20, sheet: 20, pcs: 21, pc: 21, pce: 21, buah: 21, bh: 21, biji: 21, box: 22, thn: 23, bln: 24, orang: LAINNYA,
    m3: 34, 'm³': 34, kubik: 34, cm2: 35, 'cm²': 35, dus: 37, ctn: 37, carton: 37, rol: 39,
    paket: LAINNYA, lot: LAINNYA, ls: LAINNYA, lumpsum: LAINNYA, batang: LAINNYA, btg: LAINNYA, sak: LAINNYA, pasang: LAINNYA
  };
  UNITS.forEach(function (n, i) {
    ALIAS[n.toLowerCase()] = i + 1;
  });

  function digits(s) {
    return String(s || '').replace(/\D/g, '');
  }
  function um(n) {
    return 'UM.' + String(n).padStart(4, '0');
  }
  function unitName(code) {
    return UNITS[parseInt(String(code).slice(3), 10) - 1] || code;
  }
  function untukJasa(n) {
    return n >= 23 && n <= LAINNYA;
  }
  /* Satuan Coretax untuk satu barang; tebak = satuan tidak dikenal sehingga ditulis Lainnya. */
  function unitOf(it) {
    if (it.fpUnit) return { code: it.fpUnit, tebak: false };
    var n = ALIAS[String(it.unit || '').trim().toLowerCase().replace(/\.$/, '')];
    if (it.fpOpt === 'B') return { code: um(n && n !== LAINNYA && untukJasa(n) ? n : KEGIATAN), tebak: false };
    return { code: um(n || LAINNYA), tebak: !n };
  }
  function codeOf(it, tax) {
    return digits(it.fpCode) || digits(tax.goodsCode) || '000000';
  }
  function nameOf(it) {
    return [it.name, it.desc]
      .map(function (s) {
        return String(s || '').replace(/\s+/g, ' ').trim();
      })
      .filter(function (s) {
        return s && s !== '-';
      })
      .join(' ');
  }
  function isTku(s) {
    return /^\d{6}$/.test(s) || /^\d{22}$/.test(s);
  }
  function tku(npwp, s) {
    s = digits(s) || '000000';
    return s.length === 22 ? s : npwp + s;
  }
  /* Keterangan tambahan & cap fasilitas: boleh ditulis nomornya saja, mis. 2 -> TD.00502 */
  function td(s, awalan) {
    s = String(s || '').trim().toUpperCase();
    return /^\d{1,2}$/.test(s) ? awalan + s.padStart(2, '0') : s;
  }

  // ---------- hitungan ----------
  function calc(order) {
    var f = order.efaktur || {};
    var ppnPct = U.parseNum(order.ppnPct);
    var pct = U.parseNum(order.discountPct);
    var kode = f.kode || (ppnPct === 12 ? '01' : '04');
    // DPP nilai lain 11/12 (PPN efektif 11%): selalu untuk 04, dan untuk kode lain bila PPN order bukan 12%
    var nilaiLain = kode === '04' || (kode !== '01' && ppnPct !== 12);
    var sum = { base: 0, other: 0, vat: 0 };
    var lines = U.activeItems(order).map(function (it) {
      var price = U.parseMoney(it.price);
      var qty = Math.round(U.parseNum(it.qty) * 100);
      var gross = qty * price;
      var disc = Math.round((gross * pct) / 100);
      var base = gross - disc;
      var other = nilaiLain ? Math.round((base * 11) / 12) : base;
      var vat = Math.round((other * 12) / 100);
      sum.base += base;
      sum.other += other;
      sum.vat += vat;
      return { it: it, price: price * 100, qty: qty, disc: disc, base: base, other: other, vat: vat };
    });
    return { kode: kode, nilaiLain: nilaiLain, lines: lines, sum: sum };
  }

  // ---------- pemeriksaan ----------
  /* { stop: yang harus dibereskan sebelum XML bisa dibuat, info: yang sebaiknya dilihat lagi } */
  function check(order, settings) {
    var x = settings.tax || {};
    var f = order.efaktur || {};
    var c = calc(order);
    var stop = [];
    var info = [];
    var npwp = digits(x.npwp);
    var bNpwp = digits(f.buyerNpwp);
    var bNik = digits(f.buyerNik);
    var ok16 = function (s) {
      return s.length === 16 && !/^0+$/.test(s);
    };
    var date = f.date || (order.invoice && order.invoice.date) || U.todayISO();

    if (!x.isPkp) stop.push('Perusahaan ini belum ditandai PKP, jadi belum boleh menerbitkan faktur pajak.');
    if (!ok16(npwp)) stop.push('NPWP penjual belum 16 digit (Pengaturan).');
    if (!x.address) stop.push('Alamat pajak penjual belum diisi (Pengaturan).');
    if (digits(x.tku) && (!isTku(digits(x.tku)) || tku(npwp, x.tku).indexOf(npwp) !== 0)) stop.push('Kode tempat usaha penjual harus 6 digit, atau NITKU 22 digit yang diawali NPWP penjual (Pengaturan).');
    if (bNpwp ? !ok16(bNpwp) : !ok16(bNik)) stop.push('NPWP atau NIK pembeli belum 16 digit.');
    if (bNpwp && digits(f.buyerTku) && (!isTku(digits(f.buyerTku)) || tku(bNpwp, f.buyerTku).indexOf(bNpwp) !== 0)) stop.push('NITKU pembeli harus 22 digit yang diawali NPWP pembeli, atau 6 digit terakhirnya saja.');
    if (!String(f.buyerName || (order.customer && order.customer.name) || '').trim()) stop.push('Nama pembeli belum diisi.');
    if (!String(f.buyerAddress || '').trim()) stop.push('Alamat pembeli belum diisi.');
    if (!U.parseISO(date)) stop.push('Tanggal faktur tidak valid.');
    else if (date > U.todayISO()) info.push('Tanggal faktur lebih maju dari hari ini.');

    if (c.kode === '05') stop.push('Kode 05 (besaran tertentu) belum didukung untuk XML. Buat langsung di Coretax.');
    if (c.kode === '07' || c.kode === '08') {
      var max = c.kode === '07' ? 31 : 10;
      var cek = function (v, awalan, label) {
        var s = td(v, awalan);
        var n = s.indexOf(awalan) === 0 && /^\d{2}$/.test(s.slice(awalan.length)) ? parseInt(s.slice(awalan.length), 10) : 0;
        if (n < 1 || n > max) stop.push(label + ' untuk kode ' + c.kode + ' belum benar. Isi nomor 1 sampai ' + max + '.');
      };
      cek(f.addInfo, 'TD.005', 'Keterangan tambahan');
      cek(f.facility, 'TD.011', 'Cap fasilitas');
      if (f.docPeriod && !/^(0[1-9]|1[0-2])\d{4}$/.test(digits(f.docPeriod))) stop.push('Periode dokumen pendukung harus MMYYYY, mis. 122026.');
    } else {
      var t = U.calcTotals(order);
      if (Math.abs(c.sum.vat / 100 - t.ppn) > 1) stop.push('PPN faktur ' + U.fmtRp(c.sum.vat / 100) + ' berbeda dari PPN invoice ' + U.fmtRp(t.ppn) + '. Periksa persentase PPN dan kode transaksi.');
    }

    if (!c.lines.length) stop.push('Belum ada barang.');
    c.lines.forEach(function (l, i) {
      var it = l.it;
      var n = 'Barang ' + (i + 1) + (it.name ? ' (' + String(it.name).trim().slice(0, 40) + ')' : '') + ': ';
      var q = U.parseNum(it.qty);
      if (!nameOf(it)) stop.push(n + 'nama belum diisi.');
      if (l.price <= 0) stop.push(n + 'harga belum diisi.');
      if (q <= 0) stop.push(n + 'qty belum diisi.');
      else if (Math.abs(q * 100 - l.qty) > 1e-6) stop.push(n + 'qty paling banyak 2 angka di belakang koma.');
      if (codeOf(it, x).length !== 6) stop.push(n + 'kode barang/jasa harus 6 digit.');
      var un = unitOf(it);
      if (it.fpOpt === 'B' && !untukJasa(parseInt(un.code.slice(3), 10))) stop.push(n + 'satuan ' + unitName(un.code) + ' hanya untuk barang. Pilih satuan jasa, mis. Kegiatan.');
      if (un.tebak) info.push(n + 'satuan "' + (it.unit || 'kosong') + '" ditulis sebagai Lainnya. Ganti di tabel bila ada yang lebih cocok.');
    });
    return { stop: stop, info: info, calc: c };
  }

  // ---------- XML ----------
  function xesc(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
  /* 1500050 sen -> 15000.5 */
  function num(sen) {
    var r = Math.floor(sen / 100);
    var s = sen % 100;
    return r + (s ? '.' + String(s).padStart(2, '0').replace(/0$/, '') : '');
  }
  function build(order, settings) {
    var x = settings.tax || {};
    var f = order.efaktur || {};
    var r = check(order, settings);
    if (r.stop.length) throw new Error(r.stop[0]);
    var c = r.calc;
    var npwp = digits(x.npwp);
    var bNpwp = digits(f.buyerNpwp);
    var fasilitas = c.kode === '07' || c.kode === '08';
    var out = ['<?xml version="1.0" encoding="utf-8" ?>', '<TaxInvoiceBulk xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="TaxInvoice.xsd">'];
    var el = function (dalam, nama, isi) {
      var v = xesc(isi);
      out.push('\t'.repeat(dalam) + (v === '' ? '<' + nama + '/>' : '<' + nama + '>' + v + '</' + nama + '>'));
    };
    var baris = function (dalam, s) {
      out.push('\t'.repeat(dalam) + s);
    };
    el(1, 'TIN', npwp);
    baris(1, '<ListOfTaxInvoice>');
    baris(2, '<TaxInvoice>');
    el(3, 'TaxInvoiceDate', f.date || (order.invoice && order.invoice.date) || U.todayISO());
    el(3, 'TaxInvoiceOpt', 'Normal');
    el(3, 'TrxCode', c.kode);
    el(3, 'AddInfo', fasilitas ? td(f.addInfo, 'TD.005') : '');
    el(3, 'CustomDoc', fasilitas ? f.doc : '');
    el(3, 'CustomDocMonthYear', fasilitas ? digits(f.docPeriod) : '');
    el(3, 'RefDesc', f.ref || (order.invoice && order.invoice.no));
    el(3, 'FacilityStamp', fasilitas ? td(f.facility, 'TD.011') : '');
    el(3, 'SellerIDTKU', tku(npwp, x.tku));
    el(3, 'BuyerTin', bNpwp || '0000000000000000');
    el(3, 'BuyerDocument', bNpwp ? 'TIN' : 'National ID');
    el(3, 'BuyerCountry', 'IDN');
    el(3, 'BuyerDocumentNumber', bNpwp ? '' : digits(f.buyerNik));
    el(3, 'BuyerName', f.buyerName || order.customer.name);
    el(3, 'BuyerAdress', f.buyerAddress);
    el(3, 'BuyerEmail', f.buyerEmail);
    el(3, 'BuyerIDTKU', bNpwp ? tku(bNpwp, f.buyerTku) : '000000');
    baris(3, '<ListOfGoodService>');
    c.lines.forEach(function (l) {
      baris(4, '<GoodService>');
      el(5, 'Opt', l.it.fpOpt === 'B' ? 'B' : 'A');
      el(5, 'Code', codeOf(l.it, x));
      el(5, 'Name', nameOf(l.it));
      el(5, 'Unit', unitOf(l.it).code);
      el(5, 'Price', num(l.price));
      el(5, 'Qty', num(l.qty));
      el(5, 'TotalDiscount', num(l.disc));
      el(5, 'TaxBase', num(l.base));
      el(5, 'OtherTaxBase', num(l.other));
      el(5, 'VATRate', 12);
      el(5, 'VAT', num(l.vat));
      el(5, 'STLGRate', 0);
      el(5, 'STLG', 0);
      baris(4, '</GoodService>');
    });
    baris(3, '</ListOfGoodService>');
    baris(2, '</TaxInvoice>');
    baris(1, '</ListOfTaxInvoice>');
    out.push('</TaxInvoiceBulk>', '');
    return out.join('\n');
  }

  GNG.coretax = {
    UNITS: UNITS.map(function (n, i) {
      return { code: um(i + 1), name: n, jasa: untukJasa(i + 1), barang: i + 1 < 23 || i + 1 >= LAINNYA };
    }),
    unitOf: unitOf,
    unitName: unitName,
    codeOf: codeOf,
    calc: calc,
    check: check,
    build: build
  };
})();
