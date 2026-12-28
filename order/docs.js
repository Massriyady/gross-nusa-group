/*
 * Gross Nusa Order — tampilan dokumen siap cetak: A4, Arial 12, dibagi per halaman
 * dengan nomor 1/4, 2/4, dst. Ekspor Excel punya tata letaknya sendiri di excel.js.
 */
(function () {
  'use strict';
  var GNG = (window.GNG = window.GNG || {});

  // Lebar kolom A..G pada Excel asli (satuan karakter Excel), dipakai excel.js
  var COLS = [25.82, 1.63, 30.27, 27.27, 21.73, 2.73, 40.18];
  var COLS_BAST = [28.09, 1.63, 32.27, 27.27, 21.73, 2.73, 40.18];

  var HEADS = {
    quote: ['Item', 'Description', 'Qty', 'Price', 'Line Total'],
    invoice: ['Item', 'Description', 'Qty', 'Price', 'Line Total'],
    do: ['Item', 'Description', 'Qty', 'Goods delivered?', 'Please Check'],
    bast: ['Item', 'Deskripsi', 'Qty', 'Barang terkirim?', 'Kondisi barang?']
  };

  function U() {
    return GNG.util;
  }
  function e(s) {
    return GNG.util.esc(s);
  }
  function colgroup(cols) {
    var sum = cols.reduce(function (a, b) {
      return a + b;
    }, 0);
    return (
      '<colgroup>' +
      cols
        .map(function (c) {
          return '<col style="width:' + ((c / sum) * 100).toFixed(3) + '%">';
        })
        .join('') +
      '</colgroup>'
    );
  }

  /* Semua nilai turunan untuk satu order (dipakai juga oleh ekspor Excel). */
  function buildCtx(order, settings) {
    var u = U();
    var today = u.todayISO();
    var q = order.quote || {};
    var inv = order.invoice || {};
    var dlv = order.do || {};
    var b = order.bast || {};
    var k = order.kuitansi || {};
    var totals = u.calcTotals(order);
    var items = u.activeItems(order);
    var quoteDate = q.date || today;
    var invDate = inv.date || today;
    var doDate = dlv.date || inv.date || today;
    var bastDate = b.date || dlv.date || inv.date || today;
    var kwAmount = k.amount !== '' && k.amount != null ? u.parseMoney(k.amount) : totals.total;
    return {
      order: order,
      settings: settings,
      company: settings.company,
      texts: settings.texts,
      totals: totals,
      items: items,
      shipItems: items.filter(function (it) {
        return it.ship !== false;
      }),
      customer: (order.customer && order.customer.name) || '',
      contact: (order.customer && order.customer.contact) || '',
      picName: (order.pic && order.pic.name) || '',
      picPhone: (order.pic && order.pic.phone) || '',
      quote: {
        no: q.no || '',
        date: quoteDate,
        valid: u.addDays(quoteDate, q.validDays),
        notes: u.splitLines(q.notes)
      },
      invoice: { no: inv.no || '', date: invDate, valid: u.addDays(invDate, inv.dueDays) },
      do: {
        no: dlv.no || '',
        date: doDate,
        poNumber: dlv.poNumber || '',
        driverName: dlv.driverName || '',
        policeNumber: dlv.policeNumber || '',
        driverContact: dlv.driverContact || '',
        senderName: dlv.senderName || '',
        recipientName: dlv.recipientName || ''
      },
      bast: {
        no: b.no || '',
        date: bastDate,
        picName: b.picName || (order.pic && order.pic.name) || '',
        picPhone: b.picPhone || (order.pic && order.pic.phone) || '',
        pihak1: b.pihak1 || '',
        pihak2: b.pihak2 || ''
      },
      kuitansi: {
        no: k.no || '',
        date: k.date || today,
        receivedFrom: k.receivedFrom || (order.customer && order.customer.name) || '',
        amount: kwAmount,
        lines: u.splitLines(k.forPayment || u.autoForPayment(order))
      }
    };
  }

  // ---------- ukuran lembar ----------
  var PX_PER_MM = 96 / 25.4;
  var PAPER = { w: 210, h: 297 }; // A4
  var ISI_MM = 190; // lebar isi: A4 dikurangi margin kiri & kanan 10 mm (samakan dengan doc.css)

  // ---------- potongan tampilan ----------
  /* Isi dokumen sebagai aliran blok; paginate() membaginya ke lembar A4. */
  function page(cls, foot, inner) {
    return '<div class="doc-page ' + cls + '" data-foot="' + e(foot || '') + '">' + inner + '</div>';
  }
  function letterhead(ctx, cls) {
    var src = ctx.company.letterhead || GNG.config.DEFAULT_LETTERHEAD;
    return '<div class="d-kop' + (cls ? ' ' + cls : '') + '"><img src="' + e(src) + '" alt=""></div>';
  }
  function title(text, cls) {
    return '<div class="d-title' + (cls ? ' ' + cls : '') + '">' + e(text) + '</div>';
  }
  /* Nomor telepon tidak boleh terpotong di tanda hubung. */
  function telp(s) {
    return e(s || '').replace(/(?:\+\d{1,3} )?[+(]?\d[\d()+-]{6,}/g, '<span class="nw">$&</span>');
  }
  /* Blok info: kiri = data dokumen, kanan = data pelanggan. Baris: [label, isi]. */
  function info(left, right) {
    var tbl = function (rows) {
      return (
        '<table>' +
        rows
          .map(function (r) {
            return '<tr><th>' + e(r[0]) + '</th><td class="i-c">:</td><td class="i-v">' + telp(r[1]) + '</td></tr>';
          })
          .join('') +
        '</table>'
      );
    };
    return '<div class="d-info">' + tbl(left) + tbl(right) + '</div>';
  }
  function intro(text) {
    return '<div class="d-intro pg-keep">' + e(text) + '</div>';
  }
  function money(n) {
    return '<span class="m"><span>Rp</span><span>' + e(U().fmtNum(n)) + '</span></span>';
  }

  // ---------- lebar kolom mengikuti isi ----------
  var pen = null;
  function widthMm(text, bold) {
    if (!pen) pen = document.createElement('canvas').getContext('2d');
    pen.font = (bold ? 'bold ' : '') + '16px Arial, "Liberation Sans", sans-serif'; // 16px = 12pt
    return pen.measureText(String(text == null ? '' : text)).width / PX_PER_MM;
  }
  function widest(list, bold) {
    return list.reduce(function (m, s) {
      return Math.max(m, widthMm(s, bold));
    }, 0);
  }
  function linesOf(list) {
    return [].concat.apply(
      [],
      list.map(function (s) {
        return String(s || '').split('\n');
      })
    );
  }
  /*
   * Lebar kolom tabel barang dalam mm. Qty, harga, dan total selebar angka terpanjangnya
   * (selalu 1 baris). Sisanya untuk nama barang dan deskripsi, nama barang paling luas.
   */
  function itemCols(type, ctx, list) {
    var u = U();
    var pad = 4.2; // jarak kiri-kanan sel + garis
    var h = HEADS[type];
    var qty = Math.min(45, Math.max(widest(list.map(qtyText)), widthMm(h[2], true)) + pad);
    var c4;
    var c5;
    if (type === 'quote' || type === 'invoice') {
      var rp = widthMm('Rp', true) + 2;
      c4 = Math.max(rp + widest(list.map(function (it) { return u.fmtNum(u.parseMoney(it.price)); })), widthMm('SUBTOTAL', true) + 3) + pad;
      c5 = Math.max(
        rp + widest(list.map(function (it) { return u.fmtNum(u.lineTotal(it)); }).concat([u.fmtNum(ctx.totals.subtotal), u.fmtNum(ctx.totals.total)]), true),
        widthMm(h[4], true)
      ) + pad;
    } else {
      var isi = function (k) {
        return Math.min(34, widest(linesOf(list.map(function (it) { return it[k]; }))));
      };
      c4 = Math.max(widthMm(h[3], true), isi('delivered')) + pad;
      c5 = Math.max(widthMm(h[4], true), type === 'bast' ? isi('condition') : 0) + pad;
    }
    var sisa = ISI_MM - qty - c4 - c5;
    var names = linesOf(list.map(function (it) { return it.name; }));
    var descs = linesOf(list.map(function (it) { return it.desc; }));
    var minDesc = widthMm(h[1], true) + pad;
    var butuhNama = widest(names) + pad;
    var butuhDesc = Math.max(minDesc, widest(descs, type === 'quote') + pad);
    var desc;
    if (butuhNama + butuhDesc <= sisa) {
      desc = Math.min(butuhDesc + (sisa - butuhNama - butuhDesc) * 0.35, sisa * 0.45);
      desc = Math.max(desc, butuhDesc);
    } else {
      var total = function (a) {
        return a.reduce(function (n, s) { return n + widthMm(s); }, 0);
      };
      var tn = total(names);
      var td = total(descs);
      desc = sisa * Math.min(0.46, Math.max(0.32, td / (tn + td || 1)));
      if (butuhDesc < desc) desc = butuhDesc;
      desc = Math.max(desc, Math.min(minDesc, sisa * 0.46));
    }
    return [sisa - desc, desc, qty, c4, c5];
  }
  function qtyText(it) {
    var u = U();
    return u.fmtQty(u.parseNum(it.qty)) + (it.unit ? ' ' + it.unit : '');
  }
  function items(type, ctx, cols) {
    var u = U();
    var isMoney = type === 'quote' || type === 'invoice';
    var list = listOf(type, ctx);
    var rows = list.map(function (it, i) {
      var c4;
      var c5;
      if (isMoney) {
        c4 = money(u.parseMoney(it.price));
        c5 = money(u.lineTotal(it));
      } else {
        c4 = e(it.delivered || '');
        c5 = type === 'bast' ? e(it.condition || '') : '';
      }
      var cls = isMoney ? 'mny' : 'ctr';
      return (
        '<tr' + (i % 2 ? ' class="z"' : '') + '>' +
        '<td class="txt">' + e(it.name) + '</td>' +
        '<td class="txt">' + e(it.desc) + '</td>' +
        '<td class="ctr' + (cols[2] < 45 ? ' nw' : '') + '">' + e(qtyText(it)) + '</td>' +
        '<td class="' + cls + '">' + c4 + '</td>' +
        '<td class="' + cls + '">' + c5 + '</td>' +
        '</tr>'
      );
    });
    if (!rows.length) rows.push('<tr><td colspan="5" class="ctr empty">Belum ada barang</td></tr>');
    return (
      '<table class="d-items pg-split">' + colgroup(cols) +
      '<thead><tr>' + HEADS[type].map(function (h) { return '<th>' + e(h) + '</th>'; }).join('') + '</tr></thead>' +
      '<tbody>' + rows.join('') + '</tbody></table>'
    );
  }
  function listOf(type, ctx) {
    return type === 'do' || type === 'bast' ? ctx.shipItems : ctx.items;
  }
  /* Ringkasan angka, sejajar dengan kolom harga & total di atasnya; kiri = catatan / rekening. */
  function sums(cols, t, left) {
    var u = U();
    var row = function (l, v, cls) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th>' + l + '</th><td>' + v + '</td></tr>';
    };
    var pct = function (n) {
      return '<div class="r">' + e(u.fmtPct(n)) + '</div>';
    };
    var kanan = cols[3] + cols[4];
    return (
      '<div class="d-tot pg-tail" style="grid-template-columns:minmax(0,1fr) ' + kanan.toFixed(2) + 'mm"><div class="t-l">' + left + '</div>' +
      '<table class="t-r">' + colgroup([cols[3], cols[4]]) + '<tbody>' +
      row('SUBTOTAL', money(t.subtotal)) + row('DISCOUNT', pct(t.discPct)) + row('PPN', pct(t.ppnPct)) + row('TOTAL', money(t.total), 'tt') +
      '</tbody></table></div>'
    );
  }
  function dotline(name) {
    return '<div class="dotline"></div><div>' + (name ? '( ' + e(name) + ' )' : '&nbsp;') + '</div>';
  }
  function contactEn(kind, ctx) {
    return 'If you have any questions regarding this ' + kind + ', please feel free to contact us' + (ctx.company.phone ? ' at ' + ctx.company.phone : '') + '.';
  }
  function closing(thanks, contact, ctx) {
    return (
      '<div class="d-foot"><div class="b">' + e(thanks) + '</div><div>' + telp(contact) + '</div>' +
      (ctx.company.email ? '<div class="b">E-mail: ' + e(ctx.company.email) + '</div>' : '') + '</div>'
    );
  }
  function footNo(name, no) {
    return name + (no ? ' No. ' + no : '');
  }

  // ---------- QUOTE ----------
  function renderQuote(ctx) {
    var u = U();
    var T = ctx.texts;
    var cols = itemCols('quote', ctx, ctx.items);
    var notes = ctx.quote.notes;
    var panjang = notes.join('').length > 420 || notes.length > 7; // catatan panjang: selebar halaman, boleh lintas halaman
    var baris = notes
      .map(function (n) {
        return '<div class="txt note">' + e(n) + '</div>';
      })
      .join('');
    return page(
      'd-quote',
      footNo('Quotation', ctx.quote.no),
      letterhead(ctx) +
        title('QUOTE') +
        info(
          [
            ['DATE', u.fmtDate(ctx.quote.date)],
            ['QUOTE NO', ctx.quote.no],
            ['VALID UNTIL', u.fmtDate(ctx.quote.valid)],
            ['PIC', ctx.picName],
            ['PIC CONTACT NO', ctx.picPhone]
          ],
          [
            ['CUSTOMER', ctx.customer],
            ['CONTACT', ctx.contact]
          ]
        ) +
        intro(T.quoteIntro) +
        items('quote', ctx, cols) +
        sums(cols, ctx.totals, !panjang && notes.length ? '<div class="b">NOTE:</div><div class="box">' + baris + '</div>' : '') +
        (panjang ? '<div class="b pg-keep d-gap">NOTE:</div>' + baris : '') +
        '<div class="d-terms pg-keep">' +
        u.splitLines(T.quoteFooter).map(function (l) { return '<div>' + e(l) + '</div>'; }).join('') +
        (T.quoteAgree ? '<div>' + e(T.quoteAgree) + '</div>' : '') +
        '<div class="cust-sign"><div>Customer Signature:</div></div></div>' +
        closing(T.thanksEn, contactEn('quotation', ctx), ctx)
    );
  }

  // ---------- INVOICE ----------
  function renderInvoice(ctx) {
    var u = U();
    var c = ctx.company;
    var T = ctx.texts;
    var cols = itemCols('invoice', ctx, ctx.items);
    var bank =
      '<div class="b">NOTE:</div><div class="box bank"><div>Payment should be transferred to the account of ' + e(c.bankHolder) + '.</div>' +
      '<div class="b">' + e((String(c.bankName || '') + ' ' + String(c.bankAccount || '')).trim()) + '</div></div>';
    return page(
      'd-invoice',
      footNo('Invoice', ctx.invoice.no),
      letterhead(ctx) +
        title('INVOICE') +
        info(
          [
            ['DATE', u.fmtDate(ctx.invoice.date)],
            ['INVOICE NO', ctx.invoice.no],
            ['VALID UNTIL', u.fmtDate(ctx.invoice.valid)],
            ['PIC', ctx.picName],
            ['PIC CONTACT NO', ctx.picPhone]
          ],
          [
            ['CUSTOMER', ctx.customer],
            ['CONTACT', ctx.contact]
          ]
        ) +
        intro(T.invoiceIntro) +
        items('invoice', ctx, cols) +
        sums(cols, ctx.totals, bank) +
        '<div class="d-dir pg-keep"><div class="u">' + e(c.directorName) + '</div><div class="b">' + e(c.directorTitle) + '</div></div>' +
        closing(T.thanksEn, contactEn('invoice', ctx), ctx)
    );
  }

  // ---------- DELIVERY ORDER ----------
  function renderDo(ctx) {
    var u = U();
    var d = ctx.do;
    var T = ctx.texts;
    var kv = function (l, v) {
      return '<div><b>' + l + ' :</b> ' + e(v || '') + '</div>';
    };
    return page(
      'd-do',
      footNo('Delivery Order', d.no),
      letterhead(ctx) +
        title('DELIVERY ORDER') +
        info(
          [
            ['DATE', u.fmtDate(d.date)],
            ['DO NO', d.no],
            ['PIC', ctx.picName],
            ['PIC CONTACT NO', ctx.picPhone]
          ],
          [
            ['CUSTOMER', ctx.customer],
            ['CONTACT', ctx.contact]
          ]
        ) +
        intro(T.doIntro) +
        items('do', ctx, itemCols('do', ctx, ctx.shipItems)) +
        '<div class="d-inf pg-tail"><div class="b">INFORMATION:</div><div class="box kvs">' +
        kv('PO NUMBER', d.poNumber) + kv('DRIVER NAME', d.driverName) + kv('POLICE NUMBER', d.policeNumber) + kv('DRIVER CONTACT', d.driverContact) +
        '</div></div>' +
        '<div class="d-sign pg-keep"><div class="full">Kindly sign and affix the company stamp.</div>' +
        '<div><div class="b">SENDER</div><div class="sp"></div>' + dotline(d.senderName) + '</div>' +
        '<div><div class="b">RECIPIENT</div><div class="sp"></div>' + dotline(d.recipientName) + '</div></div>' +
        closing(T.thanksEn, contactEn('delivery order', ctx), ctx)
    );
  }

  // ---------- BAST ----------
  function renderBast(ctx) {
    var u = U();
    var b = ctx.bast;
    var T = ctx.texts;
    return page(
      'd-bast',
      footNo('BAST', b.no),
      letterhead(ctx) +
        title('BERITA ACARA SERAH TERIMA', 'black') +
        info(
          [
            ['TANGGAL', u.fmtDate(b.date)],
            ['NO BAST', b.no],
            ['PIC', b.picName],
            ['KONTAK PIC', b.picPhone]
          ],
          [
            ['PELANGGAN', ctx.customer],
            ['KONTAK', ctx.contact]
          ]
        ) +
        intro(T.bastIntro) +
        items('bast', ctx, itemCols('bast', ctx, ctx.shipItems)) +
        '<div class="d-sign pg-tail pg-keep"><div><div class="b">PIHAK I</div><div class="sp"></div>' + dotline(b.pihak1) + '</div>' +
        '<div><div class="b">PIHAK II</div><div class="sp"><span>Materai<br>10.000</span></div>' + dotline(b.pihak2) + '</div></div>' +
        closing(T.thanksId, 'Jika Anda memiliki pertanyaan terkait BAST ini, silakan menghubungi kami' + (ctx.company.phone ? ' di ' + ctx.company.phone : '') + '.', ctx)
    );
  }

  // ---------- KUITANSI ----------
  function renderKuitansi(ctx) {
    var u = U();
    var k = ctx.kuitansi;
    var c = ctx.company;
    var lines = k.lines.slice();
    while (lines.length < 3) lines.push('');
    var row = function (l, v, cls) {
      return '<div class="kw-row' + (cls || '') + '"><div>' + l + '</div><div>' + (l ? ':' : '') + '</div><div class="kw-v txt">' + v + '</div></div>';
    };
    return page(
      'd-kw',
      footNo('Kuitansi', k.no),
      letterhead(ctx) +
        '<div class="kw-head"><div>NO. <b>' + e(k.no) + '</b></div><div class="kw-title">KUITANSI</div></div>' +
        row('Telah terima dari', '<b>' + e(k.receivedFrom) + '</b>') +
        row('Uang sejumlah', '<b>' + e(u.rupiahWords(k.amount)) + '</b>', ' words') +
        lines
          .map(function (l, i) {
            return row(i ? '' : 'Untuk pembayaran', e(l), i === lines.length - 1 ? ' pg-keep' : '');
          })
          .join('') +
        '<div class="kw-bottom">' +
        '<div class="kw-amt"><span>Rp</span><span>' + e(u.fmtNum(k.amount)) + '</span></div>' +
        '<div class="kw-materai">Materai<br>10.000</div>' +
        '<div class="kw-sign"><div>' + e(c.city) + ', ' + e(u.fmtDateID(k.date)) + '</div>' +
        '<div class="sp"></div>' +
        '<div class="b">( ' + e(c.directorName) + ' )</div>' +
        '<div>' + e(u.titleCase(c.directorTitle)) + '</div></div>' +
        '</div>'
    );
  }

  var RENDER = { quote: renderQuote, invoice: renderInvoice, do: renderDo, bast: renderBast, kuitansi: renderKuitansi };

  /* Satu dokumen (belum dibagi halaman). Panggil paginate() setelah elemennya tampil. */
  function render(type, order, settings) {
    var ctx = buildCtx(order, settings);
    return '<div class="doc-set" data-type="' + e(type) + '">' + (RENDER[type] || renderQuote)(ctx) + '</div>';
  }

  // ---------- pembagi halaman ----------
  /*
   * Membagi isi .doc-set ke lembar A4 tanpa mengecilkan huruf, lalu memberi nomor 1/4, 2/4, dst.
   * Aturan kelas pada blok:
   *   pg-split tabel yang boleh lanjut ke halaman berikutnya, per baris utuh, kepala tabel diulang
   *   pg-keep  ikut pindah bersama blok sesudahnya (judul tabel, tanda tangan)
   *   pg-tail  bila pindah halaman, membawa 1 baris terakhir tabel supaya tidak berdiri sendiri
   *   txt      teks yang boleh dilanjutkan bila lebih tinggi dari 1 halaman penuh
   *   pg-each  dipasang di setiap lembar (tanda air)
   * Elemen harus sedang tampil dan tidak di dalam transform, dan gambarnya sudah dimuat.
   */
  function paginate(set) {
    var sheets = [];
    var body = null;

    function newSheet(flow) {
      var s = flow.cloneNode(false);
      s.classList.add('sheet');
      Array.prototype.forEach.call(flow.querySelectorAll(':scope > .pg-each'), function (x) {
        s.appendChild(x.cloneNode(true));
      });
      body = document.createElement('div');
      body.className = 'pg-body';
      s.appendChild(body);
      var f = document.createElement('div');
      f.className = 'pg-foot';
      s.appendChild(f);
      set.appendChild(s);
      sheets.push(s);
    }
    function fits() {
      var last = body.lastElementChild;
      return !last || last.getBoundingClientRect().bottom <= body.getBoundingClientRect().bottom + 0.5;
    }
    /* Lebih tinggi dari 40% halaman dan masih ada ruang: potong di sini, jangan sisakan halaman kosong. */
    function potongDiSini(el) {
      var R = body.getBoundingClientRect();
      var r = el.getBoundingClientRect();
      return r.height > R.height * 0.4 && R.bottom - r.top > R.height * 0.15;
    }
    /* Ambil blok .pg-keep tepat sebelum posisi ini, asalkan halaman lama tidak jadi kosong. */
    function takeKeep() {
      var out = [];
      var p = body.lastElementChild;
      while (p && p.classList.contains('pg-keep')) {
        out.unshift(p);
        p = p.previousElementSibling;
      }
      if (!p) return [];
      out.forEach(function (x) {
        x.remove();
      });
      return out;
    }
    function shell(table) {
      var t = table.cloneNode(false);
      Array.prototype.forEach.call(table.children, function (c) {
        if (c.tagName !== 'TBODY') t.appendChild(c.cloneNode(true));
      });
      t.appendChild(document.createElement('tbody'));
      return t;
    }
    /* Potong teks di dalam el supaya muat; mengembalikan elemen berisi sisanya (atau null). */
    function splitText(el) {
      var pick = function (root) {
        return root.classList.contains('txt') ? [root] : Array.prototype.slice.call(root.querySelectorAll('.txt'));
      };
      var cells = pick(el);
      if (!cells.length) return null;
      var rest = el.cloneNode(true);
      var restCells = pick(rest);
      if (rest.tagName === 'TR') {
        Array.prototype.forEach.call(rest.children, function (c) {
          if (!c.classList.contains('txt')) c.textContent = '';
        });
      }
      var words = cells.map(function (c) {
        return c.textContent.split(/(\s+)/);
      });
      cells.forEach(function (c) {
        c.textContent = '';
      });
      var ada = false;
      var potong = words.map(function (w, i) {
        var lo = 1;
        var hi = w.length;
        while (lo < hi) {
          var mid = Math.ceil((lo + hi) / 2);
          cells[i].textContent = w.slice(0, mid).join('');
          if (fits()) lo = mid;
          else hi = mid - 1;
        }
        cells[i].textContent = '';
        return lo;
      });
      cells.forEach(function (c, i) {
        c.textContent = words[i].slice(0, potong[i]).join('');
        var sisa = words[i].slice(potong[i]).join('').replace(/^\s+/, '');
        restCells[i].textContent = sisa;
        if (sisa) ada = true;
      });
      return ada ? rest : null;
    }
    function placeTable(flow, table) {
      var rows = Array.prototype.slice.call(table.tBodies[0].rows);
      var cur = shell(table);
      var baru = !body.children.length; // sudah di halaman baru: baris yang tetap tidak muat harus dipotong
      body.appendChild(cur);
      while (rows.length) {
        var r = rows[0];
        cur.tBodies[0].appendChild(r);
        if (fits()) {
          rows.shift();
          continue;
        }
        if (cur.tBodies[0].rows.length === 1 || potongDiSini(r)) {
          if (baru || potongDiSini(r)) {
            var rest = splitText(r);
            rows.shift();
            if (rest) rows.unshift(rest);
            if (!rows.length) break;
            newSheet(flow);
            cur = shell(table);
            body.appendChild(cur);
            continue;
          }
          cur.remove();
          var bawa = takeKeep();
          newSheet(flow);
          bawa.forEach(function (x) {
            body.appendChild(x);
          });
          cur = shell(table);
        } else {
          r.remove();
          newSheet(flow);
          cur = shell(table);
        }
        baru = true;
        body.appendChild(cur);
      }
    }
    function place(flow, block) {
      body.appendChild(block);
      if (fits()) return;
      if (block.tagName === 'TABLE' && block.classList.contains('pg-split')) {
        block.remove();
        placeTable(flow, block);
        return;
      }
      if (body.children.length > 1 && !(block.querySelector('.txt') && potongDiSini(block))) {
        block.remove();
        var bawa = takeKeep();
        var kepala = bawa[0] || block;
        var tbl = body.lastElementChild;
        if (kepala.classList.contains('pg-tail') && tbl && tbl.classList.contains('pg-split') && tbl.tBodies[0].rows.length > 1) {
          var t = shell(tbl);
          t.tBodies[0].appendChild(tbl.tBodies[0].rows[tbl.tBodies[0].rows.length - 1]);
          bawa.unshift(t);
        }
        newSheet(flow);
        bawa.concat([block]).forEach(function (x) {
          body.appendChild(x);
        });
        if (fits()) return;
        if (bawa.length) {
          block.remove();
          newSheet(flow);
          body.appendChild(block);
          if (fits()) return;
        }
      }
      var rest = splitText(block);
      if (rest) {
        newSheet(flow);
        place(flow, rest);
      }
    }

    Array.prototype.slice.call(set.children).forEach(function (flow) {
      flow.remove();
      newSheet(flow);
      Array.prototype.slice.call(flow.children).forEach(function (b) {
        if (!b.classList.contains('pg-each')) place(flow, b);
      });
    });
    sheets.forEach(function (s, i) {
      var f = s.querySelector('.pg-foot');
      f.innerHTML = '<span>' + e(s.dataset.foot) + '</span><span>' + (i + 1) + '/' + sheets.length + '</span>';
    });
    return sheets.length;
  }

  var DOC_FILE_TITLE = { quote: 'QUOTE', invoice: 'INVOICE', do: 'DELIVERY ORDER', bast: 'BAST', kuitansi: 'KUITANSI', efaktur: 'DRAF E-FAKTUR', nib: 'NIB', pkp: 'SK PKP', npwp: 'NPWP', legal: 'LEGALITAS' };
  function fileBase(type, order) {
    var u = U();
    var cust = (order.customer && order.customer.name) || 'Tanpa nama';
    if (/^(nib|pkp|npwp|legal)$/.test(type)) return u.safeFileName(DOC_FILE_TITLE[type] + ' - ' + GNG.company.name);
    if (type === 'efaktur') return u.safeFileName(DOC_FILE_TITLE[type] + ' - ' + cust);
    if (DOC_FILE_TITLE[type]) {
      var no = (order[type] && order[type].no) || 'draf';
      return u.safeFileName(DOC_FILE_TITLE[type] + ' ' + String(no).replace(/\//g, '-') + ' - ' + cust);
    }
    var main = u.mainNo(order);
    return u.safeFileName('PENAGIHAN - ' + cust + (main ? ' - ' + main.replace(/\//g, '-') : ''));
  }

  GNG.docs = {
    RENDER: RENDER,
    COLS: COLS,
    COLS_BAST: COLS_BAST,
    HEADS: HEADS,
    PX_PER_MM: PX_PER_MM,
    PAPER: PAPER,
    page: page,
    buildCtx: buildCtx,
    render: render,
    paginate: paginate,
    fileBase: fileBase
  };
})();
