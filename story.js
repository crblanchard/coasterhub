/* Pictures to save or share of a rider's profile and their yearly Wrapped ("Passport" until 2026-12-27; the code still says passport)
 * (Carter, 2026-12-22). Drawn on a 1080x1920 canvas on the phone, nothing is
 * uploaded. profile.html loads this only when somebody taps Share.
 *
 * Saved or shared anywhere (Carter, 2026-12-27: "so people can download photos
 * instead of insta only"), tall for a story or 4:5 for a post. A page cannot put
 * a picture in an iPhone's Photos itself: the share sheet's Save Image does.
 * Neither app's web view can save one today (the iPhone app has no permission
 * text for it before 1.0.3, Android's has no share sheet for pictures): there the
 * same page opens in a browser tab (?story=...). Android and computers download.
 *
 * Instagram covers about the top 250px and bottom 340px with its own buttons:
 * keep words out of both. The skyline stands in the bottom one. */
(function () {
  'use strict';
  var W = 1080, H = 1920;
  // A post is the story's middle: its words already keep clear of the top 250px and bottom 340px.
  var POST_TOP = 235, POST_H = 1350;
  var LOOK = {
    dark: { sky: ['#070b22', '#0d1233', '#241c50'], fg: '#f3f4f6', muted: '#a9b4c8', big: '#ffcc1f', panel: '#131d38', stub: '#1d2a4d', line: '#3b4a72',
      art: '/skyline-park-night.webp?v=2', logo: '/logo-word-dark.png?v=20261210a', stars: true },
    light: { sky: ['#86c6f2', '#c4e4fa', '#fbe3c4'], fg: '#16181b', muted: '#4d5a68', big: '#0a5f92', panel: '#ffffff', stub: '#e6f0f7', line: '#c3d2de',
      art: '/skyline-park-day.webp?v=2', logo: '/logo-word.png?v=20261210a' }
  };
  function load(src) {
    return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { ok(null); }; i.src = src; });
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
  function backdrop(x, L, art, logo, lh, ly, post) {
    var y0 = post ? POST_TOP : 0, y1 = post ? POST_TOP + POST_H : H, g = x.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, L.sky[0]); g.addColorStop(.62, L.sky[1]); g.addColorStop(1, L.sky[2]);
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    if (L.stars) for (var i = 0, n = 7; i < 90; i++) {
      n = (n * 16807) % 2147483647; var a = n % W; n = (n * 16807) % 2147483647; var b = n % 1500;
      x.globalAlpha = .15 + (n % 50) / 100; x.fillStyle = '#fff'; x.beginPath(); x.arc(a, b, 1 + n % 3 * .7, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
    if (art && !post) { var aw = 630, ah = aw * art.naturalHeight / art.naturalWidth; x.drawImage(art, W - aw - 10, H - ah, aw, ah); }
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

  // The Passport (Carter, 2026-12-25, from a mockup): their best new coaster of
  // the year with its photo, on one big ticket torn along the year's numbers,
  // then their top parks and most ridden side by side.
  // Up to two lines of a name, smaller before it is cut.
  function two(x, t, font, px, max) {
    x.font = font(px); if (x.measureText(t).width <= max) return [t];
    var ws = t.split(' '), a = '';
    while (ws.length && x.measureText((a + ' ' + ws[0]).trim()).width <= max) a = (a + ' ' + ws.shift()).trim();
    return a ? [a, fit(x, ws.join(' '), font, px, max, px)] : [fit(x, t, font, px, max, px)];
  }
  function box(x, L, l, t, w, h, r) {
    x.save(); x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = 30; x.shadowOffsetY = 10; round(x, l, t, w, h, r); x.fillStyle = L.panel; x.fill(); x.restore();
  }
  function drawPassport(x, d, L, pic, logo, shot, art) {
    var lists = d.lists.filter(function (q) { return q.rows.length; }), rh = 82;
    var h = lists.length ? 84 + rh * Math.max.apply(null, lists.map(function (q) { return q.rows.length; })) : 0;
    var l = 70, w = 940, ph = shot ? 530 : 420, sh = 176, r = 34, n = 24;
    var t = 246 + Math.max(0, (1318 - (150 + ph + sh + (h ? 22 + h : 0) + 150)) * .4);   // less to show: the set sits lower
    // Who and which year.
    var tl = l + 150;
    face(x, d, pic, l + 62, t + 58, 62);
    // "Sean's 2026", then what it is (Carter, 2026-12-27: "make the graphics say sean's 2026
    // then below coaster hub wrapped"). A long name goes to its first word before anything is cut.
    var room = w - 160, line = function (n) { return n + '\u2019s ' + d.year; }, who = d.name;
    var wide = function (n) { x.font = disp(52); return x.measureText(line(n)).width; };
    if (wide(who) > room) who = who.split(' ')[0];
    while (wide(who) > room && who.length > 4) who = who.slice(0, -2).replace(/\u2026$/, '') + '\u2026';
    say(x, fit(x, line(who), disp, 70, room, 52), tl, t + 62, L.fg);
    caps(x, 'Coaster Hub Wrapped', tl, t + 102, 25, L.muted);
    t += 150; var mid = t + ph, b = d.best;
    function path() {
      x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + ph, r); x.lineTo(l + w, mid - n); x.arc(l + w, mid, n, -Math.PI / 2, Math.PI / 2, true);
      x.lineTo(l + w, mid + sh - r); x.arcTo(l + w, mid + sh, l, mid + sh, r); x.arcTo(l, mid + sh, l, t, r);
      x.lineTo(l, mid + n); x.arc(l, mid, n, Math.PI / 2, -Math.PI / 2, true); x.arcTo(l, t, l + w, t, r); x.closePath();
    }
    x.save(); x.shadowColor = 'rgba(0,0,0,.34)'; x.shadowBlur = 40; x.shadowOffsetY = 14; path(); x.fillStyle = L.panel; x.fill(); x.restore();
    x.save(); path(); x.clip();
    if (shot) {
      var iw = shot.pic.width, ih = shot.pic.height, k = Math.max(w / iw, ph / ih);
      x.drawImage(shot.pic, (iw - w / k) / 2, (ih - ph / k) * .45, w / k, ph / k, l, t, w, ph);
    } else {
      // No photo of it to be had: the skyline on blue.
      var c0 = x.createLinearGradient(l, t, l + w, mid); c0.addColorStop(0, '#0a6aa0'); c0.addColorStop(1, '#123a6b'); x.fillStyle = c0; x.fillRect(l, t, w, ph);
      if (art) { x.globalAlpha = .55; x.drawImage(art, l + w - 780, mid - 400, 760, 760 * art.naturalHeight / art.naturalWidth); x.globalAlpha = 1; }
    }
    var g = x.createLinearGradient(0, mid - 330, 0, mid); g.addColorStop(0, 'rgba(6,10,24,0)'); g.addColorStop(.55, 'rgba(6,10,24,.55)'); g.addColorStop(1, 'rgba(6,10,24,.86)');
    x.fillStyle = g; x.fillRect(l, mid - 330, w, 330);
    // Tiny and faint, but there: most of these photos are free to use only with a
    // credit (Carter, 2026-12-25: "keep it very small very subtle").
    if (shot && shot.credit) { x.globalAlpha = .6; say(x, fit(x, shot.credit, function (p) { return body(p, 500); }, 15, 420, 15), l + w - 26, t + 30, '#fff', 'right'); x.globalAlpha = 1; }
    x.restore();
    x.save(); x.strokeStyle = L.line; x.lineWidth = 4; x.setLineDash([12, 10]); x.beginPath(); x.moveTo(l + n + 10, mid); x.lineTo(l + w - n - 8, mid); x.stroke(); x.restore();
    caps(x, b.title, l + 40, mid - 164, 28, '#ffcc1f');
    say(x, fit(x, b.name, disp, 92, w - 80, 46), l + 37, mid - 70, '#fff');
    say(x, fit(x, b.line, function (p) { return body(p, 600); }, 34, w - 80, 26), l + 40, mid - 24, '#e7ebf3');
    var cw = (w - 40) / d.figs.length;
    d.figs.forEach(function (f, i) {
      var c = l + 20 + cw * (i + .5);
      x.font = disp(68); say(x, nf(f[0]), c, mid + 98, i ? L.fg : L.big, 'center'); caps(x, f[0] === 1 ? f[2] : f[1], c, mid + 136, 22, L.muted, 'center');
    });
    var y = mid + sh + 22, gw = lists.length > 1 ? (w - 22) / 2 : w;
    lists.forEach(function (q, i) {
      var a = l + i * (gw + 22);
      box(x, L, a, y, gw, h, 26); caps(x, q.title, a + 30, y + 48, 22, L.muted);
      q.rows.forEach(function (z, j) {
        var m = y + 74 + rh * (j + .5), num = z[1] ? String(z[1]) : '', nw = 0;
        if (num) { x.font = disp(36); nw = x.measureText(num).width + 20; say(x, num, a + gw - 28, m + 12, L.big, 'right'); }
        // Smaller before a name is cut ("Six Flags Discovery Kingdom" beside 418).
        var px = 29, ls = two(x, z[0], disp, px, gw - 58 - nw);
        while (px > 23 && /\u2026$/.test(ls[ls.length - 1])) ls = two(x, z[0], disp, --px, gw - 58 - nw);
        ls.forEach(function (v, e, all) { x.font = disp(px); say(x, v, a + 30, m + (all.length > 1 ? (e ? 26 : -7) : 10), L.fg); });
      });
    });
    // The logo signs it off, the address small beneath (Carter, 2026-12-25: "Make
    // the url more subtle and make the logo bigger").
    y += h ? h + 26 : 10;
    if (logo) { var lh = 100, lw = lh * logo.naturalWidth / logo.naturalHeight; x.drawImage(logo, (W - lw) / 2, y, lw, lh); y += lh; }
    x.font = body(24, 500); say(x, fit(x, 'coasterhub.org/user/' + d.slug, function (p) { return body(p, 500); }, 24, 700), W / 2, y + 30, L.muted, 'center');
  }

  // The first photo of a coaster that this page may draw: straight from where it
  // is kept if that site allows it, else through /api/photo-file. Drawn to a
  // canvas first, so a turned phone photo crops the right way up. One that may
  // not be changed (ND) is skipped: this crops it and writes on it.
  function shotOf(b) {
    if (!b || !b.id) return Promise.resolve(null);
    var get = function (src) {
      return new Promise(function (ok) {
        var i = new Image(), end = function (v) { clearTimeout(tm); ok(v); }, tm = setTimeout(function () { ok(null); }, 9000);
        i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer';
        i.onload = function () {
          try {
            var k = Math.min(1, 1600 / i.naturalWidth), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
            var q = c.getContext('2d'); q.drawImage(i, 0, 0, c.width, c.height); q.getImageData(0, 0, 1, 1); end(c);
          } catch (e) { end(null); }
        };
        i.onerror = function () { end(null); }; i.src = src;
      });
    };
    return fetch('/api/coaster-photo?many=1&id=' + b.id).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var list = ((j && j.photos) || []).filter(function (p) { return !/-nd|nd/i.test(p.license || ''); }).slice(0, 3), n = 0;
      return (function next() {
        var p = list[n++]; if (!p) return null;
        var src = CoasterHub.photoSize(p.thumb || p.url, 1280);
        return get(src).then(function (c) { return c || (/^https/.test(p.thumb || p.url) ? get('/api/photo-file?id=' + b.id + '&u=' + encodeURIComponent(p.thumb || p.url)) : null); }).then(function (c) {
          if (!c) return next();
          var tmp = document.createElement('i'); tmp.innerHTML = CoasterHub.photoCredit(p, 40);
          return { pic: c, credit: tmp.textContent.replace(/\.$/, '') };
        });
      })();
    }).catch(function () { return null; });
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

  function draw(kind, d, theme, shape) {
    var L = LOOK[theme] || LOOK.dark, cv = document.createElement('canvas'), x = cv.getContext('2d');
    var post = shape === 'post';
    cv.width = W; cv.height = post ? POST_H : H; if (post) x.translate(0, -POST_TOP);
    var fonts = document.fonts && document.fonts.load ? Promise.all([disp(40), body(40), body(40, 500), body(40, 700)].map(function (f) { return document.fonts.load(f, 'Aa09é'); })).catch(function () {}) : Promise.resolve();
    var pass = kind !== 'profile';
    if (pass && d.shot === undefined) d.shot = shotOf(d.best);   // once for both looks
    return Promise.all([load(L.art), load(L.logo), d.avatar ? load('/avatars/' + encodeURIComponent(d.avatar)) : null, fonts, pass ? d.shot : null, pass ? load(LOOK.dark.art) : null]).then(function (r) {
      backdrop(x, L, r[0], pass ? null : r[1], 78, 258, post);
      if (pass) drawPassport(x, d, L, r[2], r[1], r[4], r[5]); else drawProfile(x, d, L, r[2]);
      return new Promise(function (ok, no) { cv.toBlob(function (b) { if (b) ok(b); else no(new Error('no picture')); }, 'image/png'); });
    });
  }

  function plug(n) { return CoasterHub.inApp() && window.Capacitor.Plugins ? window.Capacitor.Plugins[n] : null; }
  // Whether this app's web view may put a picture in Photos (Info.plist, 1.0.3).
  function appSaves() {
    var A = plug('App');
    if (!A || !A.getInfo) return Promise.resolve(false);
    return A.getInfo().then(function (i) { var v = String(i.version || '').split('.').map(Number); return v[0] > 1 || (v[0] === 1 && (v[1] > 0 || v[2] >= 3)); }).catch(function () { return false; });
  }
  // kinds: [[kind, label, () => its figures], ...], the ones this rider has.
  function open(kind, kinds, slug) {
    var theme = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark', shape = 'story', made = {}, data = {}, blob = null, url = '', saves = false;
    var ios = /iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || '')), app = CoasterHub.inApp();
    var phone = ios || /Android/i.test(navigator.userAgent);
    var canShare = false;
    try { canShare = !!(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'x.png', { type: 'image/png' })] })); } catch (x) {}
    var canCopy = !phone && !!(navigator.clipboard && navigator.clipboard.write && window.ClipboardItem);
    var second = phone ? (canShare || app ? ['share', 'Share'] : null) : canCopy ? ['copy', 'Copy picture'] : null;
    function seg(k, l) { return '<div class="storyseg' + (k === 'k' ? ' kinds' : '') + '">' + l.map(function (o) { return '<button type="button" data-' + k + '="' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    var el = document.createElement('div'); el.className = 'chdlg'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Save or share your picture');
    el.innerHTML = '<div class="chdlg-box storybox"><div class="storypic" aria-busy="true"><img alt="" hidden></div>'
      + (kinds.length > 1 ? seg('k', kinds) : '')
      + '<div class="storysegs">' + seg('s', [['story', 'Story'], ['post', 'Post']]) + seg('t', [['dark', 'Night'], ['light', 'Day']]) + '</div>'
      + '<div class="storygos"><button type="button" class="btn storygo" data-go="save" disabled>Save picture</button>'
      + (second ? '<button type="button" class="btn storygo alt" data-go="' + second[0] + '" disabled>' + second[1] + '</button>' : '') + '</div>'
      + (ios && !app ? '<p>To save, pick Save Image.</p>' : '')
      + '<button type="button" class="storyx">Close</button></div>';
    document.body.appendChild(el);
    var img = el.querySelector('img'), pic = el.querySelector('.storypic');
    if (app && ios) appSaves().then(function (v) {
      saves = v; if (v) el.querySelector('.storyx').insertAdjacentHTML('beforebegin', '<p>To save, pick Save Image.</p>');
    });
    function ready(on) { [].forEach.call(el.querySelectorAll('.storygo'), function (b) { b.disabled = !on; }); }
    function mark(k, v) { [].forEach.call(el.querySelectorAll('[data-' + k + ']'), function (b) { var on = b.getAttribute('data-' + k) === v; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); }
    function show() {
      var k = kind + theme + shape, now = kind, th = theme, sh = shape; ready(false); blob = null; pic.setAttribute('aria-busy', 'true'); mark('t', theme); mark('s', shape); mark('k', kind);
      data[now] = data[now] || kinds.filter(function (x) { return x[0] === now; })[0][2]();
      (made[k] = made[k] || data[now].then(function (d) { return draw(now, d, th, sh); })).then(function (b) {
        if (kind + theme + shape !== k) return;
        blob = b; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b);
        img.src = url; img.alt = kinds.filter(function (x) { return x[0] === now; })[0][1] + ' picture'; img.hidden = false; ready(true); pic.removeAttribute('aria-busy');
      }).catch(function () { delete made[k]; delete data[now]; if (kind + theme + shape !== k) return; pic.removeAttribute('aria-busy'); CoasterHub.toast('<span>Could not make the picture. Try again.</span>'); });
    }
    function close() { document.removeEventListener('keydown', key); el.remove(); if (url) URL.revokeObjectURL(url); }
    function key(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', key);
    el.addEventListener('click', function (e) {
      if (e.target === el || e.target.closest('.storyx')) return close();
      var t = e.target.closest('[data-t],[data-s],[data-k]');
      if (t) { theme = t.getAttribute('data-t') || theme; shape = t.getAttribute('data-s') || shape; kind = t.getAttribute('data-k') || kind; return show(); }
      var g = e.target.closest('.storygo'); if (!g || !blob) return;
      var go = g.getAttribute('data-go'), name = 'coaster-hub-' + slug + (kind === 'passport' ? '-wrapped' : kind === 'alltime' ? '-all-time-wrapped' : '') + (shape === 'post' ? '-post' : '') + '.png';
      if (go === 'copy') {
        navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(function () { CoasterHub.toast('<span>Copied the picture.</span>'); }, function () { CoasterHub.toast('<span>Could not copy it. Try Save picture.</span>'); });
        return;
      }
      var B = plug('Browser');
      if (B && (!canShare || (go === 'save' && !(ios && saves)))) { B.open({ url: 'https://coasterhub.org/user/' + encodeURIComponent(slug) + '?story=' + kind }); return; }
      if (canShare && (go === 'share' || ios)) {
        navigator.share({ files: [new File([blob], name, { type: 'image/png' })] }).catch(function (x) { if (x && x.name !== 'AbortError') CoasterHub.toast('<span>Could not open the share sheet.</span>'); });
        return;
      }
      var a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      CoasterHub.toast('<span>Saved the picture.</span>');
    });
    show();
  }
  window.CoasterHubStory = { open: open, draw: draw };
})();
