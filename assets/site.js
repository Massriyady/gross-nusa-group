/* Perakit halaman website. Isi teks ada di data.js, ilustrasi di scenes.js. */
(function () {
  'use strict';
  var S = window.SITE;
  var G = S.grup;
  var page = document.body.dataset.page;
  var app = document.getElementById('app');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function map(a, f) {
    return (a || []).map(f).join('');
  }
  function co(key) {
    return S.perusahaan.find(function (c) { return c.key === key; });
  }

  // ---------- ikon ----------
  var IC = {
    gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2.1 2.1M16.9 16.9 19 19M5 19l2.1-2.1M16.9 7.1 19 5"/><circle cx="12" cy="12" r="6.6"/>',
    weld: '<path d="M3 21l8-8M9 11l4 4M12.5 8.5l3 3"/><path d="M17 3v3M21 7h-3M20 4l-2 2M14 4l1 2M20 10l-2-1"/><path d="M3 21h18"/>',
    lathe: '<rect x="2" y="6" width="6" height="12" rx="1"/><path d="M8 10h11v4H8zM19 11h3v2h-3M12 14v4M10 21h5l-1-3h-3z"/>',
    mill: '<path d="M9 2h6v5H9zM10 7h4v5l-2 3-2-3zM3 18h18v3H3zM6 15h3v3H6zM15 15h3v3h-3z"/>',
    wrench: '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 5.6L3 17.6 6.4 21l5.7-5.7a4.5 4.5 0 0 0 5.6-6l-2.9 2.9-2.6-.4-.4-2.6z"/>',
    box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8M7.5 5.5l9 5"/>',
    crane: '<path d="M7 22V3M11 22V3M3 6h18M7 3l4 4-4 4 4 4-4 4M17 6v6M15 12h4v3h-4zM4 22h11"/>',
    duct: '<path d="M2 8h9v6H2zM11 8l6-3v12l-6-3M20 8v6M22 6v10M6 14v5M4 19h4"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    pipe: '<path d="M3 5v6M3 8h8a4 4 0 0 1 4 4v6M12 18h6M3 5h1M3 11h1"/><path d="M20 3s2 2.4 2 3.7a2 2 0 0 1-4 0C18 5.400 20 3 20 3z"/>',
    build: '<path d="M4 21V7l8-4v18M12 9l8 3v9M2 21h20M7 9v.01M7 13v.01M7 17v.01M16 14v.01M16 18v.01"/>',
    brick: '<path d="M3 5h18v14H3zM3 9.700h18M3 14.300h18M9 5v4.700M15 9.700v4.600M9 14.300V19M17 5v4.700M6 9.700v4.600"/>',
    leaf: '<path d="M20 4C10 4 4 9 4 15a5 5 0 0 0 5 5c7 0 11-7 11-16zM4 21c2-6 6-9 11-11"/>',
    process: '<path d="M4 3h16l-5 8v6l-6 3v-9zM7 7h10"/>',
    fiber: '<path d="M3 6c6 0 6 4 9 4s3-4 9-4M3 12c6 0 6 4 9 4s3-4 9-4M3 18c6 0 6 3 9 3s3-3 9-3"/>',
    panel: '<path d="M12 3 2 8l10 5 10-5zM2 12.500l10 5 10-5M2 17l10 5 10-5"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
    camera: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
    pin: '<path d="M12 22s7-7.500 7-13a7 7 0 0 0-14 0c0 5.500 7 13 7 13z"/><circle cx="12" cy="9" r="2.500"/>',
    phone: '<path d="M5 3h4l2 5-2.500 1.500a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    mail: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>',
    chat: '<path d="M21 11.500a8.500 8.500 0 0 1-12.600 7.400L3 21l2.100-5.400A8.500 8.500 0 1 1 21 11.500z"/><path d="M8.500 11.500h.01M12.500 11.500h.01M16.500 11.500h.01"/>',
    left: '<path d="m15 5-7 7 7 7"/>',
    right: '<path d="m9 5 7 7-7 7"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    x: '<path d="M5 5l14 14M19 5 5 19"/>'
  };
  function ic(n) {
    return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || IC.doc) + '</svg>';
  }

  /* Foto: jika file belum ada, ikon di belakangnya yang terlihat. */
  function foto(name, icon, label, cls) {
    return (
      '<span class="foto ' + (cls || '') + '"><span class="foto-ph">' + ic(icon || 'camera') + '</span>' +
      '<img data-foto src="assets/foto/' + esc(name) + '.jpg" alt="' + esc(label) + '" loading="lazy"></span>'
    );
  }
  function bg(scene, name, i) {
    return window.SCENE[scene]('s' + scene + (i || 0)) + '<img class="bg-foto" data-foto src="assets/foto/' + name + '.jpg" alt="">';
  }
  function logo(c, cls) {
    return '<span class="logo ' + (cls || '') + ' lg-' + c.key + '"><span class="logo-ph">' + ic(c.icon) + '</span><img data-foto src="' + esc(c.logo) + '" alt="Logo ' + esc(c.nama) + '"></span>';
  }
  document.addEventListener('error', function (e) {
    var t = e.target;
    if (!t.matches || !t.matches('img[data-foto]')) return;
    if (/\.jpg$/.test(t.src)) t.src = t.src.replace(/\.jpg$/, '.png'); // foto boleh .jpg atau .png
    else t.remove();
  }, true);

  // ---------- kepala & kaki ----------
  var MENU = [
    ['Home', 'index.html'],
    ['Perusahaan', 'perusahaan.html', [
      ['Tentang grup', 'perusahaan.html#tentang'], ['Visi dan misi', 'perusahaan.html#visi'],
      ['Anak perusahaan', 'perusahaan.html#anak'], ['Rekam jejak', 'perusahaan.html#jejak']
    ]],
    ['Anak Perusahaan', 'perusahaan.html#anak', S.perusahaan.map(function (c) { return [c.nama, c.key + '.html', c.bidang]; })],
    ['Produk & Jasa', 'index.html#produk', S.perusahaan.map(function (c) { return [c.bidang, c.key + '.html#layanan', map(c.layanan.slice(0, 4), function (l) { return l.nama + ', '; }).slice(0, -2)]; })],
    ['Galeri', 'galeri.html'],
    ['Company Profile', 'company-profile.html'],
    ['Permohonan Penawaran', 'penawaran.html'],
    ['Kontak', 'kontak.html', [['WhatsApp Direktur', waLink(), 'Chat langsung'], ['Alamat dan telepon', 'kontak.html#kantor']]],
    ['E-Order', 'order/', S.perusahaan.map(function (c) { return [c.pendek, 'order/?c=' + c.key, 'Khusus admin']; })],
    ['Payroll', 'order/#/keuangan', S.perusahaan.map(function (c) { return [c.pendek, 'order/?c=' + c.key + '#/keuangan', 'Khusus admin']; })]
  ];
  /* Tautan WhatsApp Direktur. Nomor per perusahaan boleh diisi di data.js (whatsapp: '62...'). */
  function waLink(c, teks) {
    return 'https://wa.me/' + ((c && c.whatsapp) || G.whatsapp) + '?text=' + encodeURIComponent(teks || 'Halo ' + (c ? c.nama : G.nama) + ', saya melihat website Anda dan ingin bertanya.');
  }
  function luar(href) {
    return ' href="' + esc(href) + '"' + (/^https?:/.test(href) ? ' target="_blank" rel="noopener"' : '');
  }
  function activeOf(m) {
    if (page === 'home') return m[0] === 'Home';
    if (co(page)) return m[0] === 'Anak Perusahaan';
    return m[1].indexOf(page) === 0;
  }
  function header() {
    return (
      '<header class="top" id="top"><a class="brand" href="index.html"><img src="' + esc(G.logo) + '" alt=""><b>GROSS NUSA<span>GROUP</span></b></a>' +
      '<button class="burger" id="burger" aria-label="Buka menu" aria-expanded="false" aria-controls="menu">' + ic('menu') + '</button>' +
      '<nav id="menu" aria-label="Menu utama"><ul>' +
      map(MENU, function (m, i) {
        return (
          '<li' + (m[2] ? ' class="has"' : '') + '><a href="' + m[1] + '"' + (activeOf(m) ? ' aria-current="page"' : '') + '>' + esc(m[0]) + '</a>' +
          (m[2]
            ? '<button class="tri" aria-label="Buka submenu ' + esc(m[0]) + '" aria-expanded="false"></button><ul class="sub">' +
              map(m[2], function (s) { return '<li><a' + luar(s[1]) + '>' + esc(s[0]) + (s[2] ? '<small>' + esc(s[2]) + '</small>' : '') + '</a></li>'; }) + '</ul>'
            : '') + '</li>'
        );
      }) + '</ul></nav></header>'
    );
  }
  function telLink(t) {
    return '<a href="tel:' + t.replace(/[^\d+]/g, '') + '">' + esc(t) + '</a>';
  }
  function footer() {
    return (
      '<footer class="foot"><div class="wrap foot-g"><div><a class="brand" href="index.html"><img src="' + esc(G.logo) + '" alt=""><b>GROSS NUSA<span>GROUP</span></b></a><p>' + esc(G.ringkas) + '</p></div>' +
      '<div><h2>Tautan</h2><ul><li><a href="perusahaan.html">Tentang grup</a></li><li><a href="galeri.html">Galeri</a></li><li><a href="company-profile.html">Company Profile</a></li><li><a href="penawaran.html">Permohonan Penawaran</a></li><li><a href="kontak.html">Kontak</a></li></ul></div>' +
      '<div><h2>Perusahaan</h2><ul>' + map(S.perusahaan, function (c) { return '<li><a href="' + c.key + '.html">' + esc(c.nama) + '</a></li>'; }) + '</ul></div>' +
      '<div><h2>Hubungi kami</h2>' + map(G.kantor, function (k) { return '<p class="addr"><b>' + esc(k.nama) + '</b><br>' + esc(k.alamat) + '<br>Telepon: ' + telLink(k.telp) + '</p>'; }) +
      '<p class="addr"><a href="mailto:' + esc(G.email) + '">' + esc(G.email) + '</a></p></div></div>' +
      '<div class="copy"><div class="wrap">Hak cipta © ' + new Date().getFullYear() + ' Gross Nusa Group</div></div></footer>' +
      '<a class="wa"' + luar(waLink(co(page))) + ' aria-label="Chat WhatsApp Direktur">' + ic('chat') + '</a>'
    );
  }

  // ---------- potongan ----------
  function judul(t, sub) {
    return '<div class="jd"><h2>' + esc(t) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>';
  }
  function anak() {
    return '<div class="anak">' + map(S.perusahaan, function (c) {
      return (
        '<a class="an an-' + c.key + '" href="' + c.key + '.html"><span class="an-pic">' + bg(c.key, 'kartu-' + c.key, 9) + '</span>' +
        '<span class="an-b">' + logo(c) + '<span><b>' + esc(c.nama) + '</b><span>' + esc(c.judul) + '</span></span></span></a>'
      );
    }) + '</div>';
  }
  function jejak() {
    return '<ol class="jejak">' + map(S.jejak, function (j) {
      return '<li>' + '<div class="jj-pic">' + foto(j.foto, j.icon, j.judul) + '<span class="tgl">' + (j.bulan ? '<small>' + esc(j.bulan) + '</small>' : '') + esc(j.tahun) + '</span></div><div><h3>' + esc(j.judul) + '</h3><p>' + esc(j.teks) + '</p></div></li>';
    }) + '</ol>';
  }
  function kantor() {
    return '<div class="kantor">' + map(G.kantor, function (k) {
      return '<div class="kt"><h3>' + esc(k.nama) + '</h3><p>' + ic('pin') + '<span>' + esc(k.alamat) + '</span></p><p>' + ic('phone') + telLink(k.telp) + '</p>' +
        '<a class="pill" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(k.alamat) + '">Buka di peta</a></div>';
    }) + '<div class="kt"><h3>Email</h3><p>' + ic('mail') + '<a href="mailto:' + esc(G.email) + '">' + esc(G.email) + '</a></p><a class="pill" href="mailto:' + esc(G.email) + '">Tulis email</a></div></div>';
  }
  function ajak(c) {
    return (
      '<section class="ajak"><div class="wrap"><div><h2>' + (c ? 'Butuh pekerjaan dari ' + esc(c.pendek) + '?' : 'Sampaikan kebutuhan Anda') + '</h2>' +
      '<p>Kirim uraian pekerjaan untuk mendapatkan penawaran, atau bicarakan langsung dengan Direktur kami.</p></div><ul class="cm">' +
      map([
        ['penawaran.html' + (c ? '?c=' + c.key : ''), 'doc', 'Permohonan Penawaran', 'Isi kebutuhan, terkirim ke WhatsApp kami'],
        ['company-profile.html' + (c ? '#cp-' + c.key : ''), 'build', 'Company Profile', 'Baca di web atau unduh PDF'],
        [waLink(c), 'chat', 'WhatsApp Direktur', 'Chat langsung tanpa perantara']
      ], function (m) {
        return '<li><a' + luar(m[0]) + '>' + ic(m[1]) + '<span><b>' + m[2] + '</b>' + m[3] + '</span>' + ic('right') + '</a></li>';
      }) + '</ul></div></section>'
    );
  }
  function tentang() {
    return '<p>Gross Nusa Group menaungi tiga perusahaan dengan keahlian yang saling menyambung. Gross Nusa Tech mengerjakan logam dan mesin, Gross Nusa Tangguh membangun dan memasang instalasinya, dan Gross Nusa Tani mengolah hasil agro serta mengembangkan material serat alam.</p><p>Pelanggan dapat bekerja dengan satu perusahaan saja, atau menggabungkan ketiganya untuk pekerjaan yang lintas bidang.</p>';
  }
  function kbli(c) {
    return c.kbli ? '<table class="kbli"><caption>Bidang usaha sesuai KBLI</caption><tbody>' + map(c.kbli, function (k) { return '<tr><th scope="row">' + k[0] + '</th><td>' + esc(k[1]) + '</td></tr>'; }) + '</tbody></table>' : '';
  }
  function layanan(c) {
    return '<div class="lay">' + map(c.layanan, function (l) {
      return '<article>' + foto(l.foto, l.icon, l.nama) + '<div><h3>' + esc(l.nama) + '</h3><p>' + esc(l.teks) + '</p></div></article>';
    }) + '</div>';
  }
  function visi() {
    return '<div class="wrap vm"><div><h2>Visi</h2><p class="besar">' + esc(G.visi) + '</p></div><div><h2>Misi</h2><ul>' + map(G.misi, function (m) { return '<li>' + esc(m) + '</li>'; }) + '</ul></div></div>';
  }
  function mitra() {
    return '<ul class="mitra">' + map(co('tech').mitra, function (m) { return '<li>' + esc(m) + '</li>'; }) + '</ul>';
  }
  function pageHero(scene, name, t, p) {
    return '<section class="hero small">' + bg(scene, name) + '<div class="hero-t"><h1>' + esc(t) + '</h1>' + (p ? '<p>' + esc(p) + '</p>' : '') + '</div></section>';
  }

  // ---------- halaman ----------
  var PAGES = {
    home: function () {
      return (
        '<section class="hero" id="hero" aria-roledescription="carousel" aria-label="Sorotan">' +
        map(S.slide, function (s, i) {
          return '<div class="sl' + (i ? '' : ' on') + '"' + (i ? ' inert' : '') + '>' + bg(s.scene, s.foto, i) + '<div class="hero-t">' + (i ? '<h2>' : '<h1>') + esc(s.judul) + (i ? '</h2>' : '</h1>') + '<p>' + esc(s.teks) + '</p><a class="pill" href="' + s.link + '">' + esc(s.tombol) + '</a></div></div>';
        }) +
        '<div class="dots">' + map(S.slide, function (s, i) { return '<button data-i="' + i + '" aria-label="Slide ' + (i + 1) + '"' + (i ? '' : ' class="on"') + '></button>'; }) + '</div></section>' +
        '<section class="sec wrap">' + judul('Anak Perusahaan', G.ringkas) + anak() + '</section>' +
        '<section class="prod" id="produk">' + judul('Produk dan Jasa') +
        '<div class="tabs" role="group" aria-label="Pilih perusahaan">' + map(S.perusahaan, function (c, i) { return '<button data-c="' + c.key + '" aria-pressed="' + !i + '">' + esc(c.pendek) + '</button>'; }) + '</div>' +
        '<div class="pc" id="pc"></div></section>' +
        '<section class="sec wrap dua"><div><h2 class="kiri">Rekam Jejak</h2>' + jejak() + '</div><blockquote class="prinsip"><p>“' + esc(G.prinsip) + '”</p><footer>Prinsip kerja kami</footer></blockquote></section>' +
        ajak() +
        '<section class="sec wrap">' + judul('Mitra Kami') + mitra() + '</section>'
      );
    },
    perusahaan: function () {
      return (
        pageHero('grup', 'hero-grup', 'Gross Nusa Group', G.ringkas) +
        '<section class="sec wrap teks" id="tentang"><h2 class="kiri">Tentang grup</h2><div>' + tentang() + '</div></section>' +
        '<section class="biru" id="visi">' + visi() + '</section>' +
        '<section class="sec wrap" id="anak">' + judul('Anak Perusahaan') + anak() + '</section>' +
        '<section class="sec wrap" id="jejak"><h2 class="kiri">Rekam Jejak</h2>' + jejak() + '</section>' + ajak()
      );
    },
    galeri: function () {
      return (
        pageHero('tech', 'hero-tech', 'Galeri', 'Dokumentasi pekerjaan dan fasilitas') +
        map(S.perusahaan, function (c) { return '<section class="sec wrap"><h2 class="kiri">' + esc(c.nama) + '</h2>' + galeri(c) + '</section>'; })
      );
    },
    kontak: function () {
      return pageHero('grup', 'hero-grup', 'Kontak', 'Sampaikan kebutuhan Anda, kami siap membantu') + '<section class="sec wrap" id="kantor">' + kantor() + '</section>' + ajak();
    },
    penawaran: function () {
      return (
        pageHero('tech', 'hero-tech', 'Permohonan Penawaran', 'Ceritakan pekerjaan atau barang yang Anda butuhkan') +
        '<section class="sec wrap"><form class="fm" id="fm">' +
        '<fieldset><legend>Perusahaan yang dituju</legend><div class="pil">' + map(S.perusahaan, function (c) {
          return '<label><input type="radio" name="c" value="' + c.key + '" required><span><b>' + esc(c.pendek) + '</b>' + esc(c.bidang) + '</span></label>';
        }) + '</div></fieldset>' +
        '<fieldset id="fm-lay"></fieldset>' +
        '<fieldset><legend>Kebutuhan Anda</legend>' +
        isian('uraian', 'Uraian pekerjaan atau barang', 'textarea', true, 'Sebutkan jenis pekerjaan, bahan, dan ukurannya') +
        '<div class="dua-k">' + isian('jumlah', 'Jumlah atau volume', 'text', false, 'Contoh: 10 pcs') + isian('waktu', 'Dibutuhkan kapan', 'text', false, 'Contoh: akhir bulan ini') + '</div>' +
        isian('lokasi', 'Lokasi pengiriman atau proyek', 'text') + '</fieldset>' +
        '<fieldset><legend>Data Anda</legend><div class="dua-k">' +
        isian('nama', 'Nama', 'text', true, '', 'name') + isian('instansi', 'Perusahaan atau instansi', 'text', false, '', 'organization') +
        isian('telp', 'Nomor WhatsApp', 'tel', true, '', 'tel') + isian('email', 'Email', 'email', false, '', 'email') + '</div></fieldset>' +
        '<p class="cat">Gambar kerja atau foto dapat Anda lampirkan di chat WhatsApp atau email setelah pesannya terbuka. Data ini tidak disimpan di website.</p>' +
        '<div class="aksi"><button class="pill big" name="via" value="wa">Kirim lewat WhatsApp</button><button class="pill big garis" name="via" value="email">Kirim lewat email</button></div>' +
        '</form></section>'
      );
    },
    'company-profile': function () {
      return (
        '<div class="cp"><section class="hero small lb">' + bg('grup', 'hero-tech') + '<div class="hero-t"><img class="cp-logo" src="' + esc(G.logo) + '" alt=""><h1>Company Profile</h1><p>' + esc(G.nama) + '. ' + esc(G.ringkas) + '</p><a class="pill big" href="' + esc(G.profilPdf) + '" download>Unduh PDF</a></div></section>' +
        '<section class="lb cp-grup"><div class="sec wrap teks"><h2 class="kiri">Tentang grup</h2><div>' + tentang() + '</div></div><div class="biru">' + visi() + '</div><div class="sec wrap cp-jj"><h2 class="kiri">Rekam Jejak</h2>' + jejak() + '</div></section>' +
        map(S.perusahaan, function (c) {
          return (
            '<section class="lb cp-co" id="cp-' + c.key + '"><header class="cp-h an-' + c.key + '"><div class="wrap">' + logo(c, 'xl') + '<div><h2>' + esc(c.nama) + '</h2><p>' + esc(c.judul) + '</p></div></div></header>' +
            '<div class="wrap cp-i">' + map(c.tentang, function (t) { return '<p>' + esc(t) + '</p>'; }) + '<h3 class="kiri">Produk dan Jasa</h3>' + layanan(c) + kbli(c) + '</div>' + (c.galeri.length > 6 ? '</section><section class="lb cp-g">' : '') + '<div class="wrap cp-i cp-gi"><h3 class="kiri">Pekerjaan ' + esc(c.pendek) + '</h3>' + galeri(c) + (c.mitra ? '<h3 class="kiri">Mitra Kami</h3>' + mitra() : '') + '</div></section>'
          );
        }) +
        '<section class="lb cp-k"><div class="sec wrap"><h2 class="kiri">Hubungi Kami</h2>' + kantor() + '</div></section></div>' + ajak()
      ).replace(/ loading="lazy"/g, '');
    }
  };
  function isian(id, label, tipe, wajib, contoh, auto) {
    var a = ' id="f-' + id + '" name="' + id + '"' + (wajib ? ' required' : '') + (contoh ? ' placeholder="' + esc(contoh) + '"' : '') + (auto ? ' autocomplete="' + auto + '"' : '');
    return '<div class="is"><label for="f-' + id + '">' + esc(label) + (wajib ? '' : ' <small>(boleh kosong)</small>') + '</label>' + (tipe === 'textarea' ? '<textarea rows="5"' + a + '></textarea>' : '<input type="' + tipe + '"' + a + '>') + '</div>';
  }
  function galeri(c) {
    return '<div class="gal">' + map(c.galeri, function (g) {
      return '<button class="gl" data-zoom="' + esc(g[1]) + '">' + foto(g[0], c.icon, g[1]) + '<span class="gl-c">' + esc(g[1]) + '</span></button>';
    }) + '</div>';
  }
  function companyPage(c) {
    return (
      pageHero(c.key, 'hero-' + c.key, c.nama, c.judul) +
      '<section class="sec wrap teks" id="profil"><div class="prof">' + logo(c, 'xl') + '<h2 class="kiri">Profil perusahaan</h2></div><div>' + map(c.tentang, function (t) { return '<p>' + esc(t) + '</p>'; }) +
      kbli(c) + '</div></section>' +
      '<section class="sec abu" id="layanan"><div class="wrap">' + judul('Produk dan Jasa') + layanan(c) + '</div></section>' +
      '<section class="sec wrap" id="galeri">' + judul('Galeri') + galeri(c) + '</section>' + ajak(c) +
      '<section class="sec wrap" id="kontak">' + judul('Hubungi Kami') + kantor() + '</section>'
    );
  }

  var c = co(page);
  app.innerHTML = header() + '<main>' + (c ? companyPage(c) : PAGES[page]()) + '</main>' + footer() + '<dialog id="zoom" aria-label="Foto"><button class="zx" aria-label="Tutup">' + ic('x') + '</button><img alt=""><p></p></dialog>';

  // ---------- perilaku ----------
  var top = document.getElementById('top');
  function onScroll() { top.classList.toggle('solid', window.scrollY > 40); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  var burger = document.getElementById('burger');
  function setMenu(open) {
    document.body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.innerHTML = ic(open ? 'x' : 'menu');
  }
  burger.addEventListener('click', function () { setMenu(!document.body.classList.contains('menu-open')); });
  document.getElementById('menu').addEventListener('click', function (e) {
    var t = e.target.closest('.tri');
    if (t) {
      var open = t.parentNode.classList.toggle('open');
      t.setAttribute('aria-expanded', open);
    } else if (e.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMenu(false);
  });

  var hero = document.getElementById('hero');
  if (hero) {
    var sl = hero.querySelectorAll('.sl');
    var dots = hero.querySelectorAll('.dots button');
    var cur = 0;
    var go = function (n) {
      cur = (n + sl.length) % sl.length;
      sl.forEach(function (x, i) { x.classList.toggle('on', i === cur); x.inert = i !== cur; });
      dots.forEach(function (x, i) { x.classList.toggle('on', i === cur); });
    };
    var timer = null;
    var stop = function () { clearInterval(timer); };
    var play = function () {
      stop();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) timer = setInterval(function () { go(cur + 1); }, 7000);
    };
    hero.querySelector('.dots').addEventListener('click', function (e) {
      if (e.target.dataset.i) { go(+e.target.dataset.i); play(); }
    });
    hero.addEventListener('pointerenter', stop);
    hero.addEventListener('pointerleave', play);
    hero.addEventListener('focusin', stop);
    play();
  }

  var pc = document.getElementById('pc');
  if (pc) {
    var key = 'tech';
    var idx = 0;
    var draw = function () {
      var cc = co(key);
      var l = cc.layanan[idx];
      pc.className = 'pc pc-' + key;
      pc.innerHTML =
        window.SCENE[key]('pc' + key) + '<div class="wrap pc-in">' + '<div class="pc-foto">' + foto(l.foto, l.icon, l.nama) + '</div>' +
        '<div class="pc-box"><h3>' + esc(l.nama) + '</h3><p>' + esc(l.teks) + '</p><a class="pill" href="' + key + '.html#layanan">Lihat produk</a> <a class="pill" href="penawaran.html?c=' + key + '&l=' + idx + '">Minta penawaran</a></div></div>' +
        '<button class="arr l" data-d="-1" aria-label="Sebelumnya">' + ic('left') + '</button><button class="arr r" data-d="1" aria-label="Berikutnya">' + ic('right') + '</button>';
    };
    pc.addEventListener('click', function (e) {
      var b = e.target.closest('.arr');
      if (!b) return;
      var n = co(key).layanan.length;
      idx = (idx + +b.dataset.d + n) % n;
      draw();
      pc.querySelector('.arr[data-d="' + b.dataset.d + '"]').focus();
    });
    document.querySelector('.tabs').addEventListener('click', function (e) {
      if (!e.target.dataset.c) return;
      key = e.target.dataset.c;
      idx = 0;
      this.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.c === key); });
      draw();
    });
    draw();
  }

  // Permohonan penawaran: isian disusun menjadi pesan WhatsApp / email, tidak disimpan di mana pun.
  var fm = document.getElementById('fm');
  if (fm) {
    var q = new URLSearchParams(location.search);
    var pilihan = function (awal) {
      document.getElementById('fm-lay').innerHTML = '<legend>Layanan yang dibutuhkan <small>(boleh lebih dari satu)</small></legend><div class="pil kecil">' + map(co(fm.elements.c.value).layanan, function (l, i) {
        return '<label><input type="checkbox" name="l" value="' + esc(l.nama) + '"' + (String(i) === awal ? ' checked' : '') + '><span>' + esc(l.nama) + '</span></label>';
      }) + '</div>';
    };
    fm.elements.c.value = co(q.get('c')) ? q.get('c') : 'tech';
    pilihan(q.get('l'));
    fm.addEventListener('change', function (e) { if (e.target.name === 'c') pilihan(); });
    fm.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = new FormData(fm);
      var cc = co(d.get('c'));
      var baris = function (label, isi) { isi = String(isi || '').trim(); return isi ? '\n' + label + ': ' + isi : ''; };
      var teks = 'Permohonan Penawaran\nKepada: ' + cc.nama + '\n' +
        baris('Layanan', d.getAll('l').join(', ')) + baris('Kebutuhan', d.get('uraian')) + baris('Jumlah', d.get('jumlah')) + baris('Waktu', d.get('waktu')) + baris('Lokasi', d.get('lokasi')) + '\n' +
        baris('Nama', d.get('nama')) + baris('Perusahaan', d.get('instansi')) + baris('WhatsApp', d.get('telp')) + baris('Email', d.get('email'));
      if (e.submitter && e.submitter.value === 'email') {
        location.href = 'mailto:' + G.email + '?subject=' + encodeURIComponent('Permohonan Penawaran - ' + (d.get('instansi') || d.get('nama'))) + '&body=' + encodeURIComponent(teks.replace(/\n/g, '\r\n'));
      } else window.open(waLink(cc, teks), '_blank', 'noopener');
    });
  }

  var zoom = document.getElementById('zoom');
  app.addEventListener('click', function (e) {
    var g = e.target.closest('.gl');
    if (g) {
      var im = g.querySelector('img');
      if (!im) return; // belum ada fotonya
      zoom.querySelector('img').src = im.src;
      zoom.querySelector('img').alt = g.dataset.zoom;
      zoom.querySelector('p').textContent = g.dataset.zoom;
      zoom.showModal();
    } else if (e.target === zoom || e.target.closest('.zx')) zoom.close();
  });

  if (location.hash.length > 1) {
    var t = document.getElementById(location.hash.slice(1));
    if (t) t.scrollIntoView();
  }
})();
