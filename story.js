/* Instagram story pictures of a rider's profile and their yearly Passport
 * (Carter, 2026-12-22). Drawn on a 1080x1920 canvas on the phone, nothing is
 * uploaded. profile.html loads this only when somebody taps Share.
 *
 * A web page cannot open Instagram's story editor itself, so the button opens
 * the phone's share sheet with the picture attached (Instagram, then Story).
 * Android's app web view has no share sheet for pictures: there the same page
 * opens in a browser tab (?story=...), which has one. A computer saves it.
 *
 * Instagram covers about the top 250px and bottom 340px with its own buttons:
 * keep words out of both. The skyline stands in the bottom one. */
(function () {
  'use strict';
  var W = 1080, H = 1920;
  var LOOK = {
    dark: { sky: ['#070b22', '#0d1233', '#241c50'], fg: '#f3f4f6', muted: '#a9b4c8', big: '#ffcc1f', panel: '#131d38', track: '#4fd1c5', wood: 'rgba(255,217,184,.45)',
      art: '/skyline-paint-night.svg?v=16', logo: '/logo-word-dark.png?v=20261210a', stars: true },
    light: { sky: ['#86c6f2', '#c4e4fa', '#fbe3c4'], fg: '#16181b', muted: '#4d5a68', big: '#0a5f92', panel: '#ffffff', track: '#15757c', wood: 'rgba(150,84,40,.5)',
      art: '/skyline-paint-day.svg?v=16', logo: '/logo-word.png?v=20261210a' }
  };
  function load(src) {
    return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; });
  }
  // The drawing has no size of its own, which some browsers paint as nothing.
  function loadArt(src) {
    return fetch(src).then(function (r) { return r.text(); }).then(function (t) {
      return load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t.replace('<svg ', "<svg width='1986' height='600' ")));
    }).catch(function () { return null; });
  }
  function disp(px) { return '800 semi-expanded ' + px + 'px Archivo, system-ui, sans-serif'; }
  function body(px, w) { return (w || 600) + ' ' + px + 'px Archivo, system-ui, sans-serif'; }
  function nf(n) { return Number(n || 0).toLocaleString(); }
  function round(x, l, t, w, h, r) {
    x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r);
    x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
  }
  // Words no wider than `max`: smaller first, then cut with a "…".
  function fit(x, t, font, px, max, min) {
    var s = px; x.font = font(s);
    while (x.measureText(t).width > max && s > (min || px * .7)) { s -= 2; x.font = font(s); }
    if (x.measureText(t).width <= max) return t;
    while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t.replace(/[\s,&-]+$/, '') + '…';
  }
  function say(x, t, l, y, color, align) { x.fillStyle = color; x.textAlign = align || 'left'; x.fillText(t, l, y); }
  function caps(x, t, l, y, px, color, align) {
    x.font = body(px, 700);
    if ('letterSpacing' in x) x.letterSpacing = (px * .09).toFixed(1) + 'px';
    say(x, t.toUpperCase(), l, y, color, align);
    if ('letterSpacing' in x) x.letterSpacing = '0px';
  }
  function backdrop(x, L, art, logo) {
    var g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, L.sky[0]); g.addColorStop(.62, L.sky[1]); g.addColorStop(1, L.sky[2]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (L.stars) for (var i = 0, n = 7; i < 90; i++) {
      n = (n * 16807) % 2147483647; var a = n % W; n = (n * 16807) % 2147483647; var b = n % 1500;
      x.globalAlpha = .15 + (n % 50) / 100; x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 1 + n % 3 * .7, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    if (art) x.drawImage(art, 0, H - 326, W, 326);
    if (logo) { var lh = 78, lw = lh * logo.naturalWidth / logo.naturalHeight; x.drawImage(logo, (W - lw) / 2, 262, lw, lh); }
  }
  function face(x, d, pic, cx, cy, r) {
    x.save(); x.beginPath(); x.arc(cx, cy, r, 0, 7); x.clip();
    if (pic) {
      var s = Math.min(pic.naturalWidth, pic.naturalHeight);
      x.drawImage(pic, (pic.naturalWidth - s) / 2, (pic.naturalHeight - s) / 2, s, s, cx - r, cy - r, r * 2, r * 2);
    } else {
      x.fillStyle = d.tint || '#0a6aa0'; x.fillRect(cx - r, cy - r, r * 2, r * 2);
      x.font = disp(r); x.textBaseline = 'middle'; say(x, d.name.charAt(0).toUpperCase(), cx, cy + r * .06, '#fff', 'center'); x.textBaseline = 'alphabetic';
    }
    x.restore();
  }
  function address(x, d, L, y) {
    x.font = body(36, 700); say(x, fit(x, 'coasterhub.org/user/' + d.slug, function (p) { return body(p, 700); }, 36, 900), W / 2, y, L.fg, 'center');
  }
  function wrap(x, t, max, lines) {
    var out = [''], w = t.split(' ');
    w.forEach(function (k) { var c = out[out.length - 1], n = c ? c + ' ' + k : k; if (x.measureText(n).width <= max || !c) out[out.length - 1] = n; else out.push(k); });
    if (out.length > lines) { out = out.slice(0, lines); out[lines - 1] += '…'; }
    return out;
  }

  // An open passport (Carter, 2026-12-23): stamps on the top page, the photo page
  // below. The paper is cream in both looks; only the sky behind it changes.
  var INK = '#1b2440', PAPER = '#f3ead6', INKS = ['#0e6f7c', '#b0431e', '#2f4a9c', '#7a2f78', '#a8264a', '#2f7a45'];
  // Where the stamps go, by how many there are: x, y, tilt, size, shape
  // (0 square, 1 round, 2 oval, 3 six-sided), on a 904 x 536 page.
  var SPOTS = [[],
    [[452, 268, -7, 1.7, 0]],
    [[245, 268, -8, 1.35, 0], [660, 268, 6, 1.4, 1]],
    [[215, 165, -8, 1.15, 0], [660, 170, 6, 1.12, 2], [450, 390, -4, 1.1, 3]],
    [[215, 148, -8, 1.08, 0], [655, 145, 6, 1.0, 1], [225, 395, 5, 1.05, 3], [675, 398, -6, 1.1, 2]],
    [[170, 145, -9, 1, 0], [460, 140, 7, .96, 1], [728, 150, -5, .98, 2], [285, 392, 6, 1.02, 3], [632, 398, -7, 1.05, 0]],
    [[165, 142, -9, 1, 0], [452, 138, 7, .94, 1], [728, 148, -5, .98, 2], [178, 392, 6, .98, 3], [464, 400, -6, .98, 0], [744, 396, 9, .94, 1]]];
  function outline(x, k, d) {
    x.beginPath();
    if (k === 0) return round(x, -135 + d, -98 + d, 270 - 2 * d, 196 - 2 * d, 20 - d * .7);
    if (k === 1) x.arc(0, 0, 132 - d, 0, 7);
    else if (k === 2) x.ellipse(0, 0, 162 - d, 106 - d, 0, 0, 7);
    else { var a = 90 - d * .6, b = 148 - d * 1.35, c = 108 - d; x.moveTo(-a, -c); x.lineTo(a, -c); x.lineTo(b, 0); x.lineTo(a, c); x.lineTo(-a, c); x.lineTo(-b, 0); x.closePath(); }
  }
  function stamp(x, p, s, ink) {
    var max = [222, 188, 226, 204][s[4]], px = 34, name = p.name.toUpperCase(), ls;
    // The largest size at which the whole name fits in three lines.
    for (;; px--) {
      x.font = disp(px); ls = wrap(x, name, max, 9);
      if (px <= 15 || (ls.length <= 3 && ls.every(function (t) { return x.measureText(t).width <= max; }))) break;
    }
    ls = ls.slice(0, 3);
    x.save(); x.translate(s[0], s[1]); x.rotate(s[2] * Math.PI / 180); x.scale(s[3], s[3]);
    x.globalAlpha = .88; x.globalCompositeOperation = 'multiply'; x.strokeStyle = ink; x.lineJoin = 'round';
    x.lineWidth = 6; outline(x, s[4], 0); x.stroke(); x.lineWidth = 2; outline(x, s[4], 12); x.stroke();
    var lh = px * 1.12, top = -(ls.length * lh + 34) / 2 + px * .86;
    ls.forEach(function (t, i) { x.font = disp(px); say(x, fit(x, t, disp, px, max, 13), 0, top + i * lh, ink, 'center'); });
    caps(x, p.note, 0, top + (ls.length - 1) * lh + 38, 21, ink, 'center');
    x.restore();
  }
  // A page: cream paper with the fine wavy printing, and the fold's shadow.
  function page(x, l, t, w, h, wave, fold) {
    x.save(); x.beginPath(); x.rect(l, t, w, h); x.clip();
    x.fillStyle = PAPER; x.fillRect(l, t, w, h);
    x.strokeStyle = wave; x.lineWidth = 2;
    for (var i = -1; i * 40 < h + 60; i++) {
      x.beginPath();
      for (var a = 0; a <= w; a += 12) { var y = t + i * 40 + 20 * Math.sin(a / 90 + i * .55) + 9 * Math.sin(a / 37 - i); if (a) x.lineTo(l + a, y); else x.moveTo(l, y); }
      x.stroke();
    }
    var f = fold === 'bottom' ? [t + h, t + h - 30] : [t, t + 26], g = x.createLinearGradient(0, f[0], 0, f[1]);
    g.addColorStop(0, 'rgba(40,25,0,.3)'); g.addColorStop(1, 'rgba(40,25,0,0)'); x.fillStyle = g; x.fillRect(l, Math.min(f[0], f[1]), w, 30);
    x.restore();
  }
  // The two lines of code at the foot of a real one.
  function code(d) {
    var up = function (t) { t = String(t); if (t.normalize) t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return t.toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<|<$/g, ''); };
    var pad = function (t) { return (t + new Array(37).join('<')).slice(0, 36); };
    return [pad(['CH', d.year, up(d.name), up(d.slug)].filter(Boolean).join('<')),
      pad(d.figs.slice(0, 4).map(function (f) { return f[0] + up((f[0] === 1 ? f[2] : f[1]).split(' ').pop()); }).join('<'))];
  }
  function drawPassport(x, d, L, pic) {
    var l = 88, w = 904, t = 384, h1 = 536, m = t + h1 + 3, h2 = 544;
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 60; x.shadowOffsetY = 24;
    round(x, l - 18, t - 18, w + 36, h1 + h2 + 39, 36); x.fillStyle = '#0c2350'; x.fill(); x.restore();
    x.save(); round(x, l, t, w, h1 + h2 + 3, 22); x.clip();
    page(x, l, t, w, h1, 'rgba(201,168,106,.35)', 'bottom');
    page(x, l, m, w, h2, 'rgba(111,163,181,.3)', 'top');
    x.save(); x.translate(l, t);
    var st = d.stamps.slice(0, 6); st.forEach(function (p, i) { stamp(x, p, SPOTS[st.length][i], INKS[i]); });
    x.restore();
    // The photo page.
    caps(x, d.done ? 'My year in coasters' : 'Coaster passport', l + 44, m + 74, 27, '#7d5210');
    x.font = disp(74); say(x, d.year, l + w - 44, m + 84, '#0a5f92', 'right');
    var pl = l + 44, pt = m + 116, pw = 232, ph = 280;
    x.save(); round(x, pl, pt, pw, ph, 14); x.clip();
    if (pic) {
      var k = Math.max(pw / pic.naturalWidth, ph / pic.naturalHeight), iw = pw / k, ih = ph / k;
      x.drawImage(pic, (pic.naturalWidth - iw) / 2, (pic.naturalHeight - ih) / 2, iw, ih, pl, pt, pw, ph);
    } else {
      x.fillStyle = d.tint || '#0a6aa0'; x.fillRect(pl, pt, pw, ph); x.font = disp(150);
      x.textBaseline = 'middle'; say(x, d.name.charAt(0).toUpperCase(), pl + pw / 2, pt + ph / 2 + 8, '#fff', 'center'); x.textBaseline = 'alphabetic';
    }
    x.restore();
    var fl = pl + pw + 40, fw = l + w - 40 - fl, soft = '#665c49';
    caps(x, 'Rider', fl, pt + 18, 20, soft);
    say(x, fit(x, d.name, disp, 50, fw, 32), fl, pt + 68, INK);
    d.figs.slice(0, 4).forEach(function (f, i) {
      var fx = fl + (i % 2) * (fw / 2), fy = pt + 112 + Math.floor(i / 2) * 98;
      caps(x, f[0] === 1 ? f[2] : f[1], fx, fy, 20, soft);
      x.font = disp(64); say(x, nf(f[0]), fx, fy + 58, '#0a5f92');
    });
    x.fillStyle = '#fffaf0'; x.fillRect(l, m + h2 - 118, w, 118);
    var c = code(d), mono = function (p) { return '700 ' + p + 'px ui-monospace, Menlo, "Roboto Mono", monospace'; };
    x.font = mono(40); x.font = mono(40 * (w - 88) / x.measureText(c[0]).width);
    say(x, c[0], l + 44, m + h2 - 70, INK); say(x, c[1], l + 44, m + h2 - 24, INK);
    x.restore();
    address(x, d, L, 1552);
  }

  // The year as a coaster (Carter's third passport idea, built 2026-12-23): a hill
  // a month, taller the more was ridden, its train climbing the biggest.
  function drawYear(x, d, L) {
    var ms = d.months, top = Math.max.apply(null, ms.map(function (m) { return m.n; })) || 1, base = 1172;
    // A long name is what gets cut, never the year.
    var tail = '\u2019s ' + d.year, who = d.name, tp = 66; x.font = disp(tp);
    while (x.measureText(who + tail).width > 920 && tp > 40) x.font = disp(tp -= 2);
    say(x, fit(x, who, function () { return disp(tp); }, tp, 920 - x.measureText(tail).width, tp) + tail, W / 2, 432, L.fg, 'center');
    // .8 keeps a quiet month's hill in sight beside a big one.
    var px = [-24], py = [base - 22];
    ms.forEach(function (m, i) { px.push(110 + i * 78.2); py.push(base - 26 - Math.pow(m.n / top, .8) * 500); });
    px.push(W + 24); py.push(base - 22);
    // Steepness at each month: level on a crest or in a dip, never past the next
    // month's height, so no hill shows rides that were not there.
    var n = px.length, sl = [], tan = [0];
    for (var i = 0; i < n - 1; i++) sl.push((py[i + 1] - py[i]) / (px[i + 1] - px[i]));
    for (i = 1; i < n - 1; i++) tan.push(sl[i - 1] * sl[i] <= 0 ? 0 : 2 * sl[i - 1] * sl[i] / (sl[i - 1] + sl[i]));
    tan.push(0);
    var pts = [];
    for (i = 0; i < n - 1; i++) for (var a = px[i], h = px[i + 1] - a, u = 0; u < 1; u += .004) {
      var q = u * u, c = q * u;
      pts.push([a + u * h, (2 * c - 3 * q + 1) * py[i] + (c - 2 * q + u) * h * tan[i] + (3 * q - 2 * c) * py[i + 1] + (c - q) * h * tan[i + 1]]);
    }
    x.save(); x.strokeStyle = L.wood; x.lineWidth = 3; x.beginPath();
    for (var k = 0, at = 6; k < pts.length; k++) if (pts[k][0] >= at) { x.moveTo(pts[k][0], pts[k][1]); x.lineTo(pts[k][0], base); at += 26; }
    x.moveTo(0, base); x.lineTo(W, base); x.stroke();
    x.lineJoin = x.lineCap = 'round'; x.strokeStyle = L.track; x.lineWidth = 9;
    x.beginPath(); pts.forEach(function (t) { x.lineTo(t[0], t[1]); }); x.stroke(); x.restore();
    // Crests worth naming: the biggest month, and the next one with room for its words.
    var crest = ms.map(function (m, i) { return i; }).filter(function (i) { return ms[i].n && ms[i].n >= (i ? ms[i - 1].n : 0) && ms[i].n >= (i < 11 ? ms[i + 1].n : 0); })
      .sort(function (a, b) { return ms[b].n - ms[a].n || a - b; });
    var big = crest[0], named = [big], two = crest.filter(function (i) { return Math.abs(i - big) > 3; })[0];
    if (two !== undefined) named.push(two);
    // The train, four cars on the climb up the biggest hill.
    var end = 0; while (end < pts.length - 1 && pts[end][0] < px[big + 1] - 16) end++;
    for (var car = 0, gone = 0, j = end; car < 4 && j > 1; j--) {
      var dx = pts[j][0] - pts[j - 1][0], dy = pts[j][1] - pts[j - 1][1];
      if (gone <= 0) {
        x.save(); x.translate(pts[j][0], pts[j][1]); x.rotate(Math.atan2(dy, dx)); round(x, -17, -29, 34, 22, 6); x.fillStyle = '#ff7a2f'; x.fill(); x.restore();
        car++; gone += 40;
      }
      gone -= Math.sqrt(dx * dx + dy * dy);
    }
    named.forEach(function (i) {
      var m = ms[i], y = py[i + 1], t = nf(m.n) + ' ' + d.unit + (m.n === 1 ? '' : 's');
      x.font = disp(46); var half = x.measureText(t).width / 2, pf = function (p) { return body(p, 600); };
      var pl = m.place ? fit(x, m.place, pf, 28, 300, 24) : ''; half = Math.max(half, pl ? x.measureText(pl).width / 2 : 0);
      var cx = Math.min(W - 50 - half, Math.max(50 + half, px[i + 1]));
      if (pl) say(x, pl, cx, y - 42, L.fg, 'center');
      x.font = disp(46); say(x, t, cx, y - (pl ? 82 : 46), L.big, 'center');
    });
    ms.forEach(function (m, i) { x.font = body(28, 700); say(x, 'JFMAMJJASOND'.charAt(i), px[i + 1], base + 46, i === big ? L.big : L.muted, 'center'); });
    var cw = 940 / d.figs.length;
    d.figs.forEach(function (f, i) {
      var cx = 70 + cw * (i + .5);
      say(x, fit(x, nf(f[0]), disp, 84, cw - 16, 50), cx, 1346, L.big, 'center');
      caps(x, f[0] === 1 ? f[2] : f[1], cx, 1388, 22, L.muted, 'center');
    });
    if (d.best) { var bf = function (p) { return body(p, 600); }; say(x, fit(x, d.best, bf, 34, 940, 26), W / 2, 1468, L.fg, 'center'); }
    address(x, d, L, 1548);
  }

  function drawProfile(x, d, L, pic) {
    face(x, d, pic, W / 2, 500, 112);
    x.strokeStyle = L.panel; x.lineWidth = 10; x.beginPath(); x.arc(W / 2, 500, 112, 0, 7); x.stroke();
    say(x, fit(x, d.name, disp, 62, 900), W / 2, 688, L.fg, 'center');
    var n = nf(d.credits); x.font = disp(n.length > 4 ? 200 : 236); say(x, n, W / 2, 898, L.big, 'center');
    caps(x, d.credits === 1 ? 'Credit' : 'Credits', W / 2, 952, 38, L.fg, 'center');
    var f = d.figs, cw = 920 / f.length;
    f.forEach(function (g, i) {
      var cx = 80 + cw * (i + .5);
      x.font = disp(60); say(x, nf(g[0]), cx, 1044, L.fg, 'center'); caps(x, g[0] === 1 ? g[2] : g[1], cx, 1082, 23, L.muted, 'center');
    });
    var rows = d.rows.slice(0, 5), l = 80, w = W - 160, t = 1124, rh = 58, h = 78 + rows.length * rh;
    if (rows.length) {
      x.save(); x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 40; x.shadowOffsetY = 14; round(x, l, t, w, h, 36); x.fillStyle = L.panel; x.fill(); x.restore();
      caps(x, d.rowsTitle, l + 40, t + 52, 24, L.muted);
      // One column for the numbers or labels, so the names line up.
      x.font = disp(35); var nw = Math.max.apply(null, [58].concat(rows.map(function (r) { return x.measureText(String(r[0])).width + 28; })));
      rows.forEach(function (r, i) {
        var y = t + 108 + i * rh;
        x.font = disp(35); say(x, String(r[0]), l + 40, y, L.big);
        var nm = fit(x, r[1], disp, 33, w - 80 - nw, 26); say(x, nm, l + 40 + nw, y, L.fg);
        var used = x.measureText(nm).width + 18, left = w - 80 - nw - used;
        if (r[2] && left > 150) { x.font = body(26, 500); var pk = fit(x, r[2], function (p) { return body(p, 500); }, 26, left, 26); say(x, pk, l + 40 + nw + used, y, L.muted); }
      });
    }
    address(x, d, L, Math.min(1562, t + h + 66));
  }

  function draw(kind, d, theme) {
    var L = LOOK[theme] || LOOK.dark, cv = document.createElement('canvas'), x = cv.getContext('2d');
    cv.width = W; cv.height = H;
    var fonts = document.fonts && document.fonts.load ? Promise.all([disp(40), body(40), body(40, 500), body(40, 700)].map(function (f) { return document.fonts.load(f, 'Aa09é'); })).catch(function () {}) : Promise.resolve();
    return Promise.all([loadArt(L.art), load(L.logo), d.avatar ? load('/avatars/' + encodeURIComponent(d.avatar)) : null, fonts]).then(function (r) {
      backdrop(x, L, r[0], r[1]);
      (kind === 'coaster' ? drawYear : kind === 'passport' ? drawPassport : drawProfile)(x, d, L, r[2]);
      return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('no picture')); }, 'image/png'); });
    });
  }

  // The yearly one comes in two styles, 'passport' and 'coaster'.
  function open(kind, d) {
    var yearly = kind !== 'profile';
    var theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark', made = {}, blob = null, url = '';
    var phone = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
    var el = document.createElement('div'); el.className = 'chdlg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Share to your story');
    el.innerHTML = '<div class="chdlg-box storybox"><div class="storypic" aria-busy="true"><img alt="" hidden></div>'
      + '<div class="storysegs">' + (yearly ? '<div class="storyseg"><button type="button" data-k="passport">Passport</button><button type="button" data-k="coaster">Coaster</button></div>' : '')
      + '<div class="storyseg"><button type="button" data-t="dark">Night</button><button type="button" data-t="light">Day</button></div></div>'
      + '<button type="button" class="btn storygo" disabled>' + (phone ? 'Share to Instagram story' : 'Save picture') + '</button>'
      + (phone ? '<p>Pick Instagram, then Story.</p>' : '<p>Post it to your story from your phone.</p>')
      + '<button type="button" class="storyx">Cancel</button></div>';
    document.body.appendChild(el);
    var img = el.querySelector('img'), go = el.querySelector('.storygo'), pic = el.querySelector('.storypic');
    function press(at, v) { [].forEach.call(el.querySelectorAll('[' + at + ']'), function (b) { var on = b.getAttribute(at) === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); }
    function show() {
      var t = kind + theme; go.disabled = true; blob = null; pic.setAttribute('aria-busy', 'true');
      press('data-t', theme); press('data-k', kind);
      (made[t] = made[t] || draw(kind, d, theme)).then(function (b) {
        if (kind + theme !== t) return;
        blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
        img.src = url; img.alt = d.name + (kind === 'passport' ? '’s ' + d.year + ' Passport' : kind === 'coaster' ? '’s ' + d.year + ' as a coaster' : ' on Coaster Hub'); img.hidden = false; go.disabled = false; pic.removeAttribute('aria-busy');
      }).catch(function () { delete made[t]; pic.removeAttribute('aria-busy'); CoasterHub.toast('<span>Could not make the picture. Try again.</span>'); });
    }
    function close() { document.removeEventListener('keydown', key); el.remove(); if (url) URL.revokeObjectURL(url); }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    el.addEventListener('click', function (e) {
      if (e.target === el || e.target.closest('.storyx')) return close();
      var t = e.target.closest('[data-t],[data-k]');
      if (t) { theme = t.getAttribute('data-t') || theme; kind = t.getAttribute('data-k') || kind; return show(); }
      if (!e.target.closest('.storygo') || !blob) return;
      var name = 'coaster-hub-' + (yearly ? d.year + '-' + kind : d.slug) + '.png', file = null;
      try { file = new File([blob], name, { type: 'image/png' }); } catch (x) {}
      if (phone && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).then(close, function (x) { if (x && x.name !== 'AbortError') CoasterHub.toast('<span>Could not open the share sheet.</span>'); });
        return;
      }
      var B = CoasterHub.inApp() && window.Capacitor.Plugins && window.Capacitor.Plugins.Browser;
      if (B) { close(); B.open({ url: 'https://coasterhub.org/user/' + encodeURIComponent(d.slug) + '?story=' + kind }); return; }
      var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      CoasterHub.toast('<span>Saved the picture.</span>');
    });
    show();
  }
  window.CoasterHubStory = { open: open, draw: draw };
})();
