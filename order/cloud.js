/*
 * Gross Nusa Order — login admin & data bersama di Firebase (Authentication + Firestore).
 *
 * - Login memakai email + password. Password tidak pernah ditulis di file website.
 * - Siapa pun boleh mendaftar, tetapi data baru terbuka setelah pemilik menyetujui.
 *   Email pemilik hanya tertulis di Aturan Firestore (firebase/firestore.rules), bukan di sini.
 * - Data tiap perusahaan terpisah: perusahaan/{tech|tangguh|tani}/orders dan .../app.
 * - Jika "Ingat saya" dicentang, data juga disalin ke komputer supaya bisa dipakai offline.
 */
(function () {
  'use strict';
  var GNG = (window.GNG = window.GNG || {});
  var C = GNG.config;
  var U = GNG.util;

  var REMEMBER_KEY = 'gng-remember';
  var ADMIN_KEY = 'gng-admin-uid';
  var BATCH = 400;

  var fb = null; // modul SDK: { app, auth, fs }
  var app = null;
  var auth = null;
  var db = null;
  var cacheMode = '';
  var unsubs = [];
  var handlers = null;
  var ready = false;
  var ordersMap = new Map();
  var appDocs = {}; // settings, letterhead, meta
  var pending = 0;
  var syncFns = [];

  function enabled() {
    var f = C.FIREBASE || {};
    return !!(f.apiKey && f.projectId && f.appId);
  }

  function loadSdk() {
    if (fb) return Promise.resolve(fb);
    var base = C.FIREBASE_SDK;
    return Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-firestore.js')]).then(function (m) {
      fb = { app: m[0], auth: m[1], fs: m[2] };
      return fb;
    });
  }

  function remember() {
    try {
      return localStorage.getItem(REMEMBER_KEY) !== '0';
    } catch (e) {
      return true;
    }
  }
  function setLS(k, v) {
    try {
      if (v == null) localStorage.removeItem(k);
      else localStorage.setItem(k, v);
    } catch (e) {
      /* abaikan */
    }
  }
  function getLS(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  }

  function withTimeout(p, ms, msg) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () {
        var e = new Error(msg || 'Server tidak merespons. Periksa koneksi internet.');
        e.code = 'timeout';
        reject(e);
      }, ms);
      p.then(
        function (v) {
          clearTimeout(t);
          resolve(v);
        },
        function (e) {
          clearTimeout(t);
          reject(e);
        }
      );
    });
  }

  // ---------- pesan galat (Bahasa Indonesia) ----------
  function errorText(e) {
    var code = (e && e.code) || '';
    var map = {
      'auth/invalid-credential': 'Email atau password salah.',
      'auth/wrong-password': 'Email atau password salah.',
      'auth/user-not-found': 'Email atau password salah.',
      'auth/invalid-login-credentials': 'Email atau password salah.',
      'auth/invalid-email': 'Format email tidak valid.',
      'auth/missing-password': 'Password belum diisi.',
      'auth/user-disabled': 'Akun ini dinonaktifkan.',
      'auth/too-many-requests': 'Terlalu banyak percobaan. Tunggu beberapa menit atau gunakan "Lupa password?".',
      'auth/network-request-failed': 'Tidak ada koneksi internet.',
      'auth/email-already-in-use': 'Email ini sudah terdaftar sebagai akun.',
      'auth/weak-password': 'Password terlalu lemah (minimal 8 karakter).',
      'auth/password-does-not-meet-requirements': 'Password belum memenuhi syarat keamanan.',
      'auth/requires-recent-login': 'Demi keamanan, keluar lalu masuk lagi sebelum mengganti password.',
      'auth/operation-not-allowed': 'Metode login ini belum diaktifkan di Firebase.',
      'auth/admin-restricted-operation': 'Pendaftaran akun baru dinonaktifkan di Firebase.',
      'permission-denied': 'Akses ditolak. Akun ini belum disetujui, atau aksesnya sudah dicabut.',
      unavailable: 'Server tidak bisa dihubungi (offline).',
      'failed-precondition': 'Operasi tidak bisa dijalankan saat ini. Tutup tab Gross Nusa Order lain lalu coba lagi.',
      'resource-exhausted': 'Kuota harian Firebase habis. Coba lagi besok.',
      timeout: 'Server tidak merespons. Periksa koneksi internet.'
    };
    if (map[code]) return map[code];
    if (/api-key/.test(code)) return 'Konfigurasi Firebase (apiKey) tidak valid. Periksa bagian FIREBASE di file config.js.';
    var m = (e && e.message) || String(e || 'Terjadi kesalahan.');
    return m.replace(/^Firebase:\s*/, '').replace(/\s*\(auth\/[^)]+\)\.?$/, '');
  }

  // ---------- auth ----------
  async function initAuth() {
    await loadSdk();
    if (!app) {
      app = fb.app.initializeApp(C.FIREBASE);
      auth = fb.auth.initializeAuth(app, {
        persistence: [fb.auth.indexedDBLocalPersistence, fb.auth.browserLocalPersistence, fb.auth.browserSessionPersistence]
      });
      try {
        auth.languageCode = 'id';
      } catch (e) {
        /* abaikan */
      }
    }
    return auth;
  }
  async function currentUser() {
    await initAuth();
    if (auth.authStateReady) await auth.authStateReady();
    else
      await new Promise(function (resolve) {
        var un = fb.auth.onAuthStateChanged(auth, function () {
          setTimeout(function () {
            un();
          }, 0);
          resolve();
        });
      });
    return auth.currentUser;
  }
  function onAuthChange(fn) {
    if (!auth) return function () {};
    return fb.auth.onAuthStateChanged(auth, fn);
  }
  async function signIn(email, password, rememberMe) {
    await initAuth();
    await fb.auth.setPersistence(auth, rememberMe ? fb.auth.indexedDBLocalPersistence : fb.auth.browserSessionPersistence);
    setLS(REMEMBER_KEY, rememberMe ? '1' : '0');
    var cred = await fb.auth.signInWithEmailAndPassword(auth, String(email || '').trim(), password);
    return cred.user;
  }
  /* Akun baru: password dibuat sendiri oleh pendaftar dan langsung dikirim ke Firebase. */
  async function register(email, password) {
    await initAuth();
    await fb.auth.setPersistence(auth, fb.auth.browserSessionPersistence);
    setLS(REMEMBER_KEY, '0');
    var cred = await fb.auth.createUserWithEmailAndPassword(auth, String(email || '').trim(), password);
    return cred.user;
  }
  /* Kirim otomatis sekali per sesi; selebihnya lewat tombol "Kirim ulang email". */
  async function sendFirstVerification(user) {
    var key = 'gng-verif-' + user.uid;
    try {
      if (sessionStorage.getItem(key)) return;
      await fb.auth.sendEmailVerification(user);
      sessionStorage.setItem(key, '1');
    } catch (e) {
      console.warn('[GNG] email verifikasi belum terkirim:', e);
    }
  }
  async function resendVerification() {
    if (!auth || !auth.currentUser) throw new Error('Belum login.');
    await fb.auth.sendEmailVerification(auth.currentUser);
  }
  async function resetPassword(email) {
    await initAuth();
    await fb.auth.sendPasswordResetEmail(auth, String(email || '').trim());
  }
  async function changePassword(current, next) {
    var user = auth && auth.currentUser;
    if (!user) throw new Error('Belum login.');
    var cred = fb.auth.EmailAuthProvider.credential(user.email, current);
    await fb.auth.reauthenticateWithCredential(user, cred);
    await fb.auth.updatePassword(user, next);
  }
  function userInfo() {
    var u = auth && auth.currentUser;
    return u ? { uid: u.uid, email: u.email || '' } : null;
  }

  // ---------- database ----------
  function openDb() {
    if (db) return db;
    var mem = !remember();
    var settings = { ignoreUndefinedProperties: true };
    try {
      settings.localCache = mem ? fb.fs.memoryLocalCache() : fb.fs.persistentLocalCache({ tabManager: fb.fs.persistentMultipleTabManager() });
      db = fb.fs.initializeFirestore(app, settings);
      cacheMode = mem ? 'memory' : 'persistent';
    } catch (e) {
      console.warn('[GNG] cache offline Firestore tidak aktif:', e);
      db = fb.fs.getFirestore(app);
      cacheMode = 'memory';
    }
    return db;
  }

  function isOffline(e) {
    var code = e && e.code;
    return code === 'unavailable' || code === 'timeout' || code === 'auth/network-request-failed' || /offline/i.test((e && e.message) || '');
  }
  /*
   * Buka database untuk user yang sudah login lalu cek haknya.
   * Hasil: { ok, role } atau { ok: false, why: 'verifikasi' | 'menunggu' | 'ditolak' | 'dicabut' }
   * Pendaftar biasa tidak perlu verifikasi email: ia langsung menunggu persetujuan pemilik.
   * Email pemilik wajib diverifikasi sekali, supaya orang lain tidak bisa mendaftar memakai
   * alamat itu lalu mendapat hak menyetujui. Daftar emailnya hanya ada di Aturan Firestore.
   */
  async function openForUser(user) {
    openDb();
    var f = fb.fs;
    try {
      if (!user.emailVerified) await withTimeout(fb.auth.reload(user), 20000);
      if (user.emailVerified) {
        var tok = await withTimeout(user.getIdTokenResult(), 20000);
        if (!tok.claims.email_verified) await withTimeout(user.getIdToken(true), 20000);
      }

      var ref = f.doc(db, 'admins', user.uid);
      var snap = await withTimeout(f.getDoc(ref), 20000);
      var role = snap.exists() ? snap.data().role || 'admin' : '';
      setLS(ADMIN_KEY, role ? user.uid : null);
      var req = f.doc(db, 'pendaftar', user.uid);
      if (role !== 'pemilik' && user.emailVerified) {
        // Aturan Firestore hanya meloloskan langkah ini untuk email pemilik.
        try {
          await withTimeout(f.setDoc(ref, { role: 'pemilik', email: user.email || '', addedAt: new Date().toISOString() }), 20000);
          await withTimeout(f.deleteDoc(req), 20000);
          setLS(ADMIN_KEY, user.uid);
          return { ok: true, role: 'pemilik' };
        } catch (e) {
          if (!e || e.code !== 'permission-denied') throw e;
        }
      }
      if (role) return { ok: true, role: role };
      var rs = await withTimeout(f.getDoc(req), 20000);
      if (rs.exists()) return { ok: false, why: rs.data().status || 'menunggu' };
      try {
        await withTimeout(f.setDoc(req, { email: user.email || '', status: 'menunggu', at: new Date().toISOString() }), 20000);
      } catch (e) {
        // Aturan menolak email pemilik yang belum diverifikasi masuk ke daftar tunggu.
        if (!e || e.code !== 'permission-denied' || user.emailVerified) throw e;
        await sendFirstVerification(user);
        return { ok: false, why: 'verifikasi' };
      }
      return { ok: false, why: 'menunggu' };
    } catch (e) {
      // offline: izinkan jika komputer ini pernah memverifikasi admin yang sama
      if (isOffline(e) && getLS(ADMIN_KEY) === user.uid) return { ok: true, role: 'admin', offline: true };
      throw e;
    }
  }

  function emitSync() {
    syncFns.forEach(function (fn) {
      try {
        fn(pending);
      } catch (e) {
        console.error(e);
      }
    });
  }
  function track(p) {
    pending++;
    emitSync();
    return p.then(
      function () {
        pending--;
        emitSync();
      },
      function (e) {
        pending--;
        emitSync();
        console.error('[GNG] gagal menyimpan ke server:', e);
        if (handlers && handlers.error) handlers.error(e);
      }
    );
  }

  function onOrdersSnap(snap) {
    var changes = [];
    snap.docChanges().forEach(function (ch) {
      var id = ch.doc.id;
      var removed = ch.type === 'removed';
      var data = removed ? null : ch.doc.data();
      if (removed) ordersMap.delete(id);
      else ordersMap.set(id, data);
      changes.push({ type: ch.type, id: id, data: data, local: !!ch.doc.metadata.hasPendingWrites });
    });
    if (ready && handlers && handlers.orders && changes.length) handlers.orders(changes);
  }
  function onAppSnap(snap) {
    var changed = [];
    snap.docChanges().forEach(function (ch) {
      var id = ch.doc.id;
      if (ch.type === 'removed') delete appDocs[id];
      else appDocs[id] = ch.doc.data();
      if (!ch.doc.metadata.hasPendingWrites) changed.push(id);
    });
    if (ready && handlers && handlers.app && changed.length) handlers.app(changed);
  }

  function col(name) {
    return fb.fs.collection(db, 'perusahaan', GNG.company.key, name);
  }
  /* Mulai mendengarkan perubahan data. Selesai setelah data awal (cache/server) tersedia. */
  function start(h) {
    handlers = h || {};
    return new Promise(function (resolve, reject) {
      var gotOrders = false;
      var gotApp = false;
      var done = false;
      function check() {
        if (!done && gotOrders && gotApp) {
          done = true;
          ready = true;
          resolve();
        }
      }
      function fail(e) {
        if (!done) {
          done = true;
          reject(e);
        } else if (handlers.error) handlers.error(e);
      }
      unsubs.push(
        fb.fs.onSnapshot(
          col('orders'),
          function (snap) {
            onOrdersSnap(snap);
            gotOrders = true;
            check();
          },
          fail
        )
      );
      unsubs.push(
        fb.fs.onSnapshot(
          col('app'),
          function (snap) {
            onAppSnap(snap);
            gotApp = true;
            check();
          },
          fail
        )
      );
    });
  }

  function buildSettings() {
    var s = U.mergeDeep(U.clone(C.DEFAULT_SETTINGS), U.clone(appDocs.settings) || {});
    var lh = appDocs.letterhead && appDocs.letterhead.dataUrl;
    s.company.letterhead = lh || '';
    return s;
  }
  async function signOut() {
    unsubs.forEach(function (u) {
      try {
        u();
      } catch (e) {
        /* abaikan */
      }
    });
    unsubs = [];
    ready = false;
    handlers = null;
    if (db && pending > 0 && navigator.onLine) {
      // kirim dulu perubahan terakhir (masih dengan login aktif) sebelum keluar & cache dihapus
      try {
        await withTimeout(fb.fs.waitForPendingWrites(db), 8000);
      } catch (e) {
        console.warn('[GNG] sebagian perubahan belum terkirim:', e);
      }
    }
    setLS(ADMIN_KEY, null);
    try {
      if (auth) await fb.auth.signOut(auth);
    } catch (e) {
      console.warn(e);
    }
    if (db) {
      var persistent = cacheMode === 'persistent';
      try {
        await fb.fs.terminate(db);
        if (persistent) await fb.fs.clearIndexedDbPersistence(db);
      } catch (e) {
        console.warn('[GNG] cache offline tidak bisa dibersihkan (mungkin masih terbuka di tab lain):', e);
      }
      db = null;
    }
    ordersMap.clear();
    appDocs = {};
  }

  // ---------- admin ----------
  async function listAdmins() {
    var snap = await withTimeout(fb.fs.getDocs(fb.fs.collection(db, 'admins')), 20000);
    return snap.docs.map(function (d) {
      return Object.assign({ uid: d.id }, d.data());
    });
  }
  async function listRequests() {
    var snap = await withTimeout(fb.fs.getDocs(fb.fs.collection(db, 'pendaftar')), 20000);
    return snap.docs.map(function (d) {
      return Object.assign({ uid: d.id }, d.data());
    });
  }
  function commit(fn) {
    var b = fb.fs.writeBatch(db);
    fn(b, function (name, uid) {
      return fb.fs.doc(db, name, uid);
    });
    return withTimeout(b.commit(), 30000);
  }
  function approve(uid, email) {
    return commit(function (b, ref) {
      b.set(ref('admins', uid), { role: 'admin', email: email, addedAt: new Date().toISOString(), addedBy: (userInfo() || {}).email || '' });
      b.delete(ref('pendaftar', uid));
    });
  }
  function reqDoc(email, status) {
    return { email: email, status: status, at: new Date().toISOString() };
  }
  function reject(uid, email) {
    return commit(function (b, ref) {
      b.set(ref('pendaftar', uid), reqDoc(email, 'ditolak'));
    });
  }
  function removeAdmin(uid, email) {
    return commit(function (b, ref) {
      b.delete(ref('admins', uid));
      b.set(ref('pendaftar', uid), reqDoc(email, 'dicabut'));
    });
  }

  /* Pemilik menunjuk admin sebagai Manajer (boleh menyetujui pengeluaran) atau mengembalikannya. */
  function setRole(uid, email, role) {
    return withTimeout(fb.fs.setDoc(fb.fs.doc(db, 'admins', uid), { role: role, email: email, roleBy: (userInfo() || {}).email || '' }, { merge: true }), 20000);
  }

  // ---------- payroll & kas ----------
  /* Transaksi hanya bisa diubah saat online: setiap langkah membaca data terbaru di server dulu,
     lalu diperiksa lagi oleh Aturan Firestore (siapa, kapan, dan status sebelumnya). */
  function plain(v) {
    if (v && typeof v.toDate === 'function') return v.toDate().toISOString();
    if (Array.isArray(v)) return v.map(plain);
    if (v && typeof v === 'object') {
      var o = {};
      Object.keys(v).forEach(function (k) {
        o[k] = plain(v[k]);
      });
      return o;
    }
    return v;
  }
  function ttd(x) {
    var u = auth.currentUser;
    return Object.assign({ uid: u.uid, oleh: u.email, pada: fb.fs.serverTimestamp() }, x);
  }
  function jejak(aksi, ket) {
    return { at: new Date().toISOString(), oleh: auth.currentUser.email, aksi: aksi, ket: ket || '' };
  }
  function perluOnline() {
    if (!navigator.onLine) throw new Error('Sedang offline. Transaksi kas hanya bisa disimpan saat ada internet.');
  }
  function tulisBukti(tulis, kasId, halaman) {
    (halaman || []).forEach(function (h) {
      tulis(fb.fs.doc(col('bukti'), h.id), ttd({ kas: kasId, url: h.url }));
    });
  }
  function ubahKas(id, fn) {
    perluOnline();
    var ref = fb.fs.doc(col('kas'), id);
    return withTimeout(
      fb.fs.runTransaction(db, async function (tx) {
        var s = await tx.get(ref);
        if (!s.exists()) throw new Error('Transaksi ini sudah dihapus.');
        var d = s.data();
        var ket = fn(d, tx);
        d.riwayat = d.riwayat.concat(jejak(ket[0], ket[1]));
        d.ubah = fb.fs.serverTimestamp();
        tx.set(ref, d);
      }),
      45000
    );
  }
  function syarat(ok, pesan) {
    if (!ok) throw new Error(pesan || 'Status transaksi sudah berubah. Buka lagi untuk melihat yang terbaru.');
  }
  var kas = {
    start: function (onChange, onError) {
      unsubs.push(
        fb.fs.onSnapshot(
          col('kas'),
          function (snap) {
            onChange(
              snap.docChanges().map(function (ch) {
                return { type: ch.type, id: ch.doc.id, data: ch.type === 'removed' ? null : plain(ch.doc.data({ serverTimestamps: 'estimate' })) };
              })
            );
          },
          onError
        )
      );
    },
    tambah: function (d, halaman) {
      perluOnline();
      var b = fb.fs.writeBatch(db);
      tulisBukti(b.set.bind(b), d.id, halaman);
      b.set(
        fb.fs.doc(col('kas'), d.id),
        Object.assign({}, d, { versi: 1, pengaju: ttd(), ubah: fb.fs.serverTimestamp(), riwayat: [jejak(d.arah === 'in' ? 'Dicatat' : 'Diajukan', '')] })
      );
      return withTimeout(b.commit(), 60000);
    },
    /* versi: versi yang dibuka di formulir; bila sudah diubah orang lain, simpan dibatalkan */
    ubah: function (id, isi, versi, ket, halaman) {
      return ubahKas(id, function (d, tx) {
        syarat(d.versi === versi && ['diajukan', 'ditolak', 'diterima'].indexOf(d.status) >= 0);
        var ulang = d.status === 'ditolak';
        ['putusan', 'bayar', 'batal'].forEach(function (k) {
          delete d[k];
        });
        Object.assign(d, isi, { versi: d.versi + 1, status: d.arah === 'in' ? 'diterima' : 'diajukan' });
        tulisBukti(tx.set.bind(tx), id, halaman);
        return [ulang ? 'Diajukan ulang' : 'Diubah', ket];
      });
    },
    putuskan: function (id, versi, hasil, catatan) {
      return ubahKas(id, function (d) {
        syarat(d.versi === versi && (d.status === 'diajukan' || (d.status === 'disetujui' && hasil === 'ditolak')));
        d.status = hasil;
        d.putusan = ttd({ hasil: hasil, catatan: catatan || '', versi: versi });
        return [hasil === 'disetujui' ? 'Disetujui' : 'Ditolak', catatan];
      });
    },
    bayar: function (id, tgl, metode, halaman) {
      return ubahKas(id, function (d, tx) {
        syarat(d.status === 'disetujui');
        d.status = 'dibayar';
        d.bayar = ttd({ tgl: tgl, metode: metode || '', bukti: (halaman || []).map(function (h) { return h.id; }) });
        tulisBukti(tx.set.bind(tx), id, halaman);
        return ['Dibayar', (metode || '') + ' ' + tgl];
      });
    },
    batalBayar: function (id, alasan) {
      return ubahKas(id, function (d) {
        syarat(d.status === 'dibayar');
        d.status = 'disetujui';
        delete d.bayar;
        return ['Pembayaran dibatalkan', alasan];
      });
    },
    batalkan: function (id, alasan) {
      return ubahKas(id, function (d) {
        syarat(['diajukan', 'ditolak', 'diterima'].indexOf(d.status) >= 0);
        d.status = 'batal';
        d.batal = ttd({ alasan: alasan });
        return ['Dibatalkan', alasan];
      });
    },
    /* Bukti dicari di server, karena bukti lama bisa sudah tidak tercantum (pembayaran dibatalkan atau foto diganti). */
    hapus: async function (id) {
      perluOnline();
      var s = await withTimeout(fb.fs.getDocs(fb.fs.query(col('bukti'), fb.fs.where('kas', '==', id))), 60000);
      var b = fb.fs.writeBatch(db);
      s.docs.forEach(function (x) {
        b.delete(x.ref);
      });
      b.delete(fb.fs.doc(col('kas'), id));
      return withTimeout(b.commit(), 30000);
    },
    bukti: function (ids) {
      return Promise.all(
        ids.map(async function (x) {
          var s = await withTimeout(fb.fs.getDoc(fb.fs.doc(col('bukti'), x)), 30000);
          var url = s.exists() ? s.data().url : '';
          return /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(url) ? url : '';
        })
      );
    }
  };

  // ---------- penyimpanan (antarmuka sama dengan GNG.store lokal) ----------
  function orderRef(id) {
    return fb.fs.doc(col('orders'), id);
  }
  function appRef(id) {
    return fb.fs.doc(col('app'), id);
  }
  function commitInBatches(ops) {
    // ops: [{ ref, data }] (data null = hapus). Ditulis lokal seketika, dikirim ke server di latar belakang.
    for (var i = 0; i < ops.length; i += BATCH) {
      var b = fb.fs.writeBatch(db);
      ops.slice(i, i + BATCH).forEach(function (op) {
        if (op.data == null) b.delete(op.ref);
        else b.set(op.ref, op.data);
      });
      track(b.commit());
    }
  }
  function writeSettings(s) {
    var copy = U.clone(s);
    var lh = (copy.company && copy.company.letterhead) || '';
    if (copy.company) copy.company.letterhead = '';
    appDocs.settings = U.clone(copy);
    track(fb.fs.setDoc(appRef('settings'), copy));
    var cur = (appDocs.letterhead && appDocs.letterhead.dataUrl) || '';
    if (lh !== cur) {
      if (lh) {
        appDocs.letterhead = { dataUrl: lh, updatedAt: new Date().toISOString() };
        track(fb.fs.setDoc(appRef('letterhead'), appDocs.letterhead));
      } else {
        delete appDocs.letterhead;
        track(fb.fs.deleteDoc(appRef('letterhead')));
      }
    }
  }
  /* Legalitas: satu dokumen per lembar. Katalog: satu dokumen berisi teks JSON. */
  function readMeta(key) {
    if (key === 'master') return appDocs.master ? JSON.parse(appDocs.master.json) : undefined;
    if (key === 'legal') {
      if (!appDocs.legal) return undefined;
      var out = {};
      Object.keys(appDocs.legal).forEach(function (k) {
        var d = appDocs.legal[k];
        var pages = [];
        for (var i = 0; i < d.n; i++) {
          var p = appDocs['legal_' + k + '_' + i];
          if (p) pages.push(p.dataUrl);
        }
        out[k] = { no: d.no || '', pages: pages };
      });
      return out;
    }
    return appDocs.meta ? appDocs.meta[key] : undefined;
  }
  function putApp(id, data) {
    if (data) appDocs[id] = data;
    else delete appDocs[id];
    track(data ? fb.fs.setDoc(appRef(id), data) : fb.fs.deleteDoc(appRef(id)));
  }
  async function writeLegal(legal) {
    var index = {};
    for (var k of Object.keys(legal || {})) {
      var pages = legal[k].pages || [];
      index[k] = { no: legal[k].no || '', n: pages.length };
      for (var i = 0; i < pages.length; i++) {
        var url = await GNG.fitForCloud(pages[i]);
        var id = 'legal_' + k + '_' + i;
        if (!appDocs[id] || appDocs[id].dataUrl !== url) putApp(id, { dataUrl: url });
      }
      for (var j = pages.length; appDocs['legal_' + k + '_' + j]; j++) putApp('legal_' + k + '_' + j, null);
    }
    putApp('legal', index);
  }
  function validOrder(o) {
    return o && typeof o === 'object' && typeof o.id === 'string' && o.id && !/\//.test(o.id) && Array.isArray(o.items);
  }

  var store = {
    volatile: false,
    cloud: true,
    init: function () {
      return Promise.resolve();
    },
    loadSettings: function () {
      return Promise.resolve(buildSettings());
    },
    saveSettings: function (s) {
      writeSettings(s);
      return Promise.resolve();
    },
    getMeta: function (key) {
      return Promise.resolve(readMeta(key));
    },
    setMeta: async function (key, val) {
      if (key === 'legal') return writeLegal(val);
      if (key === 'master') return putApp('master', { json: JSON.stringify(val) });
      var o = {};
      o[key] = val;
      appDocs.meta = Object.assign({}, appDocs.meta || {}, o);
      track(fb.fs.setDoc(appRef('meta'), o, { merge: true }));
    },
    listOrders: function () {
      return Promise.resolve(
        Array.from(ordersMap.values()).map(function (o) {
          return U.clone(o);
        })
      );
    },
    saveOrder: function (o) {
      return store.saveOrders([o]);
    },
    saveOrders: function (list) {
      list.forEach(function (o) {
        var data = U.clone(o);
        ordersMap.set(o.id, data);
        track(fb.fs.setDoc(orderRef(o.id), data));
      });
      return Promise.resolve();
    },
    deleteOrder: function (id) {
      ordersMap.delete(id);
      track(fb.fs.deleteDoc(orderRef(id)));
      return Promise.resolve();
    },
    clearAll: function () {
      var ops = Array.from(ordersMap.keys()).map(function (id) {
        return { ref: orderRef(id), data: null };
      });
      Object.keys(appDocs).forEach(function (k) {
        ops.push({ ref: appRef(k), data: null });
      });
      ordersMap.clear();
      appDocs = {};
      commitInBatches(ops);
      return Promise.resolve();
    },
    exportBackup: function () {
      return Promise.resolve({
        app: 'gng-order',
        version: 1,
        appVersion: C.APP_VERSION,
        exportedAt: new Date().toISOString(),
        settings: appDocs.settings ? buildSettings() : null,
        orders: Array.from(ordersMap.values()).map(function (o) {
          return U.clone(o);
        }),
        company: GNG.company.key,
        legal: readMeta('legal') || {},
        master: readMeta('master') || null
      });
    },
    /* mode: 'merge' (gabungkan, ID sama ditimpa) atau 'replace' (hapus semua lalu isi) */
    importBackup: async function (data, mode) {
      if (!data || data.app !== 'gng-order' || !Array.isArray(data.orders)) {
        throw new Error('File ini bukan backup Gross Nusa Order.');
      }
      var orders = data.orders.filter(validOrder);
      if (mode === 'replace') await store.clearAll();
      if (data.settings && (mode === 'replace' || data.importSettings)) {
        writeSettings(U.mergeDeep(U.clone(C.DEFAULT_SETTINGS), U.clone(data.settings)));
      }
      if (mode === 'replace' || data.importSettings) {
        if (data.legal && Object.keys(data.legal).length) await writeLegal(data.legal);
        if (data.master) putApp('master', { json: JSON.stringify(data.master) });
      }
      var ops = orders.map(function (o) {
        var c = U.clone(o);
        ordersMap.set(c.id, c);
        return { ref: orderRef(c.id), data: c };
      });
      commitInBatches(ops);
      return { orders: orders.length, skipped: data.orders.length - orders.length };
    },
    persist: function () {
      return Promise.resolve(true);
    },
    persisted: function () {
      return Promise.resolve(true);
    }
  };

  GNG.cloud = {
    enabled: enabled,
    initAuth: initAuth,
    currentUser: currentUser,
    onAuthChange: onAuthChange,
    signIn: signIn,
    signOut: signOut,
    register: register,
    resendVerification: resendVerification,
    resetPassword: resetPassword,
    changePassword: changePassword,
    userInfo: userInfo,
    openForUser: openForUser,
    start: start,
    buildSettings: buildSettings,
    isEmpty: function () {
      return !ordersMap.size && !Object.keys(appDocs).length;
    },
    readMeta: readMeta,
    listAdmins: listAdmins,
    listRequests: listRequests,
    approve: approve,
    reject: reject,
    removeAdmin: removeAdmin,
    setRole: setRole,
    kas: kas,
    errorText: errorText,
    pending: function () {
      return pending;
    },
    meta: function (key) {
      return appDocs.meta ? appDocs.meta[key] : undefined;
    },
    onSync: function (fn) {
      syncFns.push(fn);
    },
    cacheMode: function () {
      return cacheMode;
    },
    store: store
  };
})();
