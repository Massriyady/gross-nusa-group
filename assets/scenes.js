/* Ilustrasi latar (SVG). Dipakai selama foto hero-*.jpg belum diunggah. */
(function () {
  'use strict';
  function svg(id, inner) {
    return '<svg class="scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + inner.replace(/@/g, id) + '</svg>';
  }
  function rep(n, f) {
    var s = '';
    for (var i = 0; i < n; i++) s += f(i);
    return s;
  }
  function grad(id, a, b, extra) {
    return '<linearGradient id="' + id + '" ' + (extra || 'x1="0" y1="0" x2="0" y2="1"') + '><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>';
  }

  function tech(id) {
    var teeth = rep(3, function (i) {
      var a = i * 120 - 30;
      return '<g transform="rotate(' + a + ')"><rect x="70" y="-46" width="150" height="92" rx="6" fill="#5b6a85"/><rect x="70" y="-46" width="150" height="30" rx="6" fill="#8a9ab6"/><rect x="58" y="-30" width="40" height="60" fill="#39465e"/></g>';
    });
    var sparks = rep(46, function (i) {
      var a = -0.15 - (i * 0.618 % 1) * 1.5;
      var r = 60 + (i * 97) % 330;
      var x = Math.cos(a) * r, y = Math.sin(a) * r + r * r / 900;
      var l = 10 + (i * 31) % 30;
      return '<path d="M' + x.toFixed(0) + ' ' + y.toFixed(0) + 'l' + (Math.cos(a) * l).toFixed(0) + ' ' + (Math.sin(a) * l + 6).toFixed(0) + '" stroke="' + (i % 3 ? '#ffc53d' : '#fff1c2') + '" stroke-width="' + (1.5 + i % 3) + '" stroke-linecap="round"/>';
    });
    return svg(id,
      '<defs>' + grad('@a', '#1b2350', '#0c1130') + grad('@s', '#e9eef7', '#56637c') + grad('@m', '#3a4668', '#1b2342') +
      '<radialGradient id="@g"><stop offset="0" stop-color="#ffd76a"/><stop offset=".25" stop-color="#ff9d2e" stop-opacity=".55"/><stop offset="1" stop-color="#ff9d2e" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="1600" height="900" fill="url(#@a)"/>' +
      rep(6, function (i) { return '<path d="M' + (760 + i * 150) + ' 0h70v300h-70z" fill="#27306a" opacity=".55"/>'; }) +
      '<path d="M0 760h1600v140H0z" fill="#0a0e28"/><path d="M620 700h980v70H620z" fill="#232c55"/><path d="M620 700h980v12H620z" fill="#4a5789"/>' +
      '<path d="M1210 90h390v620h-390q-30 0-30-30V120q0-30 30-30z" fill="url(#@m)"/><path d="M1240 130h320v70h-320z" fill="#fbb03b"/><path d="M1240 130h320v14h-320z" fill="#ffd27a"/>' +
      '<rect x="1440" y="240" width="130" height="190" rx="8" fill="#101736"/><rect x="1454" y="256" width="102" height="66" rx="4" fill="#5cc6e8"/>' +
      rep(9, function (i) { return '<circle cx="' + (1472 + (i % 3) * 33) + '" cy="' + (348 + Math.floor(i / 3) * 27) + '" r="8" fill="' + ['#ed1c24', '#fbb03b', '#00a651'][i % 3] + '"/>'; }) +
      '<g transform="translate(1180 430)"><circle r="235" fill="#1a2142"/><circle r="222" fill="#47557a"/><path d="M-222 0a222 222 0 0 1 444 0" fill="#66769d"/><circle r="172" fill="#2b365a"/>' + teeth + '<circle r="72" fill="#222b49"/></g>' +
      '<path d="M760 372h420v116H760z" fill="url(#@s)"/><path d="M760 388h420v14H760z" fill="#fff" opacity=".7"/><path d="M690 392h70v76h-70z" fill="url(#@s)"/><ellipse cx="690" cy="430" rx="14" ry="38" fill="#c8d2e4"/>' +
      '<path d="M830 640h250v60H830zM900 540h70v110h-70z" fill="#323d66"/><path d="M885 500h100l-22 48h-56z" fill="#7d8cad"/><path d="M925 486l26 34h-52z" fill="#fbb03b"/>' +
      '<circle cx="925" cy="488" r="260" fill="url(#@g)"/><g transform="translate(925 488)" fill="none">' + sparks + '</g>');
  }

  function tangguh(id) {
    var floors = rep(6, function (f) {
      var y = 700 - f * 96;
      return '<path d="M900 ' + y + 'h430v16H900z" fill="#dfe7ee"/><path d="M900 ' + (y + 16) + 'h430v8H900z" fill="#8ba0b3"/>' +
        rep(5, function (c) { return '<path d="M' + (912 + c * 98) + ' ' + (y + 24) + 'h16v72h-16z" fill="#b7c6d3"/>'; }) +
        (f < 3 ? rep(4, function (c) { return '<path d="M' + (936 + c * 98) + ' ' + (y + 34) + 'h66v50h-66z" fill="' + ((c + f) % 3 ? '#2f6f96' : '#ffcf66') + '"/>'; }) : '') +
        '<path d="M900 ' + (y + 30) + 'h430" stroke="' + (f % 2 ? '#ed1c24' : '#fbb03b') + '" stroke-width="5"/>';
    });
    var lattice = function (x, y, w, n, vert) {
      return rep(n, function (i) {
        return vert ? '<path d="M' + x + ' ' + (y + i * w) + 'l' + w + ' ' + w + 'M' + (x + w) + ' ' + (y + i * w) + 'l-' + w + ' ' + w + '"/>' : '<path d="M' + (x + i * w) + ' ' + (y + w) + 'l' + w / 2 + ' -' + w + 'l' + w / 2 + ' ' + w + '"/>';
      });
    };
    return svg(id,
      '<defs>' + grad('@a', '#0d3b5c', '#f2a65a') + '</defs><rect width="1600" height="900" fill="url(#@a)"/>' +
      '<circle cx="1120" cy="600" r="150" fill="#ffd98f" opacity=".8"/>' +
      '<path d="M0 640h90V520h110v90h70V470h120v150h90V560h130v90h110V500h100v160h900v240H0z" fill="#23506f" opacity=".6"/>' +
      '<path d="M0 740h260v-80h150v70h240v-50h160v80h790v140H0z" fill="#153c57" opacity=".85"/><g transform="translate(0 112) scale(1 .86)">' + floors +
      '<g stroke="#ffb52e" stroke-width="7" fill="none"><path d="M1410 120v680M1450 120v680"/>' + lattice(1410, 120, 40, 17, true) +
      '<path d="M760 120h760M790 80h690l40 40"/>' + lattice(760, 80, 40, 18) + '<path d="M1430 80V20L820 92M1430 20l90 90" stroke-width="4"/></g>' +
      '<path d="M1480 124h60v62h-60z" fill="#5b6a78"/><path d="M1452 124h44v46h-44z" fill="#f4f7fa"/><path d="M900 124v168" stroke="#12283a" stroke-width="4"/><path d="M850 292h100v16H850zM858 308h84v10h-84z" fill="#ed1c24"/></g>' +
      '<path d="M0 806h1600v94H0z" fill="#0b2536"/><g fill="none" stroke-linecap="round" stroke-width="26"><path d="M620 846h330q30 0 30-30v-40" stroke="#2f8fc0"/><path d="M620 876h420q30 0 30-30v-70" stroke="#ed1c24"/></g>');
  }

  function tani(id) {
    var rows = rep(15, function (i) {
      var x = 420 + i * 110;
      return '<path d="M1010 560C' + (1010 + (x - 1010) * .35) + ' 640 ' + (1010 + (x - 1010) * 1.1) + ' 760 ' + (1010 + (x - 1010) * 2.1) + ' 900" stroke="' + (i % 2 ? '#2f7d32' : '#79b83b') + '" stroke-width="' + (22 + Math.abs(i - 7) * 2) + '" fill="none"/>';
    });
    var palm = function (x, y, s, c) {
      return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-8 0q14-150 0-300h16q16 150 6 300z" fill="#4a3420"/>' +
        [-165, -140, -110, -75, -45, -20, 10].map(function (a) {
          return '<path transform="translate(0 -300) rotate(' + a + ')" d="M0 0Q80-40 190 40Q90 10 0 14z" fill="' + c + '"/>';
        }).join('') + '<circle cx="-10" cy="-288" r="15" fill="#7a4d1d"/><circle cx="14" cy="-282" r="15" fill="#935f27"/></g>';
    };
    return svg(id,
      '<defs>' + grad('@a', '#0f5d63', '#ffe2a0') + grad('@h', '#3f8f5a', '#1d5a3a') + '</defs><rect width="1600" height="900" fill="url(#@a)"/>' +
      '<circle cx="1010" cy="430" r="95" fill="#fff3c9"/>' +
      '<path d="M0 520L240 330l170 120 230-190 260 230 220-120 250 150 230-130v510H0z" fill="#2c7a78" opacity=".55"/>' +
      '<path d="M0 600q300-120 620-50t980-40v390H0z" fill="url(#@h)"/><path d="M0 660q420-130 1010-100T1600 640v260H0z" fill="#4f9a3c"/>' + rows +
      palm(1330, 700, 1.25, '#1d6b34') + palm(1490, 760, 1.6, '#12502a') + palm(1215, 640, .8, '#2c7f43') +
      '<g transform="translate(1010 742)"><ellipse cx="0" cy="66" rx="170" ry="20" fill="#123c1d" opacity=".5"/><rect x="-130" y="-66" width="250" height="130" rx="62" fill="#c9954a"/>' +
      rep(9, function (i) { return '<path d="M-110 ' + (-50 + i * 12) + 'q100 ' + (i % 2 ? 10 : -8) + ' 215 0" stroke="' + (i % 2 ? '#e8c27c' : '#a87430') + '" stroke-width="4" fill="none"/>'; }) +
      '<path d="M-52-68q-14 66 0 132M52-68q14 66 0 132" stroke="#6b4316" stroke-width="9" fill="none"/></g>');
  }

  function grup(id) {
    return svg(id,
      '<defs>' + grad('@a', '#1c1f55', '#f6a04a') + '</defs><rect width="1600" height="900" fill="url(#@a)"/>' +
      '<circle cx="1100" cy="520" r="170" fill="#ffe0a0" opacity=".9"/>' +
      '<path d="M0 560l260-150 210 110 260-200 300 230 260-150 310 190v310H0z" fill="#4b3c78" opacity=".6"/>' +
      '<path d="M0 690q500-90 1600-40v250H0z" fill="#2a2660"/>' +
      /* pabrik */
      '<g transform="translate(120 0)"><path d="M700 700V560l90 50v-50l90 50v-50l90 50v90z" fill="#e9ecf6"/><path d="M700 640h270v60H700z" fill="#c4cbe2"/>' + rep(5, function (i) { return '<path d="M' + (716 + i * 50) + ' 656h30v26h-30z" fill="#ffc34d"/>'; }) +
      '<path d="M716 420h34v160h-34z" fill="#ed1c24"/><path d="M716 452h34v18h-34z" fill="#fff"/><path d="M733 410q-30-50 20-80t10-90" stroke="#fff" stroke-width="20" stroke-linecap="round" fill="none" opacity=".35"/></g>' +
      /* gedung + crane */
      rep(6, function (f) { return '<path d="M1040 ' + (400 + f * 52) + 'h150v36h-150z" fill="#f4f6fb"/><path d="M1040 ' + (436 + f * 52) + 'h150v16h-150z" fill="#33407f"/>'; }) +
      '<g stroke="#ffb52e" stroke-width="6" fill="none"><path d="M1240 270v430M1262 270v430M960 290h370M1251 230v60M1251 230L980 288M1251 230l76 58"/>' + rep(19, function (i) { return '<path d="M1240 ' + (290 + i * 21) + 'l22 21"/>'; }) + '</g><path d="M1010 292v60" stroke="#1c1f55" stroke-width="4"/><path d="M986 352h48v14h-48z" fill="#ed1c24"/>' +
      /* ladang */
      '<path d="M1180 700q200-90 420-60v260h-520z" fill="#2f8f4e"/>' + rep(7, function (i) { return '<path d="M' + (1290 + i * 48) + ' 668Q' + (1250 + i * 70) + ' 780 ' + (1160 + i * 95) + ' 900" stroke="#8cc63f" stroke-width="12" fill="none"/>'; }) +
      '<path d="M560 760q460-70 640-40l-90 180H460z" fill="#1d1a4c"/><path d="M0 760q340-60 700 20l-40 120H0z" fill="#15133d"/>');
  }

  window.SCENE = { tech: tech, tangguh: tangguh, tani: tani, grup: grup };
})();
