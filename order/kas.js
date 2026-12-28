/*
 * Gross Nusa Order — Payroll & Kas: aturan hitung dan laporan Excel.
 * Tampilan ada di keuangan.js. Penyimpanan ada di cloud.js (GNG.cloud.kas). Hak akses dijaga Aturan Firestore.
 *
 * Istilah: DPP = harga sebelum PPN; bruto = DPP + PPN; kas = uang yang benar-benar masuk/keluar
 * (bruto dikurangi PPh yang dipotong, dan dikurangi PPN bila dipungut pembeli).
 * Kas dihitung saat uang bergerak: kas masuk pada tanggal terima, pengeluaran pada tanggal dibayar.
 */
(function () {
  'use strict';
  var GNG = (window.GNG = window.GNG || {});
  var U = GNG.util;

  // laba: false = menggerakkan kas, tetapi bukan pendapatan/biaya
  var KATEGORI = [
    { k: 'jual', arah: 'in', l: 'Penjualan barang', laba: true },
    { k: 'jasa', arah: 'in', l: 'Penjualan jasa / proyek', laba: true },
    { k: 'lain-in', arah: 'in', l: 'Pendapatan lain', laba: true },
    { k: 'modal', arah: 'in', l: 'Setoran modal', laba: false },
    { k: 'pinjam', arah: 'in', l: 'Pinjaman masuk', laba: false },
    { k: 'bahan', arah: 'out', l: 'Bahan baku & material', laba: true },
    { k: 'subkon', arah: 'out', l: 'Jasa & subkon', laba: true },
    { k: 'gaji', arah: 'out', l: 'Gaji & upah', laba: true },
    { k: 'kirim', arah: 'out', l: 'Transport & pengiriman', laba: true },
    { k: 'ops', arah: 'out', l: 'Operasional & kantor', laba: true },
    { k: 'sewa', arah: 'out', l: 'Sewa', laba: true },
    { k: 'alat', arah: 'out', l: 'Alat & mesin', laba: true },
    { k: 'lain-out', arah: 'out', l: 'Lain-lain', laba: true },
    { k: 'pajak', arah: 'out', l: 'Setoran pajak', laba: false },
    { k: 'cicil', arah: 'out', l: 'Cicilan pinjaman', laba: false },
    { k: 'prive', arah: 'out', l: 'Pengambilan pemilik', laba: false }
  ];
  var PPH = [
    { k: '21', l: 'PPh 21 (gaji, upah, honor)', pct: 5 },
    { k: '22', l: 'PPh 22 (penjualan ke instansi)', pct: 1.5 },
    { k: '23', l: 'PPh 23 (jasa, sewa alat)', pct: 2 },
    { k: '4(2)', l: 'PPh 4 ayat 2 / final (konstruksi, sewa bangunan)', pct: 1.75 }
  ];
  var STATUS = {
    diajukan: { l: 'Menunggu persetujuan', tone: 'warn' },
    disetujui: { l: 'Disetujui, belum dibayar', tone: 'info' },
    dibayar: { l: 'Dibayar', tone: 'ok' },
    ditolak: { l: 'Ditolak', tone: 'danger' },
    diterima: { l: 'Diterima', tone: 'ok' },
    batal: { l: 'Batal', tone: '' }
  };
  function kategori(k) {
    return (
      KATEGORI.find(function (x) {
        return x.k === k;
      }) || { k: k, l: k || '-', laba: true }
    );
  }

  // ---------- hitungan ----------
  /* n: nominal yang diketik; mode: 'termasuk' | 'belum' | 'tanpa' PPN; pph: angka rupiah */
  function hitung(x) {
    var n = Math.round(Number(x.nominal) || 0);
    var p = x.mode === 'tanpa' ? 0 : Number(x.ppnPct) || 0;
    var dpp = x.mode === 'termasuk' ? Math.round((n * 100) / (100 + p)) : n;
    var ppn = x.mode === 'termasuk' ? n - dpp : Math.round((n * p) / 100);
    var pph = x.pphJenis ? Math.max(0, Math.round(x.pph != null && x.pph !== '' ? Number(x.pph) || 0 : (dpp * (Number(x.pphPct) || 0)) / 100)) : 0;
    var bruto = dpp + ppn;
    return { dpp: dpp, ppn: ppn, bruto: bruto, pph: pph, kas: bruto - pph - (x.wapu ? ppn : 0) };
  }
  /* Batas bayar: urgen 3 hari sejak diajukan, non urgen tanggal 20 bulan berikutnya. */
  function tempo(d) {
    if (d.arah !== 'out') return '';
    if (d.sifat === 'urgen') return U.addDays(d.tgl, 3);
    var m = /^(\d{4})-(\d{2})/.exec(d.tgl);
    if (!m) return '';
    var y = +m[1];
    var b = +m[2] + 1;
    if (b > 12) {
      b = 1;
      y++;
    }
    return y + '-' + String(b).padStart(2, '0') + '-20';
  }
  function tglKas(d) {
    if (d.status === 'diterima') return d.tgl;
    return d.status === 'dibayar' && d.bayar ? d.bayar.tgl : '';
  }
  /* Pengaruh ke laba (basis kas). PPN bukan biaya bila perusahaan PKP. PPh final mengurangi laba. */
  function efekLaba(d, pkp) {
    if (!kategori(d.kategori).laba) return 0;
    if (d.arah === 'in') return d.dpp - (d.pphJenis === '4(2)' ? d.pph : 0);
    return -(pkp ? d.dpp : d.bruto);
  }
  function periode(k, hari) {
    var t = hari || U.todayISO();
    if (k === 'y') return { a: t.slice(0, 4) + '-01-01', b: t };
    if (k === 'm') return { a: t.slice(0, 7) + '-01', b: t };
    var dow = (U.parseISO(t).getDay() + 6) % 7; // minggu dimulai Senin
    return { a: U.addDays(t, -dow), b: t };
  }
  function ringkas(list, a, b) {
    var r = { masuk: 0, keluar: 0, bersih: 0, n: 0 };
    list.forEach(function (d) {
      var t = tglKas(d);
      if (!t || t < a || t > b) return;
      r[d.arah === 'in' ? 'masuk' : 'keluar'] += d.kas;
      r.n++;
    });
    r.bersih = r.masuk - r.keluar;
    return r;
  }
  /* awal: { nominal, tgl } saldo awal; transaksi sebelum tanggal itu tidak dihitung lagi. */
  function saldo(list, awal, sampai) {
    awal = awal || {};
    return (Number(awal.nominal) || 0) + ringkas(list, awal.tgl || '0000', sampai).bersih;
  }

  // ---------- laporan Excel ----------
  var FONT = 'Arial';
  var RP = '#,##0;[Red]-#,##0;"-"';
  var TGL = 'dd/mm/yyyy';
  function xd(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  }
  function tglLokal(iso) {
    return iso ? U.toISO(new Date(iso)) : '';
  }
  /* o: { list, a, b, settings, awal } */
  async function excel(o) {
    var ExcelJS = await GNG.excel.load();
    var pkp = !!o.settings.tax.isPkp;
    var brand = 'FF' + GNG.company.brand.slice(1).toUpperCase();
    var garis = { style: 'thin', color: { argb: 'FFBFBFBF' } };
    var kotak = { top: garis, left: garis, bottom: garis, right: garis };
    var wb = new ExcelJS.Workbook();
    wb.creator = o.settings.company.name;
    wb.created = new Date();
    wb.calcProperties.fullCalcOnLoad = true;

    function sheet(nama, judul, lebar, landscape) {
      var ws = wb.addWorksheet(nama, {
        views: [{ showGridLines: false }],
        pageSetup: { paperSize: 9, orientation: landscape ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 } },
        headerFooter: { oddFooter: '&L' + o.settings.company.name.replace(/&/g, '&&') + '&RHalaman &P/&N' }
      });
      ws.columns = lebar.map(function (w) {
        return { width: w };
      });
      isi(ws, 'A1', o.settings.company.name, { bold: true, size: 14, color: brand, kotak: false });
      isi(ws, 'A2', judul, { bold: true, size: 12, kotak: false });
      isi(ws, 'A3', 'Periode ' + U.fmtDateID(o.a) + ' s.d. ' + U.fmtDateID(o.b) + '. Dalam rupiah, basis kas.', { size: 10, kotak: false });
      return ws;
    }
    function isi(ws, alamat, v, s) {
      s = s || {};
      var c = ws.getCell(alamat);
      c.value = v === undefined ? null : v;
      c.font = { name: FONT, size: s.size || 10, bold: !!s.bold, italic: !!s.italic, color: { argb: s.color || 'FF000000' } };
      c.alignment = { vertical: 'middle', horizontal: s.h, wrapText: !!s.wrap };
      if (s.fill) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: s.fill } };
      if (s.fmt) c.numFmt = s.fmt;
      if (s.kotak !== false) c.border = kotak;
      return c;
    }
    function kol(n) {
      return n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) + kol(((n - 1) % 26) + 1) : String.fromCharCode(64 + n);
    }
    function baris(ws, r, arr, s) {
      arr.forEach(function (v, i) {
        var st = typeof s === 'function' ? s(i, v) : s;
        isi(ws, kol(i + 1) + r, v, st);
      });
    }
    function kepala(ws, r, arr) {
      baris(ws, r, arr, { bold: true, color: 'FFFFFFFF', fill: brand, h: 'center', wrap: true });
      ws.getRow(r).height = 32;
    }
    function f(rumus, hasil) {
      return { formula: rumus, result: hasil };
    }
    function jumlah(arr, fn) {
      return arr.reduce(function (n, x) {
        return n + fn(x);
      }, 0);
    }

    var data = o.list
      .filter(function (d) {
        var t = tglKas(d);
        return t && t >= o.a && t <= o.b;
      })
      .sort(function (x, y) {
        return tglKas(x).localeCompare(tglKas(y)) || String(x.pengaju && x.pengaju.pada).localeCompare(String(y.pengaju && y.pengaju.pada));
      });
    // nama customer yang sama dengan huruf besar/kecil berbeda digabung
    var nama = {};
    function customer(d) {
      var s = String((d.arah === 'in' ? (kategori(d.kategori).laba ? d.pihak : '') : d.proyek) || '').replace(/\s+/g, ' ').trim();
      if (!s) return 'Umum';
      var k = s.toLowerCase();
      return (nama[k] = nama[k] || s);
    }
    var rows = data.map(function (d) {
      return { d: d, cust: customer(d), laba: efekLaba(d, pkp), kat: kategori(d.kategori).l };
    });
    function pph(d, j) {
      return d.pphJenis === j ? d.pph : 0;
    }
    function wapu(d) {
      return d.wapu ? d.ppn : 0;
    }

    var w1 = sheet('Laporan', 'LAPORAN KEUANGAN', [46, 19, 19, 19, 19]);
    var w2 = sheet('Per Customer', 'LABA PER CUSTOMER', [5, 34, 8, 17, 15, 14, 14, 14, 14, 17, 17, 17, 17, 10], true);
    var w3 = sheet('Transaksi', 'BUKU KAS', [5, 12, 9, 30, 38, 22, 26, 22, 16, 14, 16, 13, 13, 13, 13, 14, 16, 16, 17, 16, 26, 26, 12, 9], true);
    var w4 = sheet('Pajak', 'REKAP PAJAK PER BULAN', [14, 16, 16, 16, 17, 14, 14, 14, 14, 14, 14, 14, 14], true);
    var w5 = sheet('Belum Dibayar', 'PENGELUARAN BELUM DIBAYAR', [5, 12, 12, 11, 30, 40, 22, 17, 26, 24], true);
    var w6 = sheet('Catatan', 'CATATAN LAPORAN', [110]);

    // ----- Transaksi
    var R0 = 6;
    var RN = Math.max(R0, R0 + rows.length - 1);
    kepala(w3, 5, ['No', 'Tanggal kas', 'Arus', 'Customer / Penerima', 'Uraian', 'Kategori', 'Untuk customer', 'No. invoice / kuitansi', 'DPP', 'PPN', 'Harga bruto', 'PPh 21', 'PPh 22', 'PPh 23', 'PPh 4(2)', 'PPN dipungut pembeli', 'Kas masuk', 'Kas keluar', 'Saldo', 'Pengaruh laba', 'Dicatat / diajukan', 'Disetujui', 'Tanggal setuju', 'Lampiran']);
    var awal = saldo(o.list, o.awal, U.addDays(o.a, -1));
    isi(w3, 'P4', 'Saldo awal', { bold: true, h: 'right', kotak: false });
    isi(w3, 'S4', awal, { bold: true, fmt: RP });
    var jalan = awal;
    rows.forEach(function (x, i) {
      var d = x.d;
      var r = R0 + i;
      var masuk = d.arah === 'in';
      jalan += masuk ? d.kas : -d.kas;
      var net = 'K' + r + '-L' + r + '-M' + r + '-N' + r + '-O' + r + '-P' + r;
      baris(
        w3,
        r,
        [
          i + 1, xd(tglKas(d)), masuk ? 'Masuk' : 'Keluar', d.pihak, d.uraian, x.kat, x.cust, d.ref || '',
          d.dpp, d.ppn, f('I' + r + '+J' + r, d.bruto), pph(d, '21'), pph(d, '22'), pph(d, '23'), pph(d, '4(2)'), wapu(d),
          masuk ? f(net, d.kas) : 0, masuk ? 0 : f(net, d.kas),
          f('S' + (i ? r - 1 : 4) + '+Q' + r + '-R' + r, jalan), x.laba,
          (d.pengaju && d.pengaju.oleh) || '', (d.putusan && d.putusan.oleh) || '', d.putusan ? xd(tglLokal(d.putusan.pada)) : null,
          (d.bukti || []).length + ((d.bayar && d.bayar.bukti) || []).length
        ],
        function (c) {
          return { fmt: c === 1 || c === 22 ? TGL : c >= 8 && c <= 19 ? RP : undefined, wrap: c >= 3 && c <= 7, h: c === 0 || c === 23 ? 'center' : undefined };
        }
      );
    });
    if (!rows.length) isi(w3, 'A' + R0, 'Tidak ada transaksi di periode ini.', { kotak: false, italic: true });
    var RT = RN + 1;
    var kolJumlah = { 9: 'dpp', 10: 'ppn', 11: 'bruto' };
    for (var c = 1; c <= 24; c++) {
      var L = kol(c);
      var hasil = 0;
      if (c >= 9 && c <= 18) {
        hasil = jumlah(rows, function (x) {
          var d = x.d;
          if (kolJumlah[c]) return d[kolJumlah[c]];
          if (c >= 12 && c <= 15) return pph(d, ['21', '22', '23', '4(2)'][c - 12]);
          if (c === 16) return wapu(d);
          return (c === 17) === (d.arah === 'in') ? d.kas : 0;
        });
      } else if (c === 20) {
        hasil = jumlah(rows, function (x) {
          return x.laba;
        });
      }
      // DPP, PPN, dan bruto mencampur masuk dan keluar, jadi hanya kolom kas dan laba yang dijumlah
      var pakai = c === 17 || c === 18 || c === 20;
      isi(w3, L + RT, c === 4 ? 'JUMLAH' : pakai ? f('SUM(' + L + R0 + ':' + L + RN + ')', hasil) : c === 19 ? f('S4+Q' + RT + '-R' + RT, jalan) : null, { bold: true, fmt: RP, fill: 'FFEDEEF4' });
    }
    w3.views = [{ state: 'frozen', ySplit: 5, xSplit: 4, showGridLines: false }];
    w3.autoFilter = 'A5:X' + RN;
    // 24 kolom terlalu kecil untuk satu lembar A4: dicetak dua lembar ke samping
    w3.pageSetup.fitToWidth = 2;
    w3.pageSetup.printTitlesRow = '5:5';
    w3.pageSetup.printTitlesColumn = 'A:D';
    function rg(L) {
      return 'Transaksi!$' + L + '$' + R0 + ':$' + L + '$' + RN;
    }
    /* SUMIFS atas kolom L dengan syarat [kolom, sel/teks] */
    function sif(L, syarat) {
      return 'SUMIFS(' + rg(L) + ',' + syarat.map(function (s) { return rg(s[0]) + ',' + s[1]; }).join(',') + ')';
    }

    // ----- Per Customer
    kepala(w2, 5, ['No', 'Customer', 'Trans-aksi', 'Harga bruto', 'Pajak PPN', 'PPh 21', 'PPh 22', 'PPh 23', 'PPh 4(2)', 'DPP', 'Kas diterima', 'Biaya', 'Profit', 'Margin']);
    var grup = {};
    rows.forEach(function (x) {
      (grup[x.cust] = grup[x.cust] || []).push(x);
    });
    var custs = Object.keys(grup).sort(function (a, b) {
      if ((a === 'Umum') !== (b === 'Umum')) return a === 'Umum' ? 1 : -1;
      return jumlah(grup[b], function (x) { return x.laba; }) - jumlah(grup[a], function (x) { return x.laba; });
    });
    var MAS = ['C', '"Masuk"'];
    // penjualan saja: setoran modal dan pinjaman tidak dihitung sebagai harga jual
    function jualan(x) {
      return x.d.arah === 'in' && kategori(x.d.kategori).laba;
    }
    custs.forEach(function (n, i) {
      var r = 6 + i;
      var g = grup[n];
      var umum = n === 'Umum';
      var masuk = g.filter(jualan);
      var sy = [['G', '$B' + r], MAS];
      var v = function (L, fn) {
        return umum ? 0 : f(sif(L, sy), jumlah(masuk, function (x) { return fn(x.d); }));
      };
      var biaya = -jumlah(g, function (x) { return x.d.arah === 'out' ? x.laba : 0; });
      var laba = jumlah(g, function (x) { return x.laba; });
      var dpp = jumlah(masuk, function (x) { return x.d.dpp; });
      baris(
        w2,
        r,
        [
          i + 1, n, g.length, v('K', function (d) { return d.bruto; }), v('J', function (d) { return d.ppn; }),
          v('L', function (d) { return pph(d, '21'); }), v('M', function (d) { return pph(d, '22'); }), v('N', function (d) { return pph(d, '23'); }), v('O', function (d) { return pph(d, '4(2)'); }),
          v('I', function (d) { return d.dpp; }), v('Q', function (d) { return d.kas; }),
          f('-' + sif('T', [['G', '$B' + r], ['C', '"Keluar"']]), biaya), f(sif('T', [['G', '$B' + r]]), laba),
          f('IF(J' + r + '=0,"",M' + r + '/J' + r + ')', umum || !dpp ? '' : laba / dpp)
        ],
        function (c) {
          return { fmt: c === 13 ? '0.0%' : c >= 3 ? RP : undefined, h: c === 0 || c === 2 ? 'center' : undefined, wrap: c === 1 };
        }
      );
    });
    var cT = 6 + Math.max(1, custs.length);
    for (var k = 1; k <= 14; k++) {
      var kk = kol(k);
      isi(w2, kk + cT, k === 2 ? 'JUMLAH' : k === 3 || (k >= 4 && k <= 13) ? f('SUM(' + kk + '6:' + kk + (cT - 1) + ')', jumlah(custs, function (n) {
        var cell = w2.getCell(kk + (6 + custs.indexOf(n))).value;
        return cell && typeof cell === 'object' ? cell.result || 0 : cell || 0; // ExcelJS membuang hasil 0
      })) : null, { bold: true, fill: 'FFEDEEF4', fmt: k >= 4 ? RP : undefined, h: k === 3 ? 'center' : undefined });
    }
    isi(w2, 'A' + (cT + 2), 'Biaya masuk ke customer bila kolom "Untuk customer" diisi saat pengajuan. Biaya lain masuk ke baris Umum.', { kotak: false, italic: true });
    w2.views = [{ state: 'frozen', ySplit: 5, showGridLines: false }];

    // ----- Laporan
    var acuan = o.b;
    kepala(w1, 5, ['ARUS KAS', 'Minggu berjalan (WTD)', 'Bulan berjalan (MTD)', 'Tahun berjalan (YTD)', 'Periode laporan']);
    var per = ['w', 'm', 'y'].map(function (p) {
      return periode(p, acuan);
    });
    per.push({ a: o.a, b: o.b });
    var ks = per.map(function (p) {
      return Object.assign({ awal: saldo(o.list, o.awal, U.addDays(p.a, -1)) }, ringkas(o.list, p.a, p.b));
    });
    var brs = [['Saldo awal', 'awal'], ['Kas masuk', 'masuk'], ['Kas keluar', 'keluar']];
    brs.forEach(function (b, i) {
      baris(w1, 6 + i, [b[0]].concat(ks.map(function (x, j) {
        if (j === 3 && i) return f('Transaksi!' + (i === 1 ? 'Q' : 'R') + RT, x[b[1]]);
        return x[b[1]];
      })), function (c) { return c ? { fmt: RP } : {}; });
    });
    baris(w1, 9, ['Arus kas bersih'].concat(ks.map(function (x, j) { return f(kol(j + 2) + '7-' + kol(j + 2) + '8', x.bersih); })), function (c) { return { bold: true, fmt: c ? RP : undefined }; });
    baris(w1, 10, ['Saldo akhir'].concat(ks.map(function (x, j) { return f(kol(j + 2) + '6+' + kol(j + 2) + '9', x.awal + x.bersih); })), function (c) { return { bold: true, fmt: c ? RP : undefined, fill: 'FFEDEEF4' }; });
    isi(w1, 'A11', 'WTD, MTD, dan YTD dihitung sampai ' + U.fmtDateID(acuan) + '.', { kotak: false, italic: true, size: 9 });

    var r = 13;
    kepala(w1, r, ['LABA RUGI (BASIS KAS)', 'Jumlah']);
    r++;
    function blok(arah, judul) {
      var tanda = arah === 'in' ? '' : '-';
      var a = r;
      KATEGORI.filter(function (x) {
        return x.arah === arah && x.laba;
      }).forEach(function (x) {
        var n = jumlah(rows, function (y) { return y.d.kategori === x.k ? y.laba : 0; });
        baris(w1, r, [x.l, f(tanda + sif('T', [['F', '$A' + r]]), arah === 'in' ? n : -n)], function (c) { return c ? { fmt: RP } : {}; });
        r++;
      });
      var t = jumlah(rows, function (y) { return y.d.arah === arah ? y.laba : 0; });
      baris(w1, r, [judul, f('SUM(B' + a + ':B' + (r - 1) + ')', arah === 'in' ? t : -t)], function (c) { return { bold: true, fmt: c ? RP : undefined }; });
      return r++;
    }
    var rIn = blok('in', 'Jumlah pendapatan');
    var rOut = blok('out', 'Jumlah biaya');
    var labaT = jumlah(rows, function (x) { return x.laba; });
    var inT = jumlah(rows, function (x) { return x.d.arah === 'in' ? x.laba : 0; });
    baris(w1, r, ['PROFIT', f('B' + rIn + '-B' + rOut, labaT)], function (c) { return { bold: true, fmt: c ? RP : undefined, fill: 'FFEDEEF4' }; });
    r++;
    baris(w1, r, ['Margin', f('IF(B' + rIn + '=0,"",B' + (r - 1) + '/B' + rIn + ')', inT ? labaT / inT : '')], function (c) { return c ? { fmt: '0.0%' } : {}; });
    r += 2;

    var KEL = ['C', '"Keluar"'];
    kepala(w1, r, ['PAJAK', 'Jumlah']);
    r++;
    var pj = r;
    function tot(arah, fn) {
      return jumlah(rows, function (x) { return x.d.arah === arah ? fn(x.d) : 0; });
    }
    var P = function (j) { return function (d) { return pph(d, j); }; };
    [
      ['PPN keluaran (penjualan)', sif('J', [MAS]), tot('in', function (d) { return d.ppn; })],
      ['PPN keluaran dipungut pembeli', sif('P', [MAS]), tot('in', wapu)],
      ['PPN masukan (pembelian)', sif('J', [KEL]), tot('out', function (d) { return d.ppn; })],
      ['PPN kurang (lebih) bayar', 'B' + pj + '-B' + (pj + 1) + '-B' + (pj + 2), tot('in', function (d) { return d.ppn - wapu(d); }) - tot('out', function (d) { return d.ppn; })],
      ['PPh 21 dipotong customer', sif('L', [MAS]), tot('in', P('21'))],
      ['PPh 22 dipotong customer', sif('M', [MAS]), tot('in', P('22'))],
      ['PPh 23 dipotong customer', sif('N', [MAS]), tot('in', P('23'))],
      ['PPh 4(2) dipotong customer', sif('O', [MAS]), tot('in', P('4(2)'))],
      ['PPh 21 yang perusahaan potong, wajib disetor', sif('L', [KEL]), tot('out', P('21'))],
      ['PPh 22 yang perusahaan potong, wajib disetor', sif('M', [KEL]), tot('out', P('22'))],
      ['PPh 23 yang perusahaan potong, wajib disetor', sif('N', [KEL]), tot('out', P('23'))],
      ['PPh 4(2) yang perusahaan potong, wajib disetor', sif('O', [KEL]), tot('out', P('4(2)'))]
    ].forEach(function (x, i) {
      baris(w1, r, [x[0], f(x[1], x[2])], function (c) { return { bold: i === 3, fmt: c ? RP : undefined }; });
      r++;
    });
    r += 1;
    isi(w1, 'A' + r, 'Dibuat oleh,', { kotak: false });
    isi(w1, 'D' + r, 'Disetujui oleh,', { kotak: false });
    isi(w1, 'A' + (r + 4), '( ' + ((GNG.app && GNG.app.state.user && GNG.app.state.user.email) || '                    ') + ' )', { kotak: false });
    isi(w1, 'D' + (r + 4), '( ' + (o.settings.company.directorName || '                    ') + ' )', { kotak: false });
    isi(w1, 'A' + (r + 5), 'Admin Finance', { kotak: false });
    isi(w1, 'D' + (r + 5), U.titleCase(o.settings.company.directorTitle || 'Direktur'), { kotak: false });

    // ----- Pajak per bulan
    kepala(w4, 5, ['Bulan', 'PPN keluaran', 'PPN dipungut pembeli', 'PPN masukan', 'PPN kurang (lebih) bayar', 'PPh 21 dipotong customer', 'PPh 22 dipotong customer', 'PPh 23 dipotong customer', 'PPh 4(2) dipotong customer', 'PPh 21 wajib disetor', 'PPh 22 wajib disetor', 'PPh 23 wajib disetor', 'PPh 4(2) wajib disetor']);
    w4.getRow(5).height = 46;
    var bulan = [];
    for (var y = +o.a.slice(0, 4), m = +o.a.slice(5, 7); y * 100 + m <= +o.b.slice(0, 4) * 100 + +o.b.slice(5, 7); m === 12 ? ((m = 1), y++) : m++) bulan.push([y, m]);
    bulan.forEach(function (ym, i) {
      var r = 6 + i;
      var kunci = ym[0] + '-' + String(ym[1]).padStart(2, '0');
      var rw = rows.filter(function (x) { return tglKas(x.d).slice(0, 7) === kunci; });
      var syT = [['B', '">="&$A' + r], ['B', '"<"&EDATE($A' + r + ',1)']];
      var g = function (L, arah, fn) {
        return f(sif(L, syT.concat([arah === 'in' ? MAS : KEL])), jumlah(rw, function (x) { return x.d.arah === arah ? fn(x.d) : 0; }));
      };
      var ppn = function (d) { return d.ppn; };
      var a = g('J', 'in', ppn);
      var b = g('P', 'in', wapu);
      var c = g('J', 'out', ppn);
      baris(w4, r, [new Date(Date.UTC(ym[0], ym[1] - 1, 1)), a, b, c, f('B' + r + '-C' + r + '-D' + r, a.result - b.result - c.result)].concat(
        [['L', '21'], ['M', '22'], ['N', '23'], ['O', '4(2)']].map(function (z) { return g(z[0], 'in', P(z[1])); }),
        [['L', '21'], ['M', '22'], ['N', '23'], ['O', '4(2)']].map(function (z) { return g(z[0], 'out', P(z[1])); })
      ), function (c) { return { fmt: c ? RP : 'mmm yyyy', bold: c === 4, h: c ? undefined : 'left' }; });
    });
    var pT = 6 + bulan.length;
    for (var q = 1; q <= 13; q++) {
      var ql = kol(q);
      var sm = 0;
      for (var z = 6; z < pT; z++) sm += q > 1 ? w4.getCell(ql + z).value.result || 0 : 0;
      isi(w4, ql + pT, q === 1 ? 'JUMLAH' : f('SUM(' + ql + '6:' + ql + (pT - 1) + ')', sm), { bold: true, fmt: RP, fill: 'FFEDEEF4' });
    }
    w4.views = [{ state: 'frozen', ySplit: 5, xSplit: 1, showGridLines: false }];

    // ----- Belum dibayar (keadaan saat laporan dibuat)
    isi(w5, 'A3', 'Keadaan per ' + U.fmtDateID(U.todayISO()) + '. Tidak bergantung pada periode laporan.', { kotak: false });
    kepala(w5, 5, ['No', 'Diajukan', 'Batas bayar', 'Sifat', 'Penerima', 'Uraian', 'Kategori', 'Nilai dibayar', 'Status', 'Diajukan oleh']);
    var utang = o.list
      .filter(function (d) { return d.arah === 'out' && (d.status === 'diajukan' || d.status === 'disetujui'); })
      .sort(function (a, b) { return tempo(a).localeCompare(tempo(b)); });
    utang.forEach(function (d, i) {
      var telat = tempo(d) < U.todayISO();
      baris(w5, 6 + i, [i + 1, xd(d.tgl), xd(tempo(d)), d.sifat === 'urgen' ? 'Urgen' : 'Non urgen', d.pihak, d.uraian, kategori(d.kategori).l, d.kas, STATUS[d.status].l + (telat ? ' (lewat batas)' : ''), (d.pengaju && d.pengaju.oleh) || ''], function (c) {
        return { fmt: c === 1 || c === 2 ? TGL : c === 7 ? RP : undefined, wrap: c >= 4, color: telat && c === 2 ? 'FFB42318' : undefined };
      });
    });
    var uT = 6 + Math.max(1, utang.length);
    if (!utang.length) isi(w5, 'A6', 'Tidak ada.', { kotak: false, italic: true });
    isi(w5, 'G' + uT, 'JUMLAH', { bold: true, fill: 'FFEDEEF4' });
    isi(w5, 'H' + uT, f('SUM(H6:H' + (uT - 1) + ')', jumlah(utang, function (d) { return d.kas; })), { bold: true, fmt: RP, fill: 'FFEDEEF4' });

    // ----- Catatan
    [
      'Dibuat ' + U.fmtDateID(U.todayISO()) + ' dari menu Payroll & Kas, Gross Nusa Order versi ' + GNG.config.APP_VERSION + '.',
      'Basis kas: penjualan dicatat pada tanggal uang diterima, pengeluaran pada tanggal dibayar. Piutang dan utang belum masuk laba.',
      'Harga bruto = DPP + PPN. Kas = harga bruto dikurangi PPh yang dipotong, dan dikurangi PPN bila PPN dipungut pembeli.',
      pkp ? 'Perusahaan PKP: PPN pembelian tidak dihitung sebagai biaya. Pastikan faktur pajaknya memang bisa dikreditkan.' : 'Perusahaan belum PKP: PPN pembelian ikut dihitung sebagai biaya.',
      'PPh 21, 22, dan 23 yang dipotong customer tidak mengurangi profit karena menjadi kredit pajak. PPh 4 ayat 2 (final) mengurangi profit.',
      'Setoran modal, pinjaman, cicilan, setoran pajak, dan pengambilan pemilik menggerakkan kas, tetapi tidak masuk laba rugi.',
      'Pembelian alat dan mesin langsung menjadi biaya penuh, tanpa penyusutan.',
      'Profit di sini sebelum PPh Badan. Laporan untuk SPT perlu diperiksa akuntan atau konsultan pajak.'
    ].forEach(function (t, i) {
      isi(w6, 'A' + (5 + i), i + 1 + '. ' + t, { kotak: false, wrap: true });
      w6.getRow(5 + i).height = t.length > 105 ? 28 : 16;
    });

    var buf = await wb.xlsx.writeBuffer();
    return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  GNG.kas = {
    KATEGORI: KATEGORI, PPH: PPH, STATUS: STATUS, kategori: kategori, hitung: hitung, tempo: tempo, tglKas: tglKas,
    efekLaba: efekLaba, periode: periode, ringkas: ringkas, saldo: saldo, tglLokal: tglLokal, excel: excel
  };
})();
