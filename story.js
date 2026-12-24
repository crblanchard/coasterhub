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
    dark: { sky: ['#070b22', '#0d1233', '#241c50'], fg: '#f3f4f6', muted: '#a9b4c8', big: '#ffcc1f', panel: '#131d38', stub: '#1d2a4d', line: '#3b4a72',
      art: '/skyline-paint-night.svg?v=16', logo: '/logo-word-dark.png?v=20261210a', stars: true },
    light: { sky: ['#86c6f2', '#c4e4fa', '#fbe3c4'], fg: '#16181b', muted: '#4d5a68', big: '#0a5f92', panel: '#ffffff', stub: '#e6f0f7', line: '#c3d2de',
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
  function backdrop(x, L, art, logo, lh, ly) {
    var g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, L.sky[0]); g.addColorStop(.62, L.sky[1]); g.addColorStop(1, L.sky[2]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (L.stars) for (var i = 0, n = 7; i < 90; i++) {
      n = (n * 16807) % 2147483647; var a = n % W; n = (n * 16807) % 2147483647; var b = n % 1500;
      x.globalAlpha = .15 + (n % 50) / 100; x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 1 + n % 3 * .7, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    if (art) x.drawImage(art, 0, H - 326, W, 326);
    if (logo) { var lw = lh * logo.naturalWidth / logo.naturalHeight; x.drawImage(logo, (W - lw) / 2, ly, lw, lh); }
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

  // The Passport as the site's own tickets (Carter, 2026-12-24: "use the same ticket
  // kinda thing we have on the site"): the rider on the big one, then a ticket
  // for each park visited most, the days on its stub (lists.css .visit.tk), and
  // one of the coasters ridden most with how much of their top ten they rode.
  function ticket(x, L, l, t, w, h, sw, n) {
    var r = 26, path = function () {
      x.beginPath(); x.moveTo(l + r, t); x.lineTo(l + sw - n, t); x.arc(l + sw, t, n, Math.PI, 0, true);
      x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r);
      x.lineTo(l + sw + n, t + h); x.arc(l + sw, t + h, n, 0, Math.PI, true);
      x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
    };
    x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 30; x.shadowOffsetY = 10; path(); x.fillStyle = L.panel; x.fill(); x.restore();
    x.save(); path(); x.clip(); x.fillStyle = L.stub; x.fillRect(l, t, sw, h); x.restore();
    x.save(); x.strokeStyle = L.line; x.lineWidth = 4; x.setLineDash([12, 10]); x.beginPath(); x.moveTo(l + sw, t + n + 8); x.lineTo(l + sw, t + h - n - 4); x.stroke(); x.restore();
  }
  function drawPassport(x, d, L, pic) {
    var l = 70, w = 940, top = 356, tp = (d.tops || []).slice(0, 3), st = d.stamps.slice(0, tp.length ? 3 : 5), k = st.length, gap = 14;
    var bh = tp.length ? 72 + tp.length * 64 : 0, th = k > 4 || tp.length ? 124 : k > 3 ? 150 : 164, all = top + (k ? 24 : 0) + k * th + Math.max(0, k - 1) * gap + (bh ? bh + gap : 0);
    var t = 434 + Math.max(0, (1056 - all) * .4);   // few parks: the set sits in the middle
    var sw = 270, cx = l + sw / 2;
    ticket(x, L, l, t, w, top, sw, 24);
    face(x, d, pic, cx, t + 132, 88);
    x.font = disp(66); say(x, d.year, cx, t + 304, L.big, 'center');
    var fl = l + sw + 44, fw = w - sw - 80;
    caps(x, d.done ? 'My year in coasters' : 'Coaster passport', fl, t + 62, 25, L.muted);
    say(x, fit(x, d.name, disp, 58, fw, 34), fl, t + 122, L.fg);
    d.figs.slice(0, 4).forEach(function (f, i) {
      var fx = fl + (i % 2) * (fw / 2), fy = t + 204 + Math.floor(i / 2) * 94;
      x.font = disp(56); var n = nf(f[0]); say(x, n, fx, fy, L.fg);
      caps(x, f[0] === 1 ? f[2] : f[1], fx, fy + 30, 21, L.muted);
    });
    var y = t + top + 24, ps = 168;
    st.forEach(function (p) {
      var c = l + ps / 2, m = y + th / 2, u = String(p.stub[0]);
      ticket(x, L, l, y, w, th, ps, 18);
      // "Oct" over 25, or 5 over "days".
      if (p.stub[2]) { caps(x, u, c, m - 24, 22, L.muted, 'center'); x.font = disp(62); say(x, p.stub[1], c, m + 38, L.fg, 'center'); }
      else { x.font = disp(62); say(x, u, c, m + 12, L.fg, 'center'); caps(x, p.stub[1], c, m + 44, 22, L.muted, 'center'); }
      var nl = l + ps + 34, right = 0;
      if (p.rides) { x.font = disp(44); right = 130; say(x, nf(p.rides), l + w - 80, m + 8, L.big, 'center'); caps(x, p.rides === 1 ? 'Ride' : 'Rides', l + w - 80, m + 38, 20, L.muted, 'center'); }
      var nw = w - ps - 34 - 24 - right;
      say(x, fit(x, p.name, disp, 40, nw, 28), nl, p.loc ? m + 2 : m + 14, L.fg);
      if (p.loc) say(x, fit(x, p.loc, function (q) { return body(q, 500); }, 27, nw, 24), nl, m + 40, L.muted);
      y += th + gap;
    });
    if (bh) {
      var c = l + ps / 2, m = y + bh / 2, nl = l + ps + 34;
      ticket(x, L, l, y, w, bh, ps, 18);
      // None of the top ten this year is not worth a line.
      if (d.ten && d.ten[0]) {
        say(x, fit(x, d.ten[0] + '/' + d.ten[1], disp, 50, 128, 36), c, m, L.big, 'center');
        caps(x, 'My top ' + d.ten[1], c, m + 36, 19, L.muted, 'center'); caps(x, 'ridden', c, m + 62, 19, L.muted, 'center');
      } else { caps(x, 'Top', c, m - 26, 22, L.muted, 'center'); x.font = disp(66); say(x, String(tp.length), c, m + 38, L.fg, 'center'); }
      caps(x, d.topTitle, nl, y + 46, 22, L.muted);
      tp.forEach(function (q, i) {
        var b = y + 98 + i * 64, e = l + w - 38, nw = e - nl;
        if (q.n) { x.font = disp(38); var t2 = '\u00d7' + nf(q.n); nw -= x.measureText(t2).width + 24; say(x, t2, e, b, L.big, 'right'); }
        var nm = fit(x, q.name, disp, 38, nw, 28); say(x, nm, nl, b, L.fg);
        var used = x.measureText(nm).width + 16; x.font = body(25, 500);
        if (nw - used > 130) say(x, fit(x, q.park, function (z) { return body(z, 500); }, 25, nw - used, 25), nl + used, b, L.muted);
      });
    }
    address(x, d, L, 1564);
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
      backdrop(x, L, r[0], r[1], kind === 'passport' ? 150 : 78, kind === 'passport' ? 222 : 258);
      (kind === 'passport' ? drawPassport : drawProfile)(x, d, L, r[2]);
      return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('no picture')); }, 'image/png'); });
    });
  }

  function open(kind, d) {
    var theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark', made = {}, blob = null, url = '';
    var phone = /iPhone|iPad|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
    var el = document.createElement('div'); el.className = 'chdlg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Share to your story');
    el.innerHTML = '<div class="chdlg-box storybox"><div class="storypic" aria-busy="true"><img alt="" hidden></div>'
      + '<div class="storyseg"><button type="button" data-t="dark">Night</button><button type="button" data-t="light">Day</button></div>'
      + '<button type="button" class="btn storygo" disabled>' + (phone ? 'Share to Instagram story' : 'Save picture') + '</button>'
      + (phone ? '<p>Pick Instagram, then Story.</p>' : '<p>Post it to your story from your phone.</p>')
      + '<button type="button" class="storyx">Cancel</button></div>';
    document.body.appendChild(el);
    var img = el.querySelector('img'), go = el.querySelector('.storygo'), pic = el.querySelector('.storypic');
    function show(t) {
      theme = t; go.disabled = true; blob = null; pic.setAttribute('aria-busy', 'true');
      [].forEach.call(el.querySelectorAll('[data-t]'), function (b) { var on = b.getAttribute('data-t') === t; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      (made[t] = made[t] || draw(kind, d, t)).then(function (b) {
        if (theme !== t) return;
        blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
        img.src = url; img.alt = d.name + (kind === 'passport' ? '’s ' + d.year + ' Passport' : ' on Coaster Hub'); img.hidden = false; go.disabled = false; pic.removeAttribute('aria-busy');
      }).catch(function () { delete made[t]; pic.removeAttribute('aria-busy'); CoasterHub.toast('<span>Could not make the picture. Try again.</span>'); });
    }
    function close() { document.removeEventListener('keydown', key); el.remove(); if (url) URL.revokeObjectURL(url); }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    el.addEventListener('click', function (e) {
      if (e.target === el || e.target.closest('.storyx')) return close();
      var t = e.target.closest('[data-t]'); if (t) return show(t.getAttribute('data-t'));
      if (!e.target.closest('.storygo') || !blob) return;
      var name = 'coaster-hub-' + (kind === 'passport' ? d.year + '-passport' : d.slug) + '.png', file = null;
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
    show(theme);
  }
  window.CoasterHubStory = { open: open, draw: draw };
})();
