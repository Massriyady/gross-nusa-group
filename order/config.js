/*
 * Gross Nusa Order — konfigurasi bawaan ketiga perusahaan.
 *
 * File ini bisa dibaca publik di GitHub. Karena itu NPWP, nomor rekening, nama direktur,
 * dan gambar NIB / SK PKP / NPWP TIDAK ditulis di sini. Isi lewat menu Pengaturan, atau
 * impor file "paket data" perusahaan. Semuanya tersimpan di Firebase dan hanya terbaca akun
 * yang sudah disetujui. Password juga tidak boleh ditulis di file mana pun di folder ini.
 */
(function () {
  'use strict';
  var GNG = (window.GNG = window.GNG || {});

  GNG.COMPANIES = {
    tech: {
      key: 'tech', kode: 'GNT', name: 'CV GROSS NUSA TECH', pendek: 'Gross Nusa Tech', bidang: 'Manufaktur logam', tagline: 'MANUFACTURING TECHNOLOGY',
      brand: '#262262', dark: '#141138', title: '#262262', logo: '../assets/logo-tech.png', kop: 'kop-tech.png', huruf: 'GT',
      address: 'Jl. Pacerakkang No. 212, Daya, Makassar, Sulawesi Selatan', phone: '+62 852-5538-9090', email: 'grossnusatech@gmail.com',
      pkp: true, start: { quote: 213, invoice: 8, do: 8, bast: 8, kuitansi: 1 }
    },
    tangguh: {
      key: 'tangguh', kode: 'GNTG', name: 'CV GROSS NUSA TANGGUH', pendek: 'Gross Nusa Tangguh', bidang: 'Konstruksi dan pengadaan', tagline: 'KONSTRUKSI MEP, SIPIL & MATERIAL BANGUNAN',
      brand: '#0d3b5c', dark: '#072438', title: '#0d3b5c', logo: '../assets/logo-tangguh.png', kop: '', huruf: 'TG',
      address: '', phone: '', email: '', pkp: false, start: {}
    },
    tani: {
      key: 'tani', kode: 'GNTN', name: 'CV GROSS NUSA TANI', pendek: 'Gross Nusa Tani', bidang: 'Agro dan komposit serat alam', tagline: 'AGROINDUSTRI & KOMPOSIT SERAT ALAM',
      brand: '#17592f', dark: '#0b321a', title: '#17592f', logo: '../assets/logo-tani.png', kop: '', huruf: 'TN',
      address: '', phone: '', email: '', pkp: false, start: {}
    }
  };
  GNG.company = Object.prototype.hasOwnProperty.call(GNG.COMPANIES, new URLSearchParams(location.search).get('c') || '')
    ? GNG.COMPANIES[new URLSearchParams(location.search).get('c')]
    : null;
  var co = GNG.company || GNG.COMPANIES.tech;

  if (GNG.company) {
    var st = document.documentElement.style;
    st.setProperty('--brand', co.brand);
    st.setProperty('--brand-d', co.dark);
    st.setProperty('--brand-dd', co.dark);
    st.setProperty('--gold', co.title);
    st.setProperty('--co-brand', co.brand);
    st.setProperty('--co-title', co.title);
  }

  function num(kind, w) {
    return { format: (w ? '{NO:' + w + '}' : '{NO}') + (kind ? '/' + co.kode + '-' + kind + '/{BLN}/{THN}' : ''), start: 1 };
  }
  var numbering = { resetYearly: true, startYear: 2026, quote: num('QUO', 4), invoice: num('INV', 3), do: num('DO', 3), bast: num('BAST', 3), kuitansi: num('', 0) };
  Object.keys(co.start).forEach(function (k) {
    numbering[k].start = co.start[k];
  });

  GNG.config = {
    APP_VERSION: '1.2.0',

    /*
     * Proyek Firebase untuk login dan data bersama. Salin dari Firebase Console:
     * Project settings > General > Your apps > SDK setup and configuration > Config.
     * Nilai ini memang dirancang tampil di website, bukan rahasia. Data dijaga oleh
     * login dan Aturan Firestore. Selama kosong, halaman order terkunci.
     */
    FIREBASE: {
      apiKey: 'AIzaSyAUVsGBbxlt1x0sZP4eIYDWmSN3mSrxmwU',
      authDomain: 'gross-nusa-order.firebaseapp.com',
      projectId: 'gross-nusa-order',
      storageBucket: 'gross-nusa-order.firebasestorage.app',
      messagingSenderId: '539459327697',
      appId: '1:539459327697:web:554d7786a50413fb3c17f0'
    },
    FIREBASE_SDK: 'https://www.gstatic.com/firebasejs/13.5.1/',

    EXCELJS_URL: 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js',
    PDFJS_URL: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js',
    PDFJS_WORKER: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js',
    DEFAULT_LETTERHEAD: co.kop, // perusahaan tanpa file kop: digambar otomatis (kop.js)

    DEFAULT_SETTINGS: {
      company: {
        name: co.name,
        tagline: co.tagline,
        address: co.address,
        email: co.email,
        phone: co.phone,
        city: 'Makassar',
        bankName: '',
        bankAccount: '',
        bankHolder: co.name,
        directorName: '',
        directorTitle: 'DIREKTUR',
        logo: '',
        letterhead: ''
      },
      tax: {
        isPkp: co.pkp,
        name: co.name.replace(/^CV\s+/, ''),
        npwp: '',
        address: '',
        city: 'KOTA MAKASSAR',
        signer: '',
        goodsCode: '000000'
      },
      defaults: {
        picName: '',
        picPhone: '',
        ppnPct: co.pkp ? 11 : 0, // bukan PKP tidak boleh memungut PPN
        discountPct: 0,
        quoteValidDays: 15,
        invoiceDueDays: 30,
        markupPct: 35,
        quoteNotes: 'Full payment (100%) is required prior to delivery.\nDelivery will be completed within 30 working days.\nPrice is inclusive of delivery to Makassar (franco Makassar).',
        numberStyle: 'id'
      },
      texts: {
        quoteIntro: 'Here we offer these items:',
        quoteFooter:
          'This document is not a formal invoice but rather a preliminary estimate of the services and/or goods outlined above.\n' +
          'Payment must be made in advance before the delivery of the services and/or goods specified in this quotation.',
        quoteAgree: 'Kindly indicate your agreement to this quotation by signing the document.',
        invoiceIntro: 'Kindly proceed with payment for the following items:',
        doIntro: 'Please find below the list of items included in this delivery order:',
        bastIntro: 'Telah diserah terimakan barang berikut ini:',
        thanksEn: 'We appreciate your business and thank you for your trust.',
        thanksId: 'Kami menghargai kerja sama Anda dan mengucapkan terima kasih atas kepercayaan yang telah diberikan.'
      },
      numbering: numbering,
      ui: { showCost: false }
    },

    DOC_TYPES: [
      { key: 'quote', label: 'Quotation', tab: 'Quote', sheet: '1 QUOTE' },
      { key: 'invoice', label: 'Invoice', tab: 'Invoice', sheet: '2 INVOICE' },
      { key: 'do', label: 'Delivery Order', tab: 'DO', sheet: '3 DO' },
      { key: 'bast', label: 'Berita Acara Serah Terima', tab: 'BAST', sheet: '4 BAST' },
      { key: 'kuitansi', label: 'Kuitansi', tab: 'Kuitansi', sheet: '5 KUITANSI' }
    ],
    // Lampiran: draf faktur pajak dan dokumen legalitas perusahaan
    EXTRA_TYPES: [
      { key: 'efaktur', label: 'Draf e-Faktur', tab: 'e-Faktur' },
      { key: 'npwp', label: 'NPWP', tab: 'NPWP', legal: true },
      { key: 'pkp', label: 'SK PKP', tab: 'SK PKP', legal: true },
      { key: 'nib', label: 'NIB', tab: 'NIB', legal: true },
      { key: 'legal', label: 'Legalitas 1 lembar', tab: 'Legalitas 1 lembar' }
    ],
    FAKTUR_KODE: [
      ['01', 'Kepada selain pemungut PPN, DPP penuh'],
      ['02', 'Kepada pemungut PPN instansi pemerintah'],
      ['03', 'Kepada pemungut PPN selain instansi pemerintah'],
      ['04', 'DPP nilai lain (11/12)'],
      ['05', 'Besaran tertentu'],
      ['07', 'PPN tidak dipungut'],
      ['08', 'PPN dibebaskan']
    ],

    // Pilihan cetak / PDF (disimpan per laptop). Yang pertama = bawaan.
    PAPERS: [
      { key: 'a4', label: 'A4 (210 × 297 mm)', w: 210, h: 297 },
      { key: 'f4', label: 'F4 / Folio (215 × 330 mm)', w: 215, h: 330 },
      { key: 'letter', label: 'Letter (216 × 279 mm)', w: 215.9, h: 279.4 },
      { key: 'legal', label: 'Legal (216 × 356 mm)', w: 215.9, h: 355.6 }
    ],
    PRINT_FITS: [
      { key: 'page', label: 'Muat 1 halaman' },
      { key: 'none', label: 'Ukuran asli (100%)' }
    ],
    STATUS: {
      draft: { label: 'Draf', tone: 'muted' },
      quote: { label: 'Penawaran', tone: 'info' },
      invoice: { label: 'Ditagih', tone: 'warn' },
      do: { label: 'Dikirim', tone: 'violet' },
      bast: { label: 'Diserahkan', tone: 'teal' },
      paid: { label: 'Lunas', tone: 'ok' },
      cancelled: { label: 'Batal', tone: 'danger' }
    }
  };
  GNG.legal = {}; // { nib: {no, pages: [dataURL]}, pkp: …, npwp: … } — dimuat dari server
})();
