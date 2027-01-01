// Memorial video maker. Runs entirely in the browser: photos, captions and the letter never leave this computer.
// Opened from the Dog Photos Log sheet (menu "Make a memorial video"), which sets window.MEM = { dogs:[{key,name,photos:[{id,n}]}], memories:[{driver,dog,text}] }.
(() => {
const BASE = document.currentScript.src.replace(/[^/]*$/, ''), DATA = window.MEM || { dogs: [], memories: [] };
const W = 1920, H = 1080, FPS = 30, BAR = 4.4, TURN = 2, INTRO = 2, END = 4, OPEN0 = 4.6, OPEN1 = 8, PW = 810, PH = 940, X0 = (W - 2 * PW) / 2, Y0 = (H - PH) / 2, FGH = 300;
const MAXP = 20, MAXBAR = 44;
const LETTER = n => `${n || '[Dog]'}, thank you for sharing your beautiful soul with us.\n\nOnce part of our pack, always part of our pack.`;
const SIGN = 'With love forever, your four-legged and two-legged friends at Doggy Dates';

// ---------- screen ----------
document.head.insertAdjacentHTML('beforeend', `<style>
*{box-sizing:border-box}body{margin:0;font:15px/1.4 -apple-system,system-ui,Arial,sans-serif;color:#222;background:#f6f4ee}
#mm{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:22px;max-width:1300px;margin:0 auto;padding:16px 20px 40px}
#mm h2{font-size:16px;margin:20px 0 6px}#mm h2:first-child{margin-top:0}#mm small{color:#666;font-weight:400}
#mm input,#mm textarea,#mm select{width:100%;font:inherit;padding:8px 10px;border:1px solid #c9c4b6;border-radius:8px;background:#fff}
#mm textarea{resize:vertical}#mm button{font:inherit;font-weight:600;padding:8px 14px;border-radius:8px;border:1px solid #c9c4b6;background:#fff;cursor:pointer}
#mm button:disabled{opacity:.4;cursor:default}#mm button.go{background:#1e7a5a;border-color:#1e7a5a;color:#fff;font-size:18px;padding:13px 20px;width:100%}
.mp{display:grid;grid-template-columns:118px minmax(0,1fr);gap:12px;background:#fff;border:1px solid #e2ddcf;border-radius:10px;padding:10px;margin-bottom:10px}
.mp img{width:118px;height:118px;object-fit:cover;border-radius:6px;background:#eee;display:block}.mp .t{display:flex;gap:6px;align-items:center;margin-bottom:6px;font-size:13px;color:#555}
.mp .t span{flex:1}#mm .mp .t button{padding:3px 9px;font-size:13px}.mp input{margin-top:6px}
.chips{display:flex;flex-direction:column;gap:6px}#mm .chips button{text-align:left;font-weight:400;font-size:14px;background:#fff8e2;border-color:#e6cf8c}
#side{position:sticky;top:12px;align-self:start}#cv{width:100%;display:block;border-radius:10px;background:#fbf6e8}
.nav{display:flex;gap:8px;align-items:center;margin:8px 0 14px}.nav span{flex:1;text-align:center;font-size:14px;color:#555}
#bar{height:10px;background:#ddd;border-radius:5px;overflow:hidden;margin-top:12px}#bar i{display:block;height:100%;width:0;background:#1e7a5a}
#say{margin-top:8px;font-weight:600}#say.err{color:#b3261e}.hid{display:none!important}
#save{display:block;text-align:center;margin-top:10px;font-weight:700;color:#1e7a5a}
@media(max-width:800px){#mm{grid-template-columns:1fr}#side{position:static;order:-1}}</style>`);
document.body.insertAdjacentHTML('beforeend', `<div id="mm"><div>
<div id="pickBox"><h2>1. Dog</h2><select id="pick"></select></div>
<h2>Name on the cover</h2><input id="nm" maxlength="40" placeholder="Dog's name">
<h2>2. Photos and captions <small id="cnt"></small></h2><div id="wait" class="hid"><small>From the Memories tab. Click one to use it as a caption.</small><div class="chips" id="chips"></div><br></div>
<div id="list"></div><input type="file" id="file" accept="image/*" multiple class="hid"><button id="add">+ Add photos from this computer</button>
<h2>3. Letter to the pet parent <small>(the last page)</small></h2><textarea id="letter" rows="9" maxlength="1200"></textarea>
<h2>Signed</h2><input id="sign" maxlength="120"></div>
<div id="side"><h2>Preview</h2><canvas id="cv" width="960" height="540"></canvas>
<div class="nav"><button id="prev">‹</button><span id="where"></span><button id="next">›</button><button id="play">▶ Play</button></div>
<button class="go" id="go">Make video</button><div id="bar" class="hid"><i></i></div><div id="say"></div><a id="save" class="hid"></a></div></div>`);
const $ = id => document.getElementById(id);
const say = (t, err) => { $('say').textContent = t; $('say').className = err ? 'err' : ''; };
let photos = [], dogKey = '', letterTouched = false, page = 0, busy = false, playing = null, dirty = true;

// ---------- artwork ----------
const IMG = {};
const load = (src, cors = true) => new Promise((ok, no) => { const i = new Image(); if (cors) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('Could not load ' + src.slice(0, 80))); i.src = src; });
const ready = Promise.all([
  ...['amb0.jpg', 'amb1.jpg', 'amb2.jpg', 'art0.jpg', 'art1.jpg', 'art2.jpg', 'night.jpg', 'cover.jpg', 'fg0.webp', 'fg1.webp', 'fg2.webp', 'pup.webp'].map(f => load(BASE + f).then(i => { IMG[f.split('.')[0]] = i; })),
  ...['letter', 'title', 'hand'].map(f => new FontFace('M' + f, `url(${BASE}${f}.woff2)`).load().then(x => document.fonts.add(x)))]);
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; return [c, x]; };
const ease = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const curl = t => t.replace(/(^|[\s(\[])"/g, '$1\u201c').replace(/"/g, '\u201d').replace(/'/g, '\u2019');
function mix(x, k, s, ...at) { const i = Math.min(1, Math.floor(s)), f = s - i, a = x.globalAlpha; x.drawImage(IMG[k + i], ...at); if (f > 0) { x.globalAlpha = a * f; x.drawImage(IMG[k + (i + 1)], ...at); x.globalAlpha = a; } }
function text(x, t, cx, cy, font, fill, align = 'center') { x.font = font; x.fillStyle = fill; x.textAlign = align; x.textBaseline = 'alphabetic'; const m = x.measureText(t); x.fillText(t, cx, cy + (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2); }
function wrap(x, t, font, width) {   // fewest lines, evenly balanced
  x.font = font; const wd = s => x.measureText(s).width;
  const fill = w => { const l = ['']; t.split(/\s+/).filter(Boolean).forEach(s => { const c = l[l.length - 1]; if (c && wd(c + ' ' + s) > w) l.push(s); else l[l.length - 1] = (c + ' ' + s).trim(); }); return l; };
  const n = fill(width).length; let lo = Math.min(150, width), hi = width;
  while (hi - lo > 4) { const m = (lo + hi) / 2, l = fill(m); if (l.length > n || Math.max(...l.map(wd)) > width) lo = m; else hi = m; }
  return fill(hi);
}
let st = null;   // the built card: pages, turns, timing
function build() {
  const name = curl($('nm').value.trim() || ' '), P = photos.filter(p => p.img), N = P.length, note = i => typeof i === 'number' && P[i].cap.trim() ? P[i] : null;
  const S = N % 2 === 0 ? [[null, N ? 0 : 'note']] : [];
  for (let i = N % 2 === 0 ? 1 : 0; i < N; i += 2) S.push([i, i + 1 < N ? i + 1 : 'note']);
  // Longer captions and a longer letter stay on screen longer.
  const holds = S.slice(0, -1).map(pair => { const w = pair.reduce((n, i) => n + (note(i) ? note(i).cap.trim().split(/\s+/).length : 0), 0); return (pair[0] === null ? 1 : 2) + (w ? Math.ceil(Math.max(0, w - 16) / 16) : 0); });
  const words = $('letter').value.trim().split(/\s+/).length, extra = Math.min(11, Math.ceil(Math.max(0, words - 32) / 13));
  while (holds.length && INTRO + holds.reduce((a, b) => a + b, 0) + extra > MAXBAR) { const k = holds.indexOf(Math.max(...holds)); if (holds[k] < 2) break; holds[k]--; }
  const turns = []; let b = INTRO; holds.forEach(h => { b += h; turns.push(b); });
  const pages = S.map((pair, j) => {
    const s = S.length > 1 ? 2 * j / (S.length - 1) : 2, [c, x] = canvas(2 * PW, PH), last = pair[1] === 'note';
    if (last) x.drawImage(IMG.night, 0, 0); else mix(x, 'art', s, 0, 0);
    if (pair[0] === null && !last) x.drawImage(IMG.pup, PW / 2 - Math.floor(IMG.pup.width * .46), PH - 120 - IMG.pup.height);
    if (last) letter(x);
    pair.forEach((i, side) => { if (typeof i === 'number') photo(x, P[i], i, side * PW + (side ? 6 : -6)); });
    const [g, gx] = canvas(2 * PW, FGH), i = Math.min(1, Math.floor(s)); gx.drawImage(IMG['fg' + i], 0, 0);
    if (s > i) { gx.globalCompositeOperation = 'source-atop'; gx.globalAlpha = s - i; gx.drawImage(IMG['fg' + (i + 1)], 0, 0); }
    x.drawImage(g, 0, PH - FGH + (pair.some(note) ? 62 : 40));
    const f = x.createLinearGradient(0, 0, 2 * PW, 0); for (let u = -20; u <= 20; u++) f.addColorStop(.5 + u / 80, `rgba(20,18,24,${.243 * Math.exp(-Math.abs(u) / 40 * 15)})`);
    x.fillStyle = f; x.fillRect(PW / 2, 0, PW, PH); return c;
  });
  const end = b + extra; st = { pages, turns, noteBar: b, music: end, total: (end + END) * BAR + 1.5, cover: cover(name) }; dirty = false; return st;
}
function cover(name) {
  const [c, x] = canvas(PW, PH); x.drawImage(IMG.cover, 0, 0); let s = 112; x.font = `${s}px Mtitle`; while (x.measureText(name).width > 620) x.font = `${--s}px Mtitle`;
  for (let k = 0; k < 3; k++) { x.shadowColor = k < 2 ? 'rgba(250,250,240,.6)' : 'transparent'; x.shadowBlur = k < 2 ? 32 : 0; text(x, 'in loving memory of', PW / 2, 158, '58px Mhand', 'rgb(36,66,92)'); text(x, name, PW / 2, 252, `${s}px Mtitle`, 'rgb(28,52,78)'); }
  return c;
}
let letterFits = true;
function letter(x) {
  const paras = curl($('letter').value.trim()).split(/\n+/).map(s => s.trim()).filter(Boolean), sign = curl($('sign').value.trim()); let rows, size;
  for (size = 38; size >= 22; size--) {
    const k = size / 38, a = `${size}px Mletter`, bs = Math.max(34, Math.round(45 * k)), b = `${bs}px Mhand`; rows = [];
    paras.forEach((p, i) => { wrap(x, p, a, size < 32 ? 660 : 620).forEach(t => rows.push([t, a, 'rgb(255,248,232)', size * 1.32])); rows.push(['', a, '', (i < paras.length - 1 ? 20 : 30) * k]); });
    if (sign) wrap(x, sign, b, 600).forEach(t => rows.push([t, b, 'rgb(255,214,140)', bs * .98]));
    if (rows.reduce((n, r) => n + r[3], 0) <= 560) break;
  }
  letterFits = size >= 22; let y = 150 + Math.max(0, (556 - rows.reduce((n, r) => n + r[3], 0)) / 2);
  rows.forEach(([t, f, c, h]) => { if (t) text(x, t, PW * 1.5, y + h / 2, f, c); y += h; });
}
const shade = (x, b, oy, a) => { x.shadowColor = `rgba(30,30,40,${a})`; x.shadowBlur = b; x.shadowOffsetX = oy * .4; x.shadowOffsetY = oy; };
function photo(x, p, i, x0) {
  let card = null;
  if (p.cap.trim()) {
    const who = curl(p.who.trim()); let size, lines, lh, h;
    for (size = 44; size > 27; size--) { lines = wrap(x, curl(p.cap.trim()), `${size}px Mhand`, 560); lh = Math.round(size * 1.04); h = lh * (lines.length + (who ? 1 : 0)) + 48; if (h <= 236) break; }
    x.font = `${size}px Mhand`; card = { who, size, lines, lh, h, w: Math.max(400, Math.max(...lines.map(l => x.measureText(l).width)) + 80) };
  }
  const k = Math.min(650 / p.img.width, (card ? Math.min(520, 738 - card.h) : 740) / p.img.height), w = p.img.width * k, h = p.img.height * k, ph = h + 32, cx = x0 + PW / 2;
  const top = card ? Math.max(24, (794 - ph - card.h + 22) / 2) : Math.max(36, 425 - ph / 2), deg = a => a * -Math.PI / 180;
  x.save(); x.translate(cx, top + ph / 2); x.rotate(deg([1.8, -1.5, -1.3, 1.6][i % 4])); shade(x, 24, 10, .43); x.fillStyle = 'rgb(253,252,248)'; x.fillRect(-w / 2 - 16, -ph / 2, w + 32, ph); x.shadowColor = 'transparent'; x.drawImage(p.img, -w / 2, -h / 2, w, h); x.restore();
  if (!card) return;
  x.save(); x.translate(cx + (i % 2 ? 14 : -14), top + ph - 22 + card.h / 2); x.rotate(deg([-1.2, 1.1, 1.0, -.9][i % 4])); shade(x, 18, 7, .41); x.fillStyle = 'rgb(255,250,236)'; x.fillRect(-card.w / 2, -card.h / 2, card.w, card.h); x.shadowColor = 'transparent';
  const f = `${card.size}px Mhand`, y = j => -card.h / 2 + 24 + card.lh * (j + .5); card.lines.forEach((l, j) => text(x, l, 0, y(j), f, 'rgb(44,62,92)'));
  if (card.who) text(x, '\u2013 ' + card.who, card.w / 2 - 32, y(card.lines.length), f, 'rgb(196,98,52)', 'right'); x.restore();
}

// ---------- animation ----------
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, FLY = Array.from({ length: 34 }, () => Array.from({ length: 6 }, rnd));
const glow = rgb => { const [c, x] = canvas(64, 64), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); for (let i = 0; i <= 16; i++) g.addColorStop(i / 16, `rgba(${rgb},${Math.exp(-((i / 16 * 20) ** 2) / 34)})`); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c; };
const POLLEN = glow('255,232,158'), STAR = glow('255,250,232'), [SC, SX] = canvas(W, H);
function dot(x, im, a, px, py, z) { if (a <= .004) return; x.globalAlpha = Math.min(1, a); x.drawImage(im, px - z / 2, py - z / 2, z, z); x.globalAlpha = 1; }
function shadowBox(x, l, t, r, b, blur, a) { x.save(); x.shadowColor = `rgba(20,20,30,${a})`; x.shadowBlur = blur; x.shadowOffsetX = 5000 + 4; x.shadowOffsetY = 16; x.fillStyle = '#000'; x.fillRect(l - 5000, t, r - l, b - t); x.restore(); }
function column(x, src, u, du, px, yMid, sc, dark) { const h = PH * sc, sw = Math.max(.5, Math.min(du, 24)), sx = Math.min(src.x + PW - sw, Math.max(src.x, src.x + u * PW - sw / 2)); x.drawImage(src.im, sx, 0, sw, PH, px, yMid - h / 2, 1, h); if (dark > .004) { x.fillStyle = `rgba(12,10,14,${dark})`; x.fillRect(px, yMid - h / 2, 1, h); } }
function leaf(x, front, back, k) {   // one page turning over the spine, with a soft bend
  const th = Math.PI * k, n = 48, bend = .95 * Math.sin(th), xs = [0], zs = [0], an = [];
  for (let i = 0, a = 0, b = 0; i < n; i++) { const t = Math.min(Math.PI, Math.max(0, th + bend * ((i + .5) / n - .62))); an.push(t); a += Math.cos(t); b += Math.sin(t); xs.push(a * PW / n); zs.push(b / n); }
  xs.forEach((v, i) => { xs[i] = v * (1 + .1 * zs[i]); }); const SPX = X0 + PW, lo = SPX + Math.min(0, ...xs), hi = SPX + Math.max(0, ...xs), d = .42 * Math.min(1, Math.max(...zs) * 2.2);
  x.fillStyle = `rgba(0,0,0,${d})`; x.fillRect(lo, Y0, hi - lo, PH);   // soft shadow on the pages below
  [[hi, Math.min(X0 + 2 * PW, hi + 280), hi, hi + 280], [Math.max(X0, lo - 280), lo, lo, lo - 280]].forEach(([l, r, g0, g1]) => { if (r <= l) return; const g = x.createLinearGradient(g0, 0, g1, 0); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(0,0,0,${i === 8 ? 0 : d * Math.exp(-i * 35 / 70)})`); x.fillStyle = g; x.fillRect(l, Y0, r - l, PH); });
  for (let i = 0; i < n; i++) {
    const xa = SPX + xs[i], xb = SPX + xs[i + 1], face = xb >= xa, l = Math.min(xa, xb), h = Math.max(xa, xb), dark = .34 * Math.sin(an[i]) ** 1.5 - (face ? .05 * Math.sin(2 * an[i]) : 0);
    for (let c = Math.ceil(l - .5); c < h - .5; c++) { const f = (c + .5 - xa) / (xb - xa), u = (i + f) / n; column(x, face ? front : back, face ? u : 1 - u, PW / n / (h - l), c, H / 2, 1 + .13 * (zs[i] + f * (zs[i + 1] - zs[i])), dark); }
  }
}
function scene(x, t) {
  const { pages, turns, noteBar } = st, s = turns.length ? 2 * turns.reduce((a, b) => a + ease((t - b * BAR) / TURN), 0) / turns.length : 2 * ease((t - OPEN0) / 3), L = im => ({ im, x: 0 }), R = im => ({ im, x: PW }), half = (p, px) => x.drawImage(p.im, p.x, 0, PW, PH, px, Y0, PW, PH);
  mix(x, 'amb', s, 0, 0, W, H);
  if (t >= OPEN1) {
    shadowBox(x, X0, Y0, X0 + 2 * PW, Y0 + PH, 48, .53); const j = turns.filter(b => t >= b * BAR).length, k = j ? (t - turns[j - 1] * BAR) / TURN : 1;
    if (k >= 1) x.drawImage(pages[j], X0, Y0); else { const a = pages[j - 1], b = pages[j]; half(L(a), X0); half(R(b), X0 + PW); leaf(x, R(a), L(b), ease(k)); }
    const n0 = noteBar * BAR;
    if (t > n0 + TURN) [...FLY, ...FLY].forEach(([a, b, c, e, f]) => dot(x, STAR, ease((t - n0 - TURN) / 2) * Math.max(0, Math.sin(t * (1 + 1.5 * c) + 6 * e)) ** 3, X0 + 2 * PW * ((a * 7 + f) % 1), Y0 + 31 + 24 * b - 7, 15));
    const u = (t - n0 - 4.5) / 1.3;   // one shooting star
    if (u > 0 && u < 1) for (let i = 39; i >= 0; i--) { const v = u - i * .006; if (v > 0) { x.fillStyle = `rgba(255,250,230,${(1 - i / 40) * Math.sin(Math.PI * u) * .5})`; x.beginPath(); x.arc(X0 + 640 + 1000 * v, 78 + 120 * v, 3.2 * (1 - i / 40), 0, 7); x.fill(); } }
  } else {   // the closed card, then the cover opening
    const k = ease((t - OPEN0) / (OPEN1 - OPEN0)), th = Math.PI * k, c = Math.cos(th), sn = Math.sin(th), sx = Math.round(W / 2 - PW / 2 * (1 - k)), far = sx + PW * c * (1 + .1 * sn), z = 1 + .13 * sn;
    shadowBox(x, Math.min(sx, sx + PW * c), Y0, sx + PW, Y0 + PH, 44, .47);
    if (k > 0) { half(R(pages[0]), sx); x.fillStyle = `rgba(40,36,40,${.31 * Math.max(0, c)})`; x.fillRect(sx, Y0, PW, PH); }
    if (k === 0) x.drawImage(st.cover, sx, Y0);
    else for (let p = Math.ceil(Math.min(sx, far) - .5); p < Math.max(sx, far) - .5; p++) { const f = (p + .5 - sx) / (far - sx), q = 1 + (z - 1) * f, u = f * z / q; column(x, L(c > 0 ? st.cover : pages[0]), c > 0 ? u : 1 - u, PW / Math.abs(far - sx), p, H / 2, q, .2 * sn); }
  }
  FLY.forEach(([a, b, c, e, f, g]) => dot(x, POLLEN, (.35 + .2 * s) * (.5 + .5 * Math.sin(t * (.8 + g) + 6 * b)) * (.5 + .5 * c), W * a + 60 * Math.sin(t * (.2 + .3 * c) + 6 * e), (((H * (1.1 - .75 * b) - t * (6 + 16 * f)) % (H * 1.05)) + H * 1.05) % (H * 1.05), 14 + 26 * g));
}
function frame(x, t, w = W, still = false) {
  SX.globalAlpha = 1; scene(SX, t); const z = (still ? 1 : 1 + .03 * (.5 - .5 * Math.cos(2 * Math.PI * t / 30))) * w / W, h = w * H / W;
  x.drawImage(SC, w / 2 - W * z / 2, h / 2 - H * z / 2, W * z, H * z); const g = still ? 1 : Math.max(0, Math.min(1, t / 1.5, (st.total - t) / 1.8)); if (g < 1) { x.fillStyle = `rgba(252,246,232,${1 - g})`; x.fillRect(0, 0, w, h); }
}

// ---------- preview ----------
const [, PX] = [0, $('cv').getContext('2d')]; PX.imageSmoothingQuality = 'high'; let timer = 0;
const showing = () => { const n = st.pages.length; page = Math.max(0, Math.min(n, page)); return page === 0 ? 3 : page - 1 < st.turns.length ? st.turns[page - 1] * BAR - .2 : st.noteBar * BAR + Math.max(TURN, OPEN1 - INTRO * BAR) + 1; };
function draw() { clearTimeout(timer); ready.then(() => { if (busy || playing) return; if (dirty || !st) build(); frame(PX, showing(), 960, true); const n = st.pages.length; $('where').textContent = page === 0 ? 'Cover' : page === n ? 'Last page, with the letter' : `Pages ${page} of ${n}`; $('prev').disabled = page === 0; $('next').disabled = page === n;
  if (!letterFits) say('The letter is too long to fit the page. Please shorten it a little.', true); else if ($('say').textContent.startsWith('The letter')) say(''); }).catch(e => say('The artwork did not load. Close this and open it again. (' + e.message + ')', true)); }
function change(p) { dirty = true; if (p !== undefined) page = p; stop(); $('save').classList.add('hid'); clearTimeout(timer); timer = setTimeout(draw, 250); keep(); }
const pageOf = i => (photos.length % 2 === 0 ? Math.floor((i + 1) / 2) : Math.floor(i / 2)) + 1;
function stop() { if (!playing) return; playing.pause(); playing = null; $('play').textContent = '▶ Play'; }
$('prev').onclick = () => { stop(); page--; draw(); }; $('next').onclick = () => { stop(); page++; draw(); };
$('play').onclick = async () => {
  if (playing) { stop(); draw(); return; } if (busy) return; await ready; if (dirty || !st) build();
  const a = playing = new Audio(`${BASE}music/${st.music}.aac`); $('play').textContent = '■ Stop'; try { await a.play(); } catch (e) { if (playing === a) { stop(); say('Could not play the music.', true); } return; }
  (function tick() { if (playing !== a) return; if (a.ended || a.currentTime >= st.total) { stop(); draw(); return; } frame(PX, a.currentTime, 960); $('where').textContent = `${Math.floor(a.currentTime)} of ${Math.round(st.total)} seconds`; requestAnimationFrame(tick); })();
};

// ---------- photos, captions, letter ----------
function keep() { if (!dogKey) return; try { localStorage.setItem('memorial:' + dogKey, JSON.stringify({ n: $('nm').value, l: letterTouched ? $('letter').value : null, s: $('sign').value, p: photos.filter(p => p.id).map(p => [p.id, p.cap, p.who]), off: p0.filter(x => !photos.some(p => p.id === x.id)).map(x => x.id) })); } catch (e) {} }
let p0 = [];
function el(tag, props, ...kids) { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; }
function list() {
  const box = $('list'); box.textContent = ''; $('cnt').textContent = photos.length ? `(${photos.length})` : '';
  photos.forEach((p, i) => {
    const go = d => { const j = i + d; [photos[i], photos[j]] = [photos[j], photos[i]]; list(); change(pageOf(j)); };
    const cap = el('textarea', { rows: 2, maxLength: 250, placeholder: 'Caption or memory (optional)', value: p.cap, oninput: () => { p.cap = cap.value; change(pageOf(i)); }, onfocus: () => { page = pageOf(i); draw(); } });
    const who = el('input', { maxLength: 40, placeholder: 'Who it is from (optional)', value: p.who, oninput: () => { p.who = who.value; change(pageOf(i)); } });
    box.append(el('div', { className: 'mp' }, el('img', { src: p.thumb || '', alt: '' }), el('div', {},
      el('div', { className: 't' }, el('span', { textContent: p.bad ? 'This photo did not load' : i === photos.length - 1 ? `Photo ${i + 1}, next to the letter` : `Photo ${i + 1}` }),
        el('button', { textContent: '↑', title: 'Move earlier', disabled: i === 0, onclick: () => go(-1) }), el('button', { textContent: '↓', title: 'Move later', disabled: i === photos.length - 1, onclick: () => go(1) }),
        el('button', { textContent: 'Remove', onclick: () => { photos.splice(i, 1); list(); change(); } })), cap, who)));
  });
  if (!photos.length) box.append(el('p', { textContent: dogKey ? 'No starred photos for this dog yet.' : DATA.dogs.length ? 'Pick a dog to see the starred photos.' : 'Add the photos you want in the video.' }));
  chips();
}
const norm = s => String(s).toLowerCase().replace(/\s*\([^)]*\)/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function chips() {
  const n = norm($('nm').value), k = norm(dogKey), m = DATA.memories.filter(r => { const d = norm(r.dog); return d && (d === n || d === k || d.split(' ')[0] === n); }).filter(r => !photos.some(p => p.cap.trim() === r.text.trim())), box = $('chips');
  box.textContent = ''; $('wait').classList.toggle('hid', !m.length);
  m.forEach(r => box.append(el('button', { textContent: `“${r.text}”${r.driver ? ' – ' + r.driver : ''}`, onclick: () => { const i = photos.findIndex(p => !p.cap.trim()); if (i < 0) return say('Every photo already has a caption.', true); photos[i].cap = r.text.slice(0, 250); photos[i].who = r.driver || ''; list(); change(pageOf(i)); } })));
}
async function shrink(src, cors) { const i = await load(src, cors), k = Math.min(1, 1600 / Math.max(i.width, i.height)), [c, x] = canvas(Math.round(i.width * k), Math.round(i.height * k)); x.drawImage(i, 0, 0, c.width, c.height); return c; }
let pickNo = 0;
async function pickDog(key) {
  const my = ++pickNo, d = DATA.dogs.find(x => x.key === key); dogKey = d ? key : ''; p0 = d ? d.photos : []; let s = null; try { s = JSON.parse(localStorage.getItem('memorial:' + key)); } catch (e) {}
  say(''); $('nm').value = s ? s.n : d ? d.name : ''; $('sign').value = s ? s.s : SIGN; letterTouched = !!(s && s.l !== null); $('letter').value = letterTouched ? s.l : LETTER($('nm').value.trim());
  const old = s ? s.p : [], rank = id => { const i = old.findIndex(o => o[0] === id); return i < 0 ? 1e6 : i; };
  photos = p0.filter(x => !(s && s.off.includes(x.id))).map((x, i) => ({ id: x.id, i, cap: '', who: '' })).sort((a, b) => rank(a.id) - rank(b.id) || a.i - b.i);
  photos.forEach(p => { const o = old.find(o => o[0] === p.id); if (o) [, p.cap, p.who] = o; p.thumb = `https://lh3.googleusercontent.com/d/${p.id}=w240`; });
  if (photos.length > MAXP) { photos.length = MAXP; say(`The video holds ${MAXP} photos, so only the first ${MAXP} are here.`); }
  page = 0; list(); change(0); const mine = photos.slice();
  await Promise.all(mine.map(p => shrink(`https://lh3.googleusercontent.com/d/${p.id}=w1600`, true).then(c => { p.img = c; }, () => { p.bad = true; })));
  if (my === pickNo) { if (mine.some(p => p.bad)) { say('Some photos did not load. Close this and try again, or download them and add them from this computer.', true); list(); } dirty = true; draw(); }
}
$('add').onclick = () => $('file').click();
$('file').onchange = async () => {
  const f = [...$('file').files]; $('file').value = ''; let bad = 0; if (photos.length + f.length > MAXP) say(`The video holds up to ${MAXP} photos.`, true);
  for (const x of f.slice(0, MAXP - photos.length)) { const u = URL.createObjectURL(x); try { const c = await shrink(u, false); photos.push({ img: c, thumb: u, cap: '', who: '' }); } catch (e) { bad++; } }
  if (bad) say(bad + ' of those could not be opened. Use JPG or PNG photos.', true); list(); change(photos.length ? pageOf(photos.length - 1) : 0);
};
$('nm').oninput = () => { if (!letterTouched) $('letter').value = LETTER($('nm').value.trim()); chips(); change(0); };
$('letter').oninput = () => { letterTouched = true; change(999); }; $('sign').oninput = () => change(999); $('letter').onfocus = $('sign').onfocus = () => { page = 999; draw(); };

// ---------- make the video ----------
function adts(buf) { const d = new Uint8Array(buf), out = []; for (let i = 0; i + 7 < d.length;) { if (d[i] !== 255 || (d[i + 1] & 240) !== 240) throw new Error('music file'); const n = ((d[i + 3] & 3) << 11) | (d[i + 4] << 3) | (d[i + 5] >> 5), h = d[i + 1] & 1 ? 7 : 9; if (n <= h) throw new Error('music file'); out.push(d.slice(i + h, i + n)); i += n; } return out; }
const script = src => new Promise((ok, no) => { if (window.Mp4Muxer) return ok(); document.head.append(el('script', { src, onload: ok, onerror: () => no(new Error('video code did not load')) })); });
let url = '';
$('go').onclick = async () => {
  if (busy) return; stop(); $('save').classList.add('hid');
  if (!$('nm').value.trim()) return say("Add the dog's name first.", true); if (!photos.length) return say('Add at least one photo first.', true); if (photos.some(p => !p.img)) return say(photos.some(p => p.bad) ? 'Remove the photos that did not load first.' : 'The photos are still loading. Try again in a moment.', true);
  if (!$('letter').value.trim()) return say('Write the letter first.', true);
  busy = true; const ctl = [...document.querySelectorAll('#mm button,#mm input,#mm textarea,#mm select')].filter(e => !e.disabled); ctl.forEach(e => { e.disabled = true; }); $('bar').classList.remove('hid'); let enc = null;
  try {
    say('Getting ready…'); await ready; build(); if (!letterFits) throw new Error('The letter is too long to fit the page. Please shorten it a little.');
    await script(BASE + 'mp4-muxer.js'); const total = st.total, rate = Math.round(Math.max(1.5e6, Math.min(4e6, 20e6 * 8 / total))), vp9 = window.MEM_TEST_VP9;   // about 20 MB, so it still fits in an email
    const cfg = { codec: vp9 ? 'vp09.00.40.08' : 'avc1.640028', width: W, height: H, bitrate: rate, framerate: FPS, ...(vp9 ? {} : { avc: { format: 'avc' } }) };
    if (typeof VideoEncoder === 'undefined' || !(await VideoEncoder.isConfigSupported(cfg)).supported) throw new Error('This browser cannot make videos. Please use Google Chrome on a computer.');
    const r = await fetch(`${BASE}music/${st.music}.aac`); if (!r.ok) throw new Error('The music did not load. Try again.'); const snd = adts(await r.arrayBuffer());
    const mux = new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), fastStart: 'in-memory', video: { codec: vp9 ? 'vp9' : 'avc', width: W, height: H, frameRate: FPS }, audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 } });
    const DUR = 1024 / 48000 * 1e6; snd.slice(0, Math.floor(total * 1e6 / DUR)).forEach((d, i) => mux.addAudioChunkRaw(d, 'key', i * DUR, DUR, i ? undefined : { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: 48000, description: new Uint8Array([0x11, 0x90]) } }));
    let fail = null; enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => { fail = e; } }); enc.configure(cfg);
    const [c, x] = canvas(W, H), n = Math.floor(total * FPS), t0 = performance.now(); let last = t0;
    for (let i = 0; i < n; i++) {
      if (fail) throw fail; frame(x, i / FPS); const f = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      while (enc.encodeQueueSize > 4 && !fail) await new Promise(r => { const k = setTimeout(r, 50); enc.addEventListener('dequeue', () => { clearTimeout(k); r(); }, { once: true }); });
      if (performance.now() - last > 200) { last = performance.now(); $('bar').firstChild.style.width = 100 * i / n + '%'; say(`Making the video… ${Math.round(100 * i / n)}%. Keep this window open.`); PX.drawImage(c, 0, 0, 960, 540); await new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = r; m.port2.postMessage(0); }); }   // (setTimeout would crawl if the tab is in the background)
    }
    await enc.flush(); if (fail) throw fail; mux.finalize(); const blob = new Blob([mux.target.buffer], { type: 'video/mp4' }); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
    const a = $('save'); a.href = url; a.download = `In loving memory of ${$('nm').value.trim().replace(/[\\/:*?"<>|]/g, '')}.mp4`; a.textContent = `⬇ Save the video again (${Math.round(blob.size / 1e5) / 10} MB)`; a.removeAttribute('target'); a.classList.remove('hid'); a.click();
    window.MEM_RESULT = { size: blob.size, secs: total, took: (performance.now() - t0) / 1000, blob }; say('Done. The video is in your Downloads folder.');
  } catch (e) { say(e.message || 'Something went wrong. Please try again.', true); }
  finally { try { if (enc && enc.state !== 'closed') enc.close(); } catch (e) {} busy = false; ctl.forEach(e => { e.disabled = false; }); $('bar').classList.add('hid'); $('prev').disabled = $('next').disabled = false; }
};

// ---------- start ----------
if (DATA.dogs.length) { const s = $('pick'); s.append(el('option', { value: '', textContent: 'Pick a dog' })); DATA.dogs.forEach(d => s.append(el('option', { value: d.key, textContent: `${d.key}: ${d.photos.length} starred photo${d.photos.length === 1 ? '' : 's'}` }))); s.onchange = () => pickDog(s.value); } else $('pickBox').classList.add('hid');
$('sign').value = SIGN; $('letter').value = LETTER(''); list(); if (DATA.dogs.length === 1) { $('pick').value = DATA.dogs[0].key; pickDog(DATA.dogs[0].key); } else draw();
})();
