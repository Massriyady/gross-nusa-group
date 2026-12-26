/* Gross Nusa Order — draf e-Faktur, lampiran legalitas, dan kop surat otomatis. */
(function () {
  'use strict';
  var GNG = window.GNG;
  var C = GNG.config;
  function U() {
    return GNG.util;
  }
  function e(s) {
    return GNG.util.esc(s);
  }

  // ---------- hitungan faktur ----------
  function digits(s) {
    return String(s || '').replace(/\D/g, '');
  }
  function fakturCalc(order) {
    var u = U();
    var t = u.calcTotals(order);
    var f = order.efaktur || {};
    var kode = f.kode || (t.ppnPct === 12 ? '01' : '04');
    var nilaiLain = kode === '04';
    var dpp = nilaiLain ? Math.round((t.dpp * 11) / 12) : t.dpp;
    var ppn = Math.round(((nilaiLain ? (t.dpp * 11) / 12 : t.dpp) * 12) / 100);
    var dipungut = kode !== '07' && kode !== '08';
    return { t: t, kode: kode, nilaiLain: nilaiLain, dpp: dpp, ppn: ppn, dipungut: dipungut, beda: dipungut && Math.abs(ppn - t.ppn) > 1 };
  }
  /* Hal yang perlu dibereskan sebelum data disalin ke Coretax. */
  function fakturIssues(order, settings) {
    var x = settings.tax || {};
    var f = order.efaktur || {};
    var c = fakturCalc(order);
    var out = [];
    if (!x.isPkp) out.push('Perusahaan ini belum ditandai PKP, jadi belum boleh menerbitkan faktur pajak.');
    if (digits(x.npwp).length !== 16) out.push('NPWP penjual belum 16 digit (Pengaturan).');
    if (!x.address) out.push('Alamat pajak penjual belum diisi (Pengaturan).');
    if (digits(f.buyerNpwp).length !== 16 && digits(f.buyerNik).length !== 16) out.push('NPWP atau NIK pembeli belum 16 digit.');
    if (!f.buyerAddress) out.push('Alamat pembeli belum diisi.');
    if (c.beda) out.push('PPN faktur ' + U().fmtRp(c.ppn) + ' berbeda dari PPN invoice ' + U().fmtRp(c.t.ppn) + '. Periksa persentase PPN dan kode transaksi.');
    return out;
  }
  function rp(n) {
    var p = (Math.round((Number(n) || 0) * 100) / 100).toFixed(2).split('.');
    return p[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + p[1];
  }

  function page(cls, inner) {
    return '<div class="doc-page ' + cls + '">' + inner + '</div>';
  }

  function renderEfaktur(ctx) {
    var u = U();
    var o = ctx.order;
    var f = o.efaktur || {};
    var x = ctx.settings.tax || {};
    var c = fakturCalc(o);
    var date = f.date || (o.invoice && o.invoice.date) || u.todayISO();
    var kosong = '<i class="fp-k">belum diisi</i>';
    var v = function (s) {
      return s ? e(s) : kosong;
    };
    var rows = ctx.items
      .map(function (it, i) {
        var line = u.lineTotal(it);
        return (
          '<tr><td class="ctr">' + (i + 1) + '</td><td class="ctr">' + e(x.goodsCode || '000000') + '</td>' +
          '<td>' + e([it.name, it.desc].filter(function (s) { return s && s !== '-'; }).join(' ')) +
          '<br>Rp ' + rp(u.parseMoney(it.price)) + ' x ' + rp(u.parseNum(it.qty)) + ' ' + e(it.unit) +
          '<br>Potongan Harga = Rp ' + rp((line * c.t.discPct) / 100) + '<br>PPnBM (0,00%) = Rp 0,00</td>' +
          '<td class="r">' + rp(line) + '</td></tr>'
        );
      })
      .join('');
    var sum = function (l, n) {
      return '<tr><td colspan="3">' + l + '</td><td class="r">' + n + '</td></tr>';
    };
    return page(
      'd-fp',
      '<div class="fp-wm" aria-hidden="true"><span>DRAF</span></div>' +
        '<div class="fp-note"><b>DRAF INTERNAL, BUKAN FAKTUR PAJAK.</b> Untuk pemeriksaan data sebelum input di Coretax DJP. Tidak dapat dikreditkan.</div>' +
        '<div class="fp-box"><div class="fp-title">Draf Faktur Pajak</div>' +
        '<div class="fp-row">Kode Transaksi: <b>' + e(c.kode) + '</b>. Nomor Seri Faktur Pajak: diterbitkan oleh Coretax DJP</div>' +
        '<div class="fp-row">Pengusaha Kena Pajak:</div>' +
        '<div class="fp-row">Nama : ' + v(x.name) + '<br>Alamat : ' + v(x.address) + '<br>NPWP : ' + v(digits(x.npwp)) + '</div>' +
        '<div class="fp-row">Pembeli Barang Kena Pajak/Penerima Jasa Kena Pajak:</div>' +
        '<div class="fp-row">Nama : ' + v(f.buyerName || ctx.customer) + '<br>Alamat : ' + v(f.buyerAddress) + '<br>NPWP : ' + (f.buyerNpwp ? e(digits(f.buyerNpwp)) : f.buyerNik ? '-' : kosong) +
        '<br>NIK : ' + e(digits(f.buyerNik) || '-') + '<br>Email : ' + e(f.buyerEmail || '-') + '</div>' +
        '<table><colgroup><col style="width:7%"><col style="width:11%"><col style="width:55%"><col style="width:27%"></colgroup>' +
        '<thead><tr><th>No.</th><th>Kode Barang/ Jasa</th><th>Nama Barang Kena Pajak / Jasa Kena Pajak</th><th>Harga Jual / Penggantian / Uang Muka / Termin (Rp)</th></tr></thead>' +
        '<tbody>' + (rows || '<tr><td colspan="4" class="ctr">Belum ada barang</td></tr>') +
        sum('Harga Jual / Penggantian / Uang Muka / Termin', rp(c.t.subtotal)) +
        sum('Dikurangi Potongan Harga', c.t.discount ? rp(c.t.discount) : '') +
        sum('Dikurangi Uang Muka yang telah diterima', '') +
        sum('Dasar Pengenaan Pajak' + (c.nilaiLain ? ' (nilai lain 11/12)' : ''), rp(c.dpp)) +
        sum('Jumlah PPN (Pajak Pertambahan Nilai)' + (c.kode === '07' ? ', tidak dipungut' : c.kode === '08' ? ', dibebaskan' : ''), rp(c.ppn)) +
        sum('Jumlah PPnBM (Pajak Penjualan atas Barang Mewah)', '0,00') +
        '</tbody></table>' +
        '<div class="fp-sign"><div>' + e(x.city) + ', ' + e(u.fmtDateID(date)) + '</div><div class="fp-sp">Belum ditandatangani.<br>Tanda tangan elektronik dilakukan di Coretax.</div><div>' + v(x.signer) + '</div></div>' +
        '<div class="fp-ref">(Referensi: ' + e(f.ref || (o.invoice && o.invoice.no) || '-') + ')</div></div>'
    );
  }

  // ---------- legalitas ----------
  var LABEL = { nib: 'Nomor Induk Berusaha (NIB)', pkp: 'Surat Pengukuhan Pengusaha Kena Pajak', npwp: 'Nomor Pokok Wajib Pajak (NPWP)' };
  function pages(k) {
    return ((GNG.legal && GNG.legal[k] && GNG.legal[k].pages) || []).filter(function (p) {
      return /^data:image\//.test(p);
    });
  }
  function cap(k) {
    var no = GNG.legal && GNG.legal[k] && GNG.legal[k].no;
    return '<b>' + LABEL[k] + '</b>' + (no ? '<br>No. ' + e(no) : '');
  }
  function kosong(k) {
    return '<div class="lg-kosong"><b>' + LABEL[k] + '</b><br>Dokumen belum diunggah</div>';
  }
  function renderLegal(k) {
    return function (ctx) {
      var list = pages(k);
      if (!list.length) return page('d-lg', '<div class="lg-h">' + e(ctx.company.name) + '</div>' + kosong(k));
      return list
        .map(function (p, i) {
          return page('d-lg', '<div class="lg-h">' + e(ctx.company.name) + '<span>' + cap(k) + (list.length > 1 ? ' (lembar ' + (i + 1) + ' dari ' + list.length + ')' : '') + '</span></div><img src="' + e(p) + '" alt="">');
        })
        .join('');
    };
  }
  function renderSheet(ctx) {
    var cell = function (k) {
      var p = pages(k)[0];
      return '<figure class="lg-' + k + '">' + (p ? '<img src="' + e(p) + '" alt=""><figcaption>' + cap(k) + '</figcaption>' : kosong(k)) + '</figure>';
    };
    return page(
      'd-lg satu',
      '<div class="d-kop"><img src="' + e(ctx.company.letterhead || C.DEFAULT_LETTERHEAD) + '" alt=""></div><div class="d-title">DOKUMEN LEGALITAS PERUSAHAAN</div><div class="lg-grid">' + cell('nib') + cell('pkp') + cell('npwp') + '</div>'
    );
  }

  Object.assign(GNG.docs.RENDER, { efaktur: renderEfaktur, nib: renderLegal('nib'), pkp: renderLegal('pkp'), npwp: renderLegal('npwp'), legal: renderSheet });
  GNG.lampiran = { LABEL: LABEL, pages: pages, fakturCalc: fakturCalc, fakturIssues: fakturIssues };

  // ---------- unggah: gambar atau PDF menjadi daftar halaman JPEG ----------
  function loadImg(src) {
    return new Promise(function (res, rej) {
      var im = new Image();
      im.onload = function () {
        res(im);
      };
      im.onerror = function () {
        rej(new Error('Gambar tidak bisa dibaca.'));
      };
      im.src = src;
    });
  }
  function toJpeg(src, w, h, max) {
    var s = Math.min(1, max / Math.max(w, h));
    var cv = document.createElement('canvas');
    cv.width = Math.round(w * s);
    cv.height = Math.round(h * s);
    var g = cv.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, cv.width, cv.height);
    g.drawImage(src, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.86);
  }
  var pdfjs = null;
  function loadPdfjs() {
    if (!pdfjs) {
      pdfjs = new Promise(function (res, rej) {
        var s = document.createElement('script');
        s.src = C.PDFJS_URL;
        s.onload = function () {
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = C.PDFJS_WORKER;
          res(window.pdfjsLib);
        };
        s.onerror = function () {
          pdfjs = null;
          rej(new Error('Pembaca PDF butuh internet. Unggah sebagai gambar JPG/PNG.'));
        };
        document.head.appendChild(s);
      });
    }
    return pdfjs;
  }
  GNG.lampiran.filesToPages = async function (files) {
    var out = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
        var lib = await loadPdfjs();
        var pdf = await lib.getDocument({ data: await U().readFileAs(f, 'buffer') }).promise;
        for (var n = 1; n <= Math.min(pdf.numPages, 6); n++) {
          var pg = await pdf.getPage(n);
          var vp = pg.getViewport({ scale: 2 });
          var cv = document.createElement('canvas');
          cv.width = vp.width;
          cv.height = vp.height;
          await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
          out.push(toJpeg(cv, cv.width, cv.height, 1700));
        }
      } else {
        var im = await loadImg(await U().readFileAs(f, 'dataurl'));
        out.push(toJpeg(im, im.naturalWidth, im.naturalHeight, 1700));
      }
    }
    return out;
  };

  // ---------- kop surat otomatis (perusahaan yang belum punya gambar kop) ----------
  function wrapFont(g, text, max, size, weight) {
    do {
      g.font = weight + ' ' + size + 'px Arial, sans-serif';
      size -= 2;
    } while (g.measureText(text).width > max && size > 20);
  }
  GNG.kop = {
    refresh: async function (settings) {
      var co = GNG.company;
      var s = settings.company;
      if (co.kop && !s.logo) {
        C.DEFAULT_LETTERHEAD = co.kop;
        return;
      }
      var logo = null;
      try {
        logo = await loadImg(s.logo || co.logo);
      } catch (err) {
        logo = null; // logo menyusul: pakai inisial
      }
      var cv = document.createElement('canvas');
      cv.width = 2000;
      cv.height = 507;
      var g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 2000, 507);
      if (logo) {
        var k = Math.min(420 / logo.naturalWidth, 420 / logo.naturalHeight);
        g.drawImage(logo, 290 - (logo.naturalWidth * k) / 2, 253 - (logo.naturalHeight * k) / 2, logo.naturalWidth * k, logo.naturalHeight * k);
      } else {
        g.lineWidth = 34;
        g.strokeStyle = co.brand;
        g.beginPath();
        g.arc(290, 253, 180, 0, 7);
        g.stroke();
        g.fillStyle = co.brand;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = '900 170px Arial, sans-serif';
        g.fillText(co.huruf, 290, 262);
      }
      g.textAlign = 'left';
      g.textBaseline = 'alphabetic';
      g.fillStyle = co.brand;
      g.fillRect(545, 45, 16, 417);
      wrapFont(g, s.name, 1360, 112, '900');
      g.fillText(s.name, 610, 185);
      wrapFont(g, s.tagline || '', 1360, 62, '700');
      g.fillText(s.tagline || '', 610, 268);
      var info = [s.address, [s.phone, s.email].filter(Boolean).join('   ')].filter(Boolean);
      info.forEach(function (t, i) {
        wrapFont(g, t, 1360, 40, '700');
        g.fillText(t, 610, 345 + i * 56);
      });
      C.DEFAULT_LETTERHEAD = cv.toDataURL('image/png');
    }
  };
})();
