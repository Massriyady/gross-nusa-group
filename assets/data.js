/*
 * ISI WEBSITE GROSS NUSA GROUP
 * Semua teks website diubah dari file ini. Tidak perlu menyentuh file lain.
 *
 * FOTO & LOGO: cukup taruh file di folder assets dengan nama yang tepat (lihat PANDUAN.md).
 * Selama filenya belum ada, website menampilkan ikon / ilustrasi pengganti.
 */
window.SITE = {
  grup: {
    nama: 'Gross Nusa Group',
    logo: 'assets/logo-tech.png', // ganti bila sudah ada logo khusus grup
    ringkas: 'Tiga perusahaan dari Sulawesi Selatan yang saling melengkapi: manufaktur logam, konstruksi, dan agroindustri.',
    prinsip: 'Quality, Passion & Honesty to serve customers is our work culture',
    visi: 'Menjadi perusahaan yang berkembang secara dinamis sesuai dengan kebutuhan pelanggan di Indonesia.',
    misi: [
      'Memberikan pelayanan yang berkualitas kepada pelanggan dengan mengutamakan kualitas produk.',
      'Melakukan perbaikan terus-menerus dengan penuh semangat.',
      'Menjaga kejujuran dan disiplin dalam menjalankan kepercayaan pelanggan.'
    ],
    email: 'grossnusatech@gmail.com',
    whatsapp: '6285399009824', // WhatsApp Direktur: semua tombol chat dan Permohonan Penawaran menuju nomor ini
    profilPdf: 'assets/company-profile-gross-nusa-group.pdf',
    kantor: [
      { nama: 'Kantor Pusat', alamat: 'Jl. Pacerakkang No. 212, Daya, Kota Makassar, Sulawesi Selatan', telp: '+62 853 9900 9824' },
      { nama: 'Kantor Cabang', alamat: 'Jl. Poros Malino KM 30, Pakatto, Kab. Gowa, Sulawesi Selatan', telp: '+62 852 5538 9090' }
    ]
  },

  slide: [
    { scene: 'grup', foto: 'hero-grup', judul: 'Satu grup, dari bengkel hingga ladang', teks: 'Manufaktur logam, konstruksi, dan agroindustri dalam satu atap Gross Nusa Group', link: 'perusahaan.html', tombol: 'Kenali grup kami' },
    { scene: 'tech', foto: 'hero-tech', judul: 'Presisi di setiap putaran mesin', teks: 'Gross Nusa Tech mengerjakan welding, frais, lathe, dan milling untuk kebutuhan industri', link: 'tech.html', tombol: 'Gross Nusa Tech' },
    { scene: 'tangguh', foto: 'hero-tangguh', judul: 'Membangun dengan rangka yang tangguh', teks: 'Gross Nusa Tangguh menangani MEP, pekerjaan sipil, dan pengadaan material bangunan', link: 'tangguh.html', tombol: 'Gross Nusa Tangguh' },
    { scene: 'tani', foto: 'hero-tani', judul: 'Dari serat alam menjadi material masa depan', teks: 'Gross Nusa Tani mengolah hasil agro dan memproduksi komposit berbasis serat alam', link: 'tani.html', tombol: 'Gross Nusa Tani' }
  ],

  perusahaan: [
    {
      key: 'tech',
      nama: 'CV Gross Nusa Tech',
      pendek: 'Gross Nusa Tech',
      bidang: 'Manufaktur Logam',
      logo: 'assets/logo-tech.png',
      icon: 'gear',
      judul: 'Manufaktur logam untuk industri',
      tentang: [
        'CV Gross Nusa Tech memulai usaha pada 1 Desember 2020 di Makassar. Kami bergerak di bidang manufaktur logam: welding, frais, lathe, dan milling, baik dengan mesin CNC maupun mesin konvensional.',
        'Pekerjaan kami mencakup pembuatan part khusus, reparasi produk logam pabrikasi, serta pembuatan, instalasi, dan commissioning mesin industri.'
      ],
      layanan: [
        { icon: 'weld', nama: 'Welding', teks: 'Pengelasan dan fabrikasi rangka, dudukan mesin, serta struktur baja dan stainless steel.', foto: 'tech-las' },
        { icon: 'lathe', nama: 'Lathe (bubut)', teks: 'Pembubutan shaft, baut khusus, flange, dan part silindris, presisi maupun non-presisi.', foto: 'tech-bubut' },
        { icon: 'mill', nama: 'Frais & milling', teks: 'Pengefraisan part kustom dengan mesin CNC dan konvensional sesuai gambar kerja.', foto: 'tech-milling' },
        { icon: 'gear', nama: 'Mesin industri', teks: 'Pembuatan hingga commissioning mesin pencacah plastik, penggiling dan pencuci buah kopi, serta ekstraksi serat bambu.', foto: 'tech-pencacah' },
        { icon: 'wrench', nama: 'Reparasi & perawatan', teks: 'Reparasi produk logam pabrikasi dan perawatan mesin perkakas.', foto: 'tech-perawatan' },
        { icon: 'box', nama: 'Pengadaan part', teks: 'Pengadaan komponen mesin, alat, dan bahan industri, termasuk pintu cold storage dan partisi ruangan.', foto: 'tech-sliding-door' }
      ],
      galeri: [
        ['tech-mesin-cnc', 'Mesin CNC'], ['tech-las', 'Area pengelasan'], ['tech-baut', 'Baut khusus'], ['tech-part', 'Part kustom'],
        ['tech-disk', 'Turbine disk runner'], ['tech-frame', 'Rangka stainless steel'], ['tech-pencacah', 'Mesin pencacah plastik'], ['tech-pencuci-kopi', 'Mesin pencuci buah kopi'],
        ['tech-serat-bambu', 'Mesin ekstraksi serat bambu'], ['tech-clean-room', 'Clean room'], ['tech-exhaust', 'Exhaust unit'], ['tech-assembly', 'Area perakitan']
      ],
      kbli: [['25920', 'Jasa industri untuk berbagai pengerjaan khusus logam dan barang dari logam'], ['33119', 'Reparasi produk logam pabrikasi lainnya'], ['47791', 'Perdagangan eceran mesin pertanian dan perlengkapannya']],
      mitra: ['Phillips Seafood', 'Raja Reman Solusi', 'Politeknik ATI Makassar', 'Akademi Komunitas Industri Manufaktur Bantaeng', 'PUPR']
    },
    {
      key: 'tangguh',
      nama: 'CV Gross Nusa Tangguh',
      pendek: 'Gross Nusa Tangguh',
      bidang: 'Konstruksi & Pengadaan',
      logo: 'assets/logo-tangguh.png',
      icon: 'crane',
      judul: 'Konstruksi MEP, sipil, dan material bangunan',
      tentang: [
        'CV Gross Nusa Tangguh bergerak di bidang konstruksi: mekanikal, elektrikal, dan plumbing (MEP), pekerjaan sipil, serta pengadaan material bangunan.',
        'Sebagai bagian dari Gross Nusa Group, kebutuhan fabrikasi logam di lapangan dapat dikerjakan bersama bengkel Gross Nusa Tech.'
      ],
      layanan: [
        { icon: 'duct', nama: 'Mekanikal', teks: 'Instalasi tata udara, ducting, exhaust, dan peralatan mekanikal gedung.', foto: 'tangguh-mekanikal' },
        { icon: 'bolt', nama: 'Elektrikal', teks: 'Instalasi daya, panel, penerangan, dan jalur kabel bangunan.', foto: 'tangguh-elektrikal' },
        { icon: 'pipe', nama: 'Plumbing', teks: 'Jaringan air bersih, air kotor, sanitasi, dan perpipaan.', foto: 'tangguh-plumbing' },
        { icon: 'build', nama: 'Pekerjaan sipil', teks: 'Pembangunan dan renovasi gedung, struktur, serta pekerjaan akhir.', foto: 'tangguh-sipil' },
        { icon: 'brick', nama: 'Material bangunan', teks: 'Pengadaan besi, bata ringan, semen, pipa, dan material bangunan lainnya.', foto: 'tangguh-material' }
      ],
      galeri: [['tangguh-1', 'Pemasangan rangka plafon'], ['tangguh-2', 'Pemasangan exhaust hood'], ['tangguh-3', 'Koridor gedung']]
    },
    {
      key: 'tani',
      nama: 'CV Gross Nusa Tani',
      pendek: 'Gross Nusa Tani',
      bidang: 'Agro & Komposit Serat Alam',
      logo: 'assets/logo-tani.png',
      icon: 'leaf',
      judul: 'Agroindustri dan komposit serat alam',
      tentang: [
        'CV Gross Nusa Tani bergerak di bidang agro, yaitu pertanian dan perkebunan, serta pengolahan material hasil agro.',
        'Kami juga mengembangkan material komposit dari serat alam, mulai dari penyiapan serat hingga produksi komponen komposit.'
      ],
      layanan: [
        { icon: 'leaf', nama: 'Pertanian & perkebunan', teks: 'Kegiatan budidaya serta penyediaan hasil pertanian dan perkebunan.', foto: 'tani-kebun' },
        { icon: 'process', nama: 'Pengolahan material agro', teks: 'Pengolahan hasil dan produk samping agro menjadi bahan yang siap digunakan.', foto: 'tani-olah' },
        { icon: 'fiber', nama: 'Material serat alam', teks: 'Penyiapan serat alam sebagai bahan penguat komposit.', foto: 'tani-serat' },
        { icon: 'panel', nama: 'Produksi komposit', teks: 'Pembuatan produk komposit berbasis serat alam sesuai kebutuhan pelanggan.', foto: 'tani-komposit' }
      ],
      galeri: [['tani-1', 'Perendaman serat alam'], ['tani-2', 'Penjemuran serat alam'], ['tani-3', 'Mesin press komposit'], ['tani-4', 'Panel komposit serat alam'], ['tani-5', 'Sampel uji serat alam']]
    }
  ],

  jejak: [
    { bulan: 'Jul', tahun: '2023', judul: 'Pengukuhan sebagai Pengusaha Kena Pajak', teks: 'CV Gross Nusa Tech dikukuhkan sebagai PKP dan dapat menerbitkan faktur pajak.', foto: 'jejak-2023', icon: 'doc' },
    { bulan: '', tahun: '2022', judul: 'Mesin pengolahan untuk petani dan pengrajin', teks: 'Mesin pulper kopi di Kab. Bantaeng, penggiling padi di Kab. Maros, dan mesin cetak batako di Kab. Jeneponto.', foto: 'tech-pencuci-kopi', icon: 'gear' },
    { bulan: '', tahun: '2021', judul: 'Proyek pertama: suku cadang mesin agro', teks: 'Pembuatan blade, flange, dan suku cadang presisi.', foto: 'tech-baut', icon: 'lathe' },
    { bulan: 'Des', tahun: '2020', judul: 'CV Gross Nusa Tech memulai usaha', teks: 'Berdiri di tengah pandemi dengan fokus pada mesin dan suku cadang agroindustri.', foto: 'tech-workshop', icon: 'wrench' }
  ]
};
