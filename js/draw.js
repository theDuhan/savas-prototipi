'use strict';
/* Çizim: arena, eklemli karakterler, uyarı alanları, efektler */
const U = 56, DY = .62, INK = Art.INK, PI = Math.PI, D2R = PI / 180, S0 = .122, Q0 = 1 / S0, PAPER = '#f4ecd6', GOLD = '#ffcf4a';
const FW = AW * U, FH = AH * U * DY, VIEW = [1250, 850], MARK = 1.2;
let cv, cx, menuCam = null, padR = 0, vw = 1000, vh = 620, sc = 1, camX = 400, camY = 0, FLAT = null, zoom = 1, DP = 1, QUAL = 1, fdt = 1;
const X = x => x * U, Y = y => y * U * DY;

/* ---------- küçük çizim deposu: gölge, toz, kıvılcım, sayı gibi hep aynı şekiller bir kez çizilir, sonra resim olarak basılır ---------- */
const oc = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') try { const v = new OffscreenCanvas(w, h); if (v.getContext('2d')) return v; } catch (e) { } const v = document.createElement('canvas'); v.width = w; v.height = h; return v; };
const seal = v => { try { return v.transferToImageBitmap ? v.transferToImageBitmap() : v; } catch (e) { return v; } }; // artık değişmeyecek resim: tarayıcı her karede kopyasını çıkarmaz
const SP = {
  cv: null, g: null, m: new Map(), k: 1, x: 0, y: 0, h: 0, full: false,
  reset(k) { this.k = k; this.m.clear(); this.x = this.y = this.h = 0; this.full = false; if (!this.cv) { this.cv = oc(8, 8); this.g = this.cv.getContext('2d'); } this.cv.width = Math.ceil(1000 * k); this.cv.height = Math.ceil(760 * k); },
  get(key, w, h, fn) {
    let q = this.m.get(key); if (q) return q; const k = this.k, W = Math.ceil(w * k) + 2, H = Math.ceil(h * k) + 2; let g = this.g, v = this.cv; if (this.m.size > 260) this.reset(k);
    if (this.x + W > v.width) { this.x = 0; this.y += this.h; this.h = 0; } if (this.y + H > v.height) this.full = true;
    if (this.full) { v = document.createElement('canvas'); v.width = W; v.height = H; g = v.getContext('2d'); q = [0, 0, W, H, W / k, H / k, v]; } else { q = [this.x, this.y, W, H, W / k, H / k, v]; this.x += W; this.h = Math.max(this.h, H); } this.m.set(key, q);
    g.save(); g.setTransform(1, 0, 0, 1, q[0], q[1]); g.beginPath(); g.rect(0, 0, W, H); g.clip(); g.setTransform(k, 0, 0, k, q[0] + W / 2, q[1] + H / 2); g.lineJoin = g.lineCap = 'round'; fn(g); g.restore(); return q;
  },
  close() { this.full = true; const H = Math.min(this.cv.height, this.y + this.h + 2), v = oc(this.cv.width, H); v.getContext('2d').drawImage(this.cv, 0, 0); const b = seal(v); this.cv.width = this.cv.height = 8; for (const q of this.m.values()) if (q[6] === this.cv) q[6] = b; settle(b); },
  put(c, q, x, y, sx = 1, sy = sx) { const w = q[4] * sx, h = q[5] * sy; c.drawImage(q[6], q[0], q[1], q[2], q[3], x - w / 2, y - h / 2, w, h); }
};

/* ---------- bölgelerin ışığı: her yerin tek ana rengi var. top/bot: karakterin üstüne ve altına düşen renk, k: gücü, rim: kenar ışığı,
   hz: parıltı ve gösterge rengi, vin/va: köşe karartması, sis: pus, kar: oda dışındaki karanlık, hava: uçuşanlar ---------- */
const LIGHTS = {
  sis: { top: '#b4d6e4', bot: '#6b93b0', k: .74, rim: '#dff6fa', ra: .8, hz: '#9fd8e6', vin: '4,10,18', va: .86, sis: '#9cc6d2', kar: '8,17,27', zem: '#101c28', hava: 'yagmur' },
  koz: { top: '#ffc09c', bot: '#94505c', k: .76, rim: '#ffd9a0', ra: .85, hz: '#ff9a6a', vin: '8,3,8', va: .86, sis: '#c4573a', kar: '14,5,11', zem: '#0f0810', hava: 'koz' },
  yosun: { top: '#d9f7d0', bot: '#78a892', k: .74, rim: '#f2ffe0', ra: .8, hz: '#a8f0c0', vin: '4,14,9', va: .8, sis: '#a9d8ac', kar: '7,19,14', zem: '#0f211a', hava: 'spor' },
  koy: { top: '#c9acca', bot: '#746ea0', k: .74, rim: '#ffc48a', ra: .8, hz: '#ffd09a', vin: '6,7,20', va: .8, sis: '#c48a9e', kar: '9,10,26', zem: '#141a2e', hava: 'atesbocegi' }
};
let LT = LIGHTS.sis;
/* bir takımın bütün parçaları tek resimde durur; rengi bir kez sürülür, her karede değil */
function litAtlas(A, ps, keep) {
  if (!A || A.lt === LT) return; A.raw = A.raw || A.img; const w = A.w || A.raw.width, h = A.h || A.raw.height, v = oc(w, h), g = v.getContext('2d'); g.drawImage(A.raw, 0, 0); g.globalCompositeOperation = 'multiply'; g.globalAlpha = LT.k; g.fillStyle = LT.top; g.fillRect(0, 0, w, h);
  if (ps) { g.globalAlpha = LT.k * .72; g.fillStyle = LT.bot; for (const n in ps) if (/^(thigh|shin|boot|skirt|tail)/.test(n)) { const p = ps[n]; g.fillRect(p.sx - 1, p.sy - 1, p.sw + 2, p.sh + 2); } } g.globalAlpha = 1; if (keep) { g.globalCompositeOperation = 'source-over'; for (const q of keep) { g.clearRect(q.sx, q.sy, q.sw, q.sh); g.drawImage(A.raw, q.sx, q.sy, q.sw, q.sh, q.sx, q.sy, q.sw, q.sh); } }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(A.raw, 0, 0); A.img = seal(v); A.lt = LT; for (const k in A.t) if (k !== '#fff') delete A.t[k];
}
function relight() {
  if (!KIT.k) return; const V = LT === LIGHTS.koy, F = V ? [KIT.foe.dummy, ...Object.values(KIT.npc || {})] : LT === LIGHTS.yosun ? [] : Object.values(KIT.foe); for (const K of [KIT.hero, ...F]) if (K) litAtlas(K.A, K.p);
  if (KIT.wpn) { litAtlas(KIT.wpn.axe.A, null, blade === 'koz' ? WKEYS.map(k => KIT.wpn[k]) : null); if (KIT.wpn.satir) litAtlas(KIT.wpn.satir.A); }
  if (CO.on) for (const r of CO.pl.values()) if (r.kk) litMate(r);
}
/* yumuşak ışık lekesi: renk başına tek küçük resim, üst üste toplanır */
const GLS = {}; function gl(c, x, y, r, col, a = 1, ry = r) {
  const q = GLS[col] ||= (() => { const v = oc(96, 96), g = v.getContext('2d'), d = g.createRadialGradient(48, 48, 0, 48, 48, 48), h = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)).join(','); for (const [t, k] of [[0, 1], [.25, .55], [.6, .14], [1, 0]]) d.addColorStop(t, `rgba(${h},${k})`); g.fillStyle = d; g.fillRect(0, 0, 96, 96); return seal(v); })();
  const o = c.globalAlpha, m = c.globalCompositeOperation; c.globalAlpha = o * a; c.globalCompositeOperation = 'lighter'; c.drawImage(q, x - r, y - ry, r * 2, ry * 2); c.globalAlpha = o; c.globalCompositeOperation = m;
}
const SOFT = 'rgba(8,11,20,.55)'; // eski mürekkep çizgisinin yerine geçen yumuşak koyu

/* ---------- takımlar: ekran ölçeğine göre bir kez çizilir ---------- */
const KIT = { k: 0, look: null, wpn: null, hero: null, foe: {} };
let look = Art.clean();
const kitScale = () => clamp(S0 * sc / QUAL * 1.12, .14, .9);
function buildKits(force) {
  const k = kitScale(); if (!force && KIT.k && k / KIT.k < 1.3 && k / KIT.k > .62) return;
  KIT.k = k; const kf = Math.min(k, .5); KIT.foe = {}; for (const n of ['raider', 'guard', 'archer', 'dummy']) KIT.foe[n] = Art.kit(n, kf); buildHero(); KIT.npc = {}; extraKits(); relight(); BK = null; SP.reset(clamp(sc / QUAL * 1.1, .6, 2));
}
/* öteki oyuncuların parçaları: görünüşleri ya da silahları değişince yeniden çizilir */
function litMate(r) { litAtlas(r.kk.hero.A, r.kk.hero.p); litAtlas(r.kk.wpn[r.w].A, null, FORMS[r.form].art === 'koz' ? [r.kk.wpn[r.w]] : null); }
function mateKit(r) { if (!KIT.k || r.kk && !r.dirty && r.kk.k === KIT.k) return r.kk; r.dirty = false; r.kk = { k: KIT.k, hero: Art.kit('hero', KIT.k, r.look), wpn: Art.weapons(KIT.k, r.look, FORMS[r.form].art, [r.w, 'bolt']) }; litMate(r); return r.kk; }
function mateTag(r) { const n = r.name || 'Oyuncu', F = '700 34px Alegreya,Georgia,serif', v = document.createElement('canvas'), g = v.getContext('2d'); g.font = F; const w = v.width = Math.ceil(g.measureText(n).width) + 20; v.height = 50; g.font = F; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = 'rgba(6,9,17,.8)'; g.strokeText(n, w / 2, 36); g.fillStyle = CO.color(r); g.fillText(n, w / 2, 36); return v; }
function drawMate(c, r) {
  const x = X(r.x), y = Y(r.y), col = CO.color(r); if (!mateKit(r)) return; shadow(c, x, y, .5); c.globalAlpha = .7; gRing(c, x, y, 32, col, 2.2); c.globalAlpha = r.inv > 0 && r.s !== 'move' && G.t % 8 < 3 ? .45 : 1; drawHero(c, r, x, y); c.globalAlpha = 1;
  r.tag ||= mateTag(r); const T = r.tag, w = T.width * .5, top = y - (r.s === 'dead' ? 62 : r.look.fit === 'siper' && r.look.helm ? 146 : 128); c.drawImage(T, x - w / 2, top - 23, w, 25); if (r.s !== 'dead' && G.mode === 'oda') { c.fillStyle = 'rgba(6,9,17,.75)'; c.fillRect(x - 24, top + 3, 48, 4.4); c.fillStyle = col; c.fillRect(x - 23, top + 4, 46 * clamp(r.hp / r.max, 0, 1), 2.4); }
  if (r.s === 'dead' && G.mode === 'oda') { const q = clamp(r.rv / 110, 0, 1), k = 40 + Math.sin(G.t * .1) * 2; gRing(c, x, y, k, 'rgba(143,227,207,.35)', 5); if (q > 0) gRing(c, x, y, k, '#8fe3cf', 7, -PI / 2, -PI / 2 + 2 * PI * q); gl(c, x, y, 90, '#8fe3cf', .4, 40); }
}
let blade = ''; // kuşanılan silahın çizimi
function buildHero() { const o = KIT.wpn; KIT.hero = Art.kit('hero', KIT.k, look); KIT.wpn = Art.weapons(KIT.k, look, blade); if (o && o.satir) KIT.wpn.satir = o.satir; relight(); }
function setBlade(b) { b = b || ''; if (b === blade) return; blade = b; if (KIT.k) buildHero(); }
/* yalnızca gerektiğinde kurulanlar: Reis ve köylüler */
let wantBoss = false;
function extraKits() {
  if (wantBoss && KIT.wpn && !KIT.foe.reis) { const k = Math.min(.8, KIT.k * 1.45); KIT.foe.reis = Art.kit('reis', k); KIT.wpn.satir = Art.tool('satir', k); }
  if (SCN.n === 'koy') for (const n in NPC) if (!KIT.npc[n]) KIT.npc[n] = Art.kit('hero', KIT.k, NPC[n].look);
  relight();
}
function setLook(q) { look = Art.clean(q); if (KIT.k) buildHero(); }

function initDraw(canvas) { cv = canvas; cx = cv.getContext('2d'); for (const n of ['gok', 'sur', 'zemin', 'on']) EL[n] = document.getElementById(n); fit(); setScene('sis'); document.fonts?.ready.then(() => { if (SP.m.size) { SP.reset(SP.k); if (!menuCam) warm(); } }); }
let rebuildT = 0;
function fit() {
  const r = cv.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height), dpr = DP = Math.min(2, devicePixelRatio || 1, Math.sqrt(3.4e6 / (w * h))) * QUAL;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const s = Math.max(Math.min(w / VIEW[0], h / VIEW[1]), h / 900) * zoom; sc = s * dpr; vw = w / s; vh = h / s;
  if (!KIT.k) buildKits(1); else { clearTimeout(rebuildT); rebuildT = setTimeout(() => { buildKits(); if (!menuCam) { bakeStart(); if (!SP.full) warm(); } }, 120); }
}

/* ---------- duruşlar ---------- */
const B = { hx: 18, hy: 10, wa: 0, lean: 3, cr: 2, st: 11, ox: -10, oy: 16, kn: 0 };
const IDLE = {
  sword: { hx: 19, hy: 13, wa: -56, lean: 3, cr: 3, st: 12 }, rapier: { hx: 29, hy: 3, wa: -9, lean: 3, cr: 7, st: 18, ox: -17, oy: 17 },
  wand: { hx: 21, hy: 9, wa: -72, lean: 2, cr: 1, st: 9, ox: 12, oy: 15 }, shield: { hx: 21, hy: 5, lean: 5, cr: 4, st: 13, ox: -13, oy: 13 },
  bow: { hx: 20, hy: 9, wa: -5, lean: 3, cr: 3, st: 12, ox: 8, oy: 13 }, fist: { hx: 22, hy: 1, lean: 7, cr: 5, st: 13, ox: 12, oy: 6 },
  raider: { hx: 17, hy: 13, wa: -38, lean: 13, cr: 9, st: 14, ox: -16, oy: 10 }, guard: { hx: 17, hy: 14, wa: -66, lean: 5, cr: 2, st: 15, ox: 8, oy: 20 },
  archer: { hx: 24, hy: 0, wa: 0, lean: 2, cr: 3, st: 11, ox: 6, oy: 5 }, reis: { hx: 20, hy: 14, wa: -58, lean: 8, cr: 4, st: 18 }
};
const TH1 = [{ hx: 4, hy: -2, wa: -4, lean: -3, cr: 8, st: 16 }, { hx: 42, hy: -5, wa: 0, lean: 14, cr: 11, st: 30, ox: -48, oy: 8 }, ['t', 138, -5]];
const ANIM = {
  ls1: [{ hx: -18, hy: -14, wa: -158, lean: -7, st: 10 }, { hx: 30, hy: 10, wa: 42, lean: 15, st: 23 }, ['v', -140, 45, 112]],
  ls2: [{ hx: 4, hy: 24, wa: 118, lean: 10, st: 20 }, { hx: 28, hy: -18, wa: -58, lean: 5, st: 18 }, ['v', 95, -70, 112]],
  ls3: [{ hx: 2, hy: -36, wa: -152, lean: -10, st: 12 }, { hx: 34, hy: 14, wa: 52, lean: 20, cr: 9, st: 27 }, ['v', -150, 62, 122]],
  lk1: [{ hx: -8, hy: -8, wa: -150, lean: -6 }, { hx: 39, hy: -10, wa: -172, lean: 17, st: 25, ox: 26, oy: -8 }, ['p', 50, -12]],
  lk2: [{ hx: 8, hy: 4, wa: -120, lean: -4, ox: -18, oy: 0 }, { hx: 6, hy: 2, wa: -110, lean: 26, st: 27, ox: 30, oy: -14 }, ['p', 48, -16]],
  lk3: [{ hx: 6, hy: 6, wa: -110, lean: 4 }, { hx: 4, hy: 0, wa: -120, lean: -10, kn: 1, st: 8 }, ['p', 44, 18]],
  lkb: [{ hx: 20, hy: 4, wa: -20, lean: 8 }, { hx: -36, hy: -6, wa: -8, lean: -16, st: 24 }, ['p', -52, -8]],
  lsH: [{ hx: -26, hy: -20, wa: -218, lean: -15, cr: 7, st: 17 }, { hx: 33, hy: 15, wa: 34, lean: 22, cr: 11, st: 31 }, ['h', -160, 80, 134]],
  lsO: [{ hx: -4, hy: 10, wa: -128, lean: 4, cr: 9 }, { hx: -8, hy: 10, wa: -146, lean: 35, cr: 10, st: 31, ox: 14, oy: 6 }, ['p', 40, 0]],
  lsT: [{ hx: -18, hy: 4, wa: -190, lean: -8, st: 14 }, { hx: 33, hy: 6, wa: 18, lean: 14, st: 25 }, ['h', -150, 60, 126]],
  lsY: [{ hx: -8, hy: 6, wa: -4, lean: -8, cr: 8, st: 18, ox: 26, oy: 5 }, { hx: 28, hy: 2, wa: 0, lean: 22, cr: 9, st: 35, ox: 58, oy: 2 }, ['t', 138, 2]],
  lsG: [{ hx: -14, hy: 8, wa: -140, lean: -6, ox: 4, oy: 0 }, { hx: -20, hy: 6, wa: -150, lean: 16, st: 26, ox: 42, oy: -6 }, null],
  ra1: TH1, ra2: [TH1[0], { ...TH1[1], hy: -14, wa: -6 }, ['t', 138, -14]], ra3: [TH1[0], { ...TH1[1], hy: 5, wa: 5 }, ['t', 138, 6]], ra4: [{ ...TH1[0], hx: -8, lean: -8 }, { ...TH1[1], lean: 21, st: 38, cr: 14 }, ['t', 152, -4]],
  raH: [{ hx: -8, hy: -3, wa: -2, lean: -6, cr: 14, st: 28 }, { hx: 44, hy: -4, wa: 0, lean: 26, cr: 17, st: 44, ox: -50, oy: 8 }, ['t', 150, -4]],
  raP: [{ hx: -8, hy: -3, wa: -2, lean: -6, cr: 14, st: 28 }, { hx: 44, hy: -4, wa: 0, lean: 28, cr: 18, st: 46, ox: -51, oy: 7 }, ['t', 170, -4]],
  raD: [{ hx: 2, hy: -4, wa: 6, lean: 6, cr: 10 }, { hx: 43, hy: 0, wa: 0, lean: 20, cr: 14, st: 36, ox: -48, oy: 8 }, ['t', 144, 0]],
  raT: [{ hx: -4, hy: -6, wa: -14, lean: -6, cr: 10 }, { hx: 43, hy: -4, wa: 0, lean: 17, cr: 12, st: 34, ox: -48, oy: 7 }, ['t', 146, -4]],
  raB: [{ hx: -10, hy: -14, wa: -140, lean: -2 }, { hx: 34, hy: -2, wa: 20, lean: -8, cr: 5, st: 20 }, ['v', -110, 50, 116]],
  raR: [{ hx: 20, hy: -10, wa: -80, lean: -5, cr: 6 }, { hx: 18, hy: -14, wa: -84, lean: -7, cr: 7, st: 20, ox: -30, oy: 14 }, null],
  raR2: [{ hx: 6, hy: -4, wa: -170, lean: 10 }, { hx: 42, hy: -8, wa: -176, lean: 26, st: 40, cr: 12 }, ['p', 58, -8]],
  wa1: [{ hx: 4, hy: -14, wa: -118, lean: -5 }, { hx: 36, hy: -9, wa: -18, lean: 9, st: 18 }, null], wa2: [{ hx: 10, hy: 18, wa: 30, lean: 0 }, { hx: 36, hy: -12, wa: -30, lean: 7, st: 18 }, null], wa3: [{ hx: -6, hy: -22, wa: -140, lean: -9 }, { hx: 38, hy: -6, wa: -8, lean: 13, st: 23 }, null],
  waP: [{ hx: 0, hy: 4, wa: -88, lean: -6 }, { hx: 36, hy: 0, wa: -86, lean: 16, st: 25, ox: 34, oy: 14 }, ['p', 62, 0]],
  waF: [{ hx: -8, hy: -10, wa: -130, lean: -5 }, { hx: 36, hy: -4, wa: 8, lean: 12, st: 23 }, null], waT: [{ hx: -14, hy: 4, wa: -160, lean: -9 }, { hx: 34, hy: 0, wa: 10, lean: 14, st: 25 }, ['h', -110, 60, 118]],
  wS1: [{ hx: 10, hy: -20, wa: -90 }, { hx: 40, hy: -8, wa: -4, lean: 16, st: 27 }, null], wS2: [{ hx: 14, hy: -34, wa: -90 }, { hx: 16, hy: 16, wa: -90, cr: 12, lean: 6, st: 21 }, null], wS3: [{ hx: 6, hy: -34, wa: -100 }, { hx: 30, hy: 4, wa: 10, lean: 14, st: 23 }, null],
  sh1: [{ hx: -12, hy: -2, lean: -8 }, { hx: 42, hy: -5, lean: 17, st: 26 }, ['p', 60, -4]], sh2: [{ hx: 8, hy: 4, lean: -4, ox: -22, oy: 0 }, { hx: 2, hy: 6, lean: 18, st: 26, ox: 44, oy: -9 }, ['p', 58, -9]],
  sh3: [{ hx: -30, hy: -8, lean: -18, st: 18 }, { hx: 43, hy: -14, lean: 18, st: 28 }, null], shK: [{ hx: -32, hy: -14, lean: -24, cr: 8, st: 20 }, { hx: 43, hy: -14, lean: 24, st: 32 }, null],
  sf1: [{ hx: -10, hy: 0, lean: -4 }, { hx: 44, hy: -9, lean: 18, st: 26 }, ['p', 56, -9]], sf2: [{ hx: 14, hy: 2, lean: 2 }, { hx: 8, hy: 0, lean: -18, kn: 2, st: 6 }, ['p', 58, 12]],
  shB: [{ hx: 6, hy: 0, lean: -4, cr: 9 }, { hx: 44, hy: -4, lean: 25, cr: 8, st: 33 }, ['p', 64, -4]], shR: [{ hx: 18, hy: 0, lean: 6, cr: 10 }, { hx: 33, hy: 0, lean: 28, cr: 9, run: 1 }, null],
  shT: [{ hx: -22, hy: 4, lean: -8 }, { hx: 40, hy: 2, lean: 9, st: 21 }, ['h', -200, 160, 100]], shS: [{ hx: 6, hy: -36, lean: -12, cr: 4 }, { hx: 25, hy: 26, lean: 27, cr: 18, st: 23 }, null],
  ar1: [{ hx: 27, hy: -4, wa: -1, lean: 4, ox: 40, oy: -2 }, { hx: 12, hy: -8, wa: -13, lean: -10, st: 21, ox: 26, oy: -8 }, null],
  arD: [{ hx: -4, hy: 0, wa: 28, lean: -8 }, { hx: 35, hy: -6, wa: -112, lean: 19, st: 27, ox: 26, oy: 8 }, ['p', 56, -8]],
  arG: [{ hx: 25, hy: 2, wa: 2, lean: 8, cr: 9 }, { hx: 8, hy: -10, wa: -24, lean: -20, cr: 3, st: 17 }, null]
};
Object.assign(ANIM, {
  lsS: [{ hx: -24, hy: 2, wa: -195, lean: -10, st: 16 }, { hx: 37, hy: 4, wa: 2, lean: 6, cr: 6, st: 21 }, null],
  lsU: [{ hx: 8, hy: 30, wa: 112, lean: 18, cr: 15, st: 27 }, { hx: 24, hy: -34, wa: -72, lean: -7, st: 17 }, ['v', 112, -98, 126]],
  lsK: [{ hx: -4, hy: -4, wa: -150, lean: 2, st: 20 }, { hx: 39, hy: -10, wa: -172, lean: 20, st: 28, ox: 26, oy: -8 }, ['p', 52, -12]],
  lsB: [{ hx: -30, hy: 4, wa: -236, lean: -20, cr: 11, st: 21 }, { hx: 36, hy: 11, wa: 22, lean: 25, cr: 13, st: 37 }, ['h', -178, 96, 158]],
  raG: [{ hx: 0, hy: 2, wa: 4, lean: 4, cr: 14 }, { hx: 43, hy: 2, wa: 0, lean: 24, cr: 18, st: 42, ox: -50, oy: 8 }, ['t', 146, 2]],
  raF: [{ hx: 6, hy: -4, wa: -2, lean: 6, cr: 9, st: 22 }, { hx: 44, hy: -4, wa: 0, lean: 17, cr: 12, st: 32, ox: -48, oy: 7 }, ['t', 150, -4]],
  raS: [{ hx: 4, hy: -32, wa: -58, lean: -12 }, { hx: 30, hy: 27, wa: 56, lean: 25, cr: 17, st: 27 }, null],
  raC: [{ hx: -16, hy: 0, wa: -170, lean: -6 }, { hx: 43, hy: 0, wa: 0, lean: 7, cr: 8, st: 22 }, null],
  wS4: [{ hx: 6, hy: -30, wa: -100 }, { hx: 38, hy: -12, wa: -12, lean: 12, st: 23 }, null], wS5: [{ hx: 12, hy: -34, wa: -90 }, { hx: 38, hy: -20, wa: -30, lean: 8, st: 21 }, null], wS6: [{ hx: 16, hy: -8, wa: -90 }, { hx: 20, hy: 25, wa: 62, lean: 20, cr: 14, st: 20 }, null],
  shG: [{ hx: 4, hy: -37, lean: -11, cr: 2 }, { hx: 27, hy: 28, lean: 27, cr: 18, st: 25 }, null], shU: [{ hx: 9, hy: 27, lean: 17, cr: 16, st: 25 }, { hx: 28, hy: -36, lean: -8, st: 16 }, ['v', 84, -86, 74]],
  shO: [{ hx: -28, hy: 0, lean: -15, st: 18 }, { hx: 36, hy: -22, lean: 5, ox: -46, oy: 10, st: 20 }, null], sfH: [{ hx: 16, hy: 4, lean: 8, cr: 12 }, { hx: 10, hy: -6, lean: -9, kn: 1, cr: -7, ox: -20, oy: 4 }, ['p', 58, 4]],
  arE: [{ hx: 27, hy: 6, wa: 16, lean: 8, cr: 7, ox: 40, oy: 13 }, { hx: 14, hy: 0, wa: 6, lean: -5, cr: 5, st: 20, ox: 28, oy: 4 }, null], arY: [{ hx: 22, hy: -12, wa: -52, lean: -7, ox: 32, oy: -20, st: 18 }, { hx: 14, hy: -8, wa: -64, lean: -13, st: 20, ox: 22, oy: -16 }, null],
  arR: [{ hx: 15, hy: 15, wa: 48, lean: 10, cr: 5, ox: 20, oy: 30 }, { hx: 18, hy: 10, wa: 30, lean: 6, cr: 4, ox: 32, oy: 16 }, null]
});
for (const k of ['arN', 'arK', 'arT', 'ar2', 'ar3', 'arF', 'arX', 'arJ']) ANIM[k] = ANIM.ar1; ANIM.raL = ANIM.raP; ANIM.raK = ANIM.raP; ANIM.raQ = ANIM.raF;
const FANIM = {
  cut: [{ hx: -18, hy: -22, wa: -168, lean: -12, cr: 5 }, { hx: 34, hy: 9, wa: 36, lean: 25, st: 28 }, ['v', -140, 40, 88]], cut2: [{ hx: 28, hy: 18, wa: 74, lean: 18 }, { hx: 30, hy: -18, wa: -66, lean: 9, st: 24 }, ['v', 70, -80, 88]],
  axe: [{ hx: -8, hy: -40, wa: -158, lean: -15, cr: 4, ox: -12, oy: -26 }, { hx: 37, hy: 20, wa: 36, lean: 30, cr: 15, st: 31, ox: 25, oy: 21 }, ['v', -140, 48, 132]],
  rush: [{ hx: 2, hy: 6, wa: -118, lean: -10, cr: 15, st: 20 }, { hx: 4, hy: 4, wa: -128, lean: 38, cr: 10, run: 1, ox: 24, oy: -2 }, null],
  arrow: [{ hx: 36, hy: -9, lean: -3, ox: -12, oy: -10, st: 17 }, { hx: 36, hy: -9, lean: 0, ox: -27, oy: 4, st: 17 }, null]
};
FANIM.volley = FANIM.arrow;
Object.assign(FANIM, {
  pala: [{ hx: -20, hy: -34, wa: -176, lean: -14, cr: 4, st: 20 }, { hx: 36, hy: 16, wa: 34, lean: 26, cr: 12, st: 32 }, ['v', -150, 46, 122]],
  pala2: [{ hx: 26, hy: 20, wa: 74, lean: 18, st: 26 }, { hx: 32, hy: -12, wa: -40, lean: 8, st: 28 }, ['h', 70, -140, 124]],
  pala3: [{ hx: 0, hy: -48, wa: -150, lean: -18, cr: 2, st: 20 }, { hx: 38, hy: 24, wa: 44, lean: 34, cr: 18, st: 38 }, ['v', -150, 60, 132]],
  cak: [{ hx: 4, hy: -52, wa: -104, lean: -14, cr: -2, st: 16 }, { hx: 30, hy: 32, wa: 62, lean: 34, cr: 22, st: 32 }, null],
  atla: [{ hx: -8, hy: -44, wa: -150, lean: 10, cr: 16, st: 20 }, { hx: 32, hy: 32, wa: 58, lean: 34, cr: 24, st: 34 }, null],
  boga: [{ hx: -16, hy: 14, wa: 150, lean: 30, cr: 20, st: 30 }, { hx: -18, hy: 12, wa: 156, lean: 52, cr: 14, run: 1 }, null],
  firtina: [{ hx: -26, hy: 0, wa: -190, lean: -8, cr: 8, st: 22 }, { hx: 42, hy: 2, wa: 0, lean: 8, cr: 10, st: 24 }, null],
  cagir: [{ hx: 16, hy: -10, wa: -84, lean: -4, st: 18 }, { hx: 12, hy: -50, wa: -92, lean: -16, cr: 0, st: 22 }, null],
  kukre: [{ hx: 20, hy: 14, wa: -40, lean: 22, cr: 12, st: 20 }, { hx: 26, hy: -20, wa: -70, lean: -20, cr: 4, st: 28 }, null]
});
const mixP = (a, b, t) => { const o = {}; for (const k in B) o[k] = lerp(a[k] ?? B[k], b[k] ?? B[k], t); o.run = t > .5 ? b.run : a.run; return o; };
const eo = t => 1 - (1 - t) ** 3, eio = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
function animPose(id, set, I, f, st, multi) {
  const A = set[id]; if (!A) return { ...B, ...I };
  const [s, a, r] = f, w = { ...I, ...A[0] }, k = { ...I, ...A[1] };
  if (st <= s) return mixP(I, w, eo(st / (s || 1)));
  if (multi && st <= s + a) { const q = ((st - s - 1) % multi.every) / multi.every; return mixP(w, k, q < .5 ? 1 : .35); }
  if (st <= s + a) return mixP(w, k, eo(Math.min(1, (st - s) / Math.min(a, 1.7)))); // temas anında silah hedefte
  return mixP(k, I, eio(clamp((st - s - a - r * .25) / (r * .75), 0, 1)));
}

/* ---------- iskelet: parçalar eklemlerden döner; birimler çizim birimi, duruşlar px ---------- */
const deg = Math.PI / 180;
function solve(a, b, l1, l2, bend, ground) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = hyp(dx, dy) || 1; const m = l1 + l2 - 3;
  if (d > m) { if (ground && Math.abs(dy) < m) dx = Math.sign(dx || 1) * Math.sqrt(m * m - dy * dy); else { dx *= m / d; dy *= m / d; } d = hyp(dx, dy); }
  d = Math.max(d, Math.abs(l1 - l2) + 4); const g = Math.atan2(dy, dx) + Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * bend, j = [a[0] + Math.cos(g) * l1, a[1] + Math.sin(g) * l1], e = [a[0] + dx, a[1] + dy];
  return { j, e, a1: g - PI / 2, a2: Math.atan2(e[1] - j[1], e[0] - j[0]) - PI / 2 };
}
/* kol: dirsek hep aşağı ve arkaya bakar, el baş üstüne çıkınca öne döner. İki yön arasında kol kısalarak geçer; M (kişinin hafızası) geçişi birkaç kareye yayar, zıplamaz */
function bendArm(a, b, l1, l2, M, key) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = hyp(dx, dy) || 1; const m = l1 + l2 - 3; if (d > m) { dx *= m / d; dy *= m / d; d = m; }
  const n = Math.max(d, Math.abs(l1 - l2) + 4), u = dx / d, v = dy / d; let K = clamp((u + v * v * clamp((d - 110) / 150, 0, 1)) * 5, -1, 1); if (M) { const dt = G.t - M.t, o = M[key]; if (o !== undefined && dt >= 0 && dt < 20) K = o + clamp(K - o, -.26 * dt, .26 * dt); M[key] = K; } const c = clamp((l1 * l1 + n * n - l2 * l2) / (2 * l1 * n), -1, 1), h = Math.sqrt(1 - c * c) * l1 * K, j = [a[0] + u * c * l1 - v * h, a[1] + v * c * l1 + u * h], e = [a[0] + dx, a[1] + dy];
  return { j, e, a1: Math.atan2(j[1] - a[1], j[0] - a[0]) - PI / 2, a2: Math.atan2(e[1] - j[1], e[0] - j[0]) - PI / 2, k1: hyp(j[0] - a[0], j[1] - a[1]) / l1, k2: hyp(e[0] - j[0], e[1] - j[1]) / l2 };
}
/* A: {x,y,z,face,size,kit,P,run,walk,wpn,wo,rot,noShield,hurt} */
const EYES = { raider: [[8, -120, 46], [90, -122, 46]], guard: [[-28, -152, 36], [108, -160, 40]], reis: [[-10, -132, 74], [118, -132, 74]] };
function drawActor(c, A) {
  if (!FLAT && LT.ra) { FLAT = LT.rim; c.save(); const o = c.globalAlpha; c.globalAlpha = o * LT.ra; c.translate(.7, -1.9); drawBody(c, A); c.restore(); c.globalAlpha = o; FLAT = null; }
  drawBody(c, A);
}
function drawBody(c, A) {
  const K = A.kit, s = K.sk, p = K.p, P = A.P, W = A.W || KIT.wpn, F = FLAT, put = (q, x, y, r, a, b) => Art.put(c, q, x, y, r, F, a, b), t = G.t, z = A.size * S0 * s.sc;
  c.save(); c.translate(A.x, A.y - (A.z || 0)); c.scale(z * A.face, z);
  if (A.rot) { c.translate(0, -400); c.rotate(A.rot); c.translate(0, 400); }
  if (A.sq) c.scale(1 + A.sq, 1 - A.sq);
  const run = A.run || P.run, ph = A.walk, bob = (run ? -Math.abs(Math.sin(ph)) * 4 : Math.sin(t * .07 + (A.seed || 0)) * .9) * Q0, le = P.lean * D2R + (run && !P.run ? .12 : 0), hip = [0, -s.hip + P.cr * Q0 * .8 + bob];
  const R2 = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)], sh = [hip[0] + Math.sin(le) * s.T, hip[1] - Math.cos(le) * s.T], hand = s.hand || 1;
  let fa = [P.st + 2, 0], fb = [-P.st, 0]; if (run) { fa = [Math.sin(ph) * 19 + 2, Math.min(0, -Math.cos(ph) * 11)]; fb = [-Math.sin(ph) * 19, Math.min(0, Math.cos(ph) * 11)]; }
  const kick = P.kn > .3; if (kick) { fa = P.kn > 1.2 ? [44 * P.kn / 2, -38] : [24, -20]; fb = [-4, 0]; }
  const leg = (f, n) => { const up = f[1] < -.5, H = [hip[0] + s.hx[n ? 0 : 1], hip[1] + 14], m = n ? '' : '2', kq = Math.min(1, -f[1] / 9); let q = solve(H, [f[0] * Q0, f[1] * Q0 - s.ank], s.l[0], s.l[1], -1, !up), br = up ? clamp(q.a2 * .8, -1.3, 1.1) * kq : 0; if (up && !kick) q = solve(H, [f[0] * Q0, f[1] * Q0 - s.ank - Math.abs(Math.sin(br)) * 62], s.l[0], s.l[1], -1, false); put(p['thigh' + m], hip[0] + s.hx[n ? 0 : 1], hip[1] + 14, q.a1); put(p['shin' + m], q.j[0], q.j[1], q.a2); put(p['boot' + m], q.e[0], q.e[1], br); };
  const sway = Math.sin(t * .07 + (A.seed || 0)) * .02 - (run ? .1 + Math.sin(ph * 2) * .05 : 0) - le * .25;
  // arkadakiler: kuyruk, pelerin, sadak
  if (p.cape) { const q = R2(-105, -50, le); Art.cloth(c, p.cape, sh[0] + q[0], sh[1] + q[1], le * .5 + (run ? .42 : .03), (run ? -150 : -10) - le * 190, t * .11, F); }
  if (p.tail) Art.tail(c, p.tail, hip[0] - 92, hip[1] - 26, PI - .62 - le * .5 + (run ? .35 : 0), 1.9 - (run ? .9 : 0), t * .06, F);
  if (p.back) { const q = R2(-153, 75, le); put(p.back, sh[0] + q[0], sh[1] + q[1], le); }
  leg(fb, 0); if (!kick) leg(fa, 1);
  if (p.skirt) { const q = R2(s.skirt[0], s.skirt[1], le); put(p.skirt, hip[0] + q[0], hip[1] + q[1], le * .5 + sway * .5); }
  if (kick) leg(fa, 1);
  put(p.body, hip[0], hip[1], le); if (p.fur) put(p.fur, sh[0], sh[1], le * .9);
  /* kollar: gövdenin ve başın önünde. Omuz ve üst kol başın altında kalır, dirsek omuzdan yukarı çıkınca onlar da öne geçer.
     Öndeki kol (O) ekranın solundaki omuzdadır, iki elle tutuşta öteki kolun üstünden geçer. */
  const wa = P.wa * D2R, a = A.aimA !== undefined ? A.aimA : wa, w = A.wo || {}, two = A.wpn === 'sword' || A.wpn === 'axe' || A.wpn === 'satir', hN = [sh[0] + (P.hx + 7) * Q0, sh[1] + P.hy * Q0], tw = clamp(P.hx / 40, -1, 1), rn = R2(s.sN[0] * (P.hx < 0 ? 1 + tw * .55 : 1), s.sN[1], le), N0 = [sh[0] + rn[0], sh[1] + rn[1]], N = bendArm(N0, hN, s.arm[0], s.arm[1], A.mem, 'n'), e = N.e;
  const grip = two && !A.freeOff, gd = A.wpn === 'axe' ? 190 : A.wpn === 'satir' ? 170 : 88; let hF = grip ? [e[0] - Math.cos(wa) * gd, e[1] - Math.sin(wa) * gd] : [sh[0] + P.ox * Q0, sh[1] + P.oy * Q0];
  if (w.pull) { const k = Math.min(1, w.pull / 5), q = -66 - w.pull * Q0 * .8; hF = [lerp(hF[0], e[0] + Math.cos(a) * q, k), lerp(hF[1], e[1] + Math.sin(a) * q, k)]; }
  const fw = clamp((hF[0] - sh[0]) / 330, 0, 1), rf = R2(lerp(s.sF[0], -80, fw), s.sF[1], le), F0 = [sh[0] + rf[0], sh[1] + rf[1]], O = bendArm(F0, hF, s.arm[0], s.arm[1], A.mem, 'o'); if (A.mem) A.mem.t = G.t;
  const upper = (q, r0, pau) => { put(p.up, r0[0], r0[1], q.a1, 1, q.k1); if (pau) { let g = q.a1; while (g > PI) g -= 2 * PI; while (g < -PI) g += 2 * PI; put(pau, r0[0], r0[1], clamp(g * .32, -.7, .7) + le * .5); } }, fore = q => put(p.fo, q.j[0], q.j[1], q.a2, 1, q.k2);
  const nUp = N.j[1] < sh[1] - 30, oUp = O.j[1] < sh[1] - 30, off = () => { fore(O); put(p.hand, O.e[0], O.e[1], O.a2 + PI / 2, hand); }, late = !grip && (A.wpn !== 'shield' || A.noShield || P.ox > Math.max(15, P.hx));
  if (!nUp) upper(N, N0, p.pauN); if (!oUp) upper(O, F0, p.pauF);
  // baş
  { const q = R2(s.neck[0], s.neck[1], le), hx = sh[0] + q[0], hy = sh[1] + q[1], hr = le * .4; if (p.plume) { const u = R2(-49, -284, hr); Art.put(c, p.plume, hx + u[0], hy + u[1], hr + Math.sin(t * .09) * .05 - (run ? .16 : 0) - le * .3, F); } put(p[p.head2 && (A.hurt || t % 230 < 7) ? 'head2' : 'head'], hx, hy, hr); if (!F && EYES[K.kind]) for (const [ex, ey, er] of EYES[K.kind]) { const g = R2(ex, ey, hr); gl(c, hx + g[0], hy + g[1], er, '#ff6a2a', .95); } }
  if (nUp) upper(N, N0, p.pauN); if (oUp) upper(O, F0, p.pauF); fore(N); if (grip) fore(O); else if (!late) off();
  // silah ve el
  if (A.wpn && A.wpn !== 'shield') {
    c.save(); c.translate(e[0], e[1]); c.rotate(a);
    if (A.wpn === 'bow') { const q = w.loaded ? 46 : 246; if (w.loaded) put(W.bolt, 0, -24, 0); put(W.bow, 0, 0, 0); c.lineCap = c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = F || INK; c.beginPath(); c.moveTo(252, -182); c.lineTo(q, -22); c.lineTo(252, 182); c.stroke(); }
    else if (A.wpn === 'fbow') { const q = -66 - (w.pull || 0) * Q0 * .8; c.lineWidth = 7; c.strokeStyle = F || INK; c.beginPath(); c.moveTo(-96, -344); c.lineTo(q, 0); c.lineTo(-96, 344); c.stroke(); if (w.pull) put(W.arrow, q + 300, 0, 0); put(W.fbow, 0, 0, 0); }
    else { put(W[A.wpn], 0, 0, 0, A.wpn === 'axe' ? 1.22 : A.wpn === 'falchion' ? 1.12 : 1); if (w.glow && !F) { c.globalAlpha *= .4; c.fillStyle = '#d9b3ff'; c.beginPath(); c.arc(512, 0, 70 + w.glow * 26 + Math.sin(t * .3) * 8, 0, 7); c.fill(); c.globalAlpha /= .4; c.fillStyle = '#fff'; c.beginPath(); c.arc(512, 0, 16 + w.glow * 5, 0, 7); c.fill(); } }
    c.restore();
  }
  if (grip) put(p.hand, O.e[0], O.e[1], a, hand); put(p.hand, e[0], e[1], a, hand);
  if (A.wpn === 'shield' && !A.noShield) { c.save(); c.translate(e[0] + 34, e[1]); c.scale(.86, 1); put(W.shield, 0, 0, A.spin || 0, 1.06); c.restore(); }
  if (late) off();
  c.restore();
}

const col = c => FLAT || c;
function stroke(c, w, f) { if (f === INK) { f = SOFT; w *= .7; } c.lineWidth = w; c.strokeStyle = col(f); c.stroke(); }
function shape(c, pts, f, lw = 2.6) { c.beginPath(); pts.forEach((p, i) => p.length > 2 ? c.quadraticCurveTo(...p) : i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = col(f); c.fill(); if (lw) { c.lineJoin = 'round'; stroke(c, lw, INK); } }
function disc(c, x, y, r, f, lw = 2.6, ry = r) { c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, 7); c.fillStyle = col(f); c.fill(); if (lw) stroke(c, lw, INK); }
function heroPose(p) {
  const fists = p.w === 'shield' && p.noShield, I = { ...B, ...IDLE[fists ? 'fist' : p.w] };
  if (p.s === 'move') { const P = animPose(p.id, ANIM, I, p.f, p.st, p.mv.multi && !p.mv.spin && p.mv.multi); if (p.chg > 0 && p.st <= p.f[0]) P.hx += Math.sin(G.t * 1.7) * Math.min(1.6, p.chg / 12); return P; }
  if (p.s === 'hold') { const j = p.jabT > 4; return { ...I, hx: j ? 34 : 4, hy: j ? -12 : -4, wa: -158, lean: j ? 16 : 5, st: 24, ox: 38, oy: -4, cr: 5 }; }
  const q = eo(Math.min(1, p.st / 6));
  if (p.s === 'charge') return mixP(I, { ...I, ...ANIM.raH[0], lean: -8 }, eo(Math.min(1, p.st / 20)));
  if (p.s === 'aim') return mixP(I, { ...I, ...ANIM.ar1[0], hx: 24, cr: 8, st: 19 }, q);
  if (p.s === 'cast') { const w = Math.sin(p.st * .22) * 3; return mixP(I, { ...I, hx: 14, hy: -30 + w, wa: -90 + w, lean: -4, ox: 24, oy: -16 - w, st: 15 }, q); }
  if (p.s === 'guard') return mixP(I, { ...I, hx: 27, hy: 0, lean: 9, cr: 10, st: 19, ox: 12, oy: 6 }, eo(Math.min(1, p.st / 3)));
  if (p.s === 'hurt') return { ...I, lean: -20, cr: 6, hx: 8, hy: 16, wa: -20, st: 19 };
  return I;
}
function drawHero(c, p, x, y, extra = {}) {
  const dodge = p.s === 'dodge', P = heroPose(p), A = { mem: p.mem || (p.mem = {}), kit: p.kk ? p.kk.hero : KIT.hero, W: p.kk ? p.kk.wpn : null, x, y, z: p.z, face: p.face, size: 1, P, run: p.moving && p.s !== 'dodge', walk: p.s === 'move' && P.run ? p.st * .5 : p.walk, wpn: p.w, noShield: p.noShield, hurt: p.s === 'hurt', wo: { loaded: p.ammo > 0, glow: p.cast ? 1 + p.cast.t / 30 : extra.glow }, freeOff: p.s === 'hold' || (p.s === 'move' && ['lsY', 'lk2', 'lsO', 'lsG'].includes(p.id)) };
  if (dodge) { const q = p.st / RULES.dodge.frames; A.rot = eio(Math.min(1, q * 1.25)) * 2 * PI; A.P = { ...P, cr: 17, st: 6, lean: 24, hx: 8, hy: 14 }; A.z = Math.sin(q * PI) * 8; }
  if (p.s === 'dead') { A.rot = -Math.min(1, p.st / 16) * 1.5; A.z = -18 * Math.min(1, p.st / 16); }
  if ((p.id === 'shS' || p.id === 'raS') && p.s === 'move' && p.z > 0 && p.st > 2) A.rot = p.st / 14 * 2 * PI;
  if (p.s === 'move' && p.mv.spin) { const k = p.st - p.f[0]; if (k > 0 && k <= p.f[1]) A.face = Math.cos(k / (p.mv.multi ? p.mv.multi.every : p.f[1]) * 2 * PI) >= 0 ? p.face : -p.face; }
  if (p.w === 'bow' && (p.s === 'move' && p.mv.am || p.s === 'aim')) { const d = p.sd; if (d && Math.abs(d[1]) > .1) A.aimA = Math.atan2(d[1] * DY, Math.max(.35, d[0] * p.face)); }
  drawActor(c, A);
}

/* Düşman her karede 17 parçadan yeniden kurulmaz: pozlar savaşın girişinde bir kez çizilir, sonra tek resim olarak basılır.
   Sıra: 20 yürüme, 10 durma, 10 sersemleme, Yağmacı'da 42 saldırı karesi. white: darbe anındaki beyaz siluet, yarı çözünürlükte.
   Kutular ayak noktasına göre [sol, üst, sağ, alt]. */
let BK = null, BJ = [], BW = false; const BOX = { raider: [-80, -126, 90, 18], guard: [-66, -172, 114, 54], archer: [-54, -128, 52, 18] }, TAU = 2 * PI, turn1 = a => ((a % TAU) + TAU) % TAU / TAU;
function bakeCell(v, g, kind, i, k, W, H, l, t, white) {
  const D = FOES[kind], a = i >= 40, st = a ? (i - 40) % 21 * 2 + 1 : 0, aid = i < 61 ? 'cut' : 'cut2', t0 = G.t;
  const e = { kind, x: 0, y: 0, z: 0, face: 1, K: D, r: D.r, seed: 0, walk: i / 20 * TAU, moving: i < 20, s: a ? 'atk' : i < 30 ? 'walk' : 'stun', at: a ? D.atk[aid] : null, aid, st: a ? st : i < 30 ? 0 : (i - 29.5) / 10 * TAU / .3, aim: null, flash: white ? 9 : 0, slow: 0, lift: 0, bake: 1 };
  G.t = i < 20 ? 0 : (i % 10 + .5) / 10 * TAU / .07; BW = white; g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.beginPath(); g.rect(i % 10 * W, Math.floor(i / 10) * H, W, H); g.clip(); g.setTransform(k, 0, 0, k, i % 10 * W - l * k, Math.floor(i / 10) * H - t * k); drawFoe(g, e); g.restore(); BW = false; G.t = t0;
}
function bakeStart() {
  if (BK && BK.k === KIT.k && BK.lt === LT || LT === LIGHTS.koy || LT === LIGHTS.yosun) return; const k = clamp(sc / QUAL * 1.1, .6, 1.9), o = BK = { k: KIT.k, lt: LT }; BJ = [];
  for (const kind in BOX) {
    const [l, t, rr, bt] = BOX[kind], N = kind === 'raider' ? 82 : 40, mk = (k, N) => { const W = Math.ceil((rr - l) * k), H = Math.ceil((bt - t) * k), v = oc(W * 10, H * Math.ceil(N / 10)); return { v, g: v.getContext('2d'), k, W, H }; }, m = mk(k, N), w = mk(k / 2, 40);
    for (let i = 0; i < N; i++) BJ.push(() => bakeCell(m.v, m.g, kind, i, k, m.W, m.H, l, t, false)); for (let i = 0; i < 40; i++) BJ.push(() => bakeCell(w.v, w.g, kind, i, k / 2, w.W, w.H, l, t, true));
    BJ.push(() => { m.v = seal(m.v); m.g = null; settle(m.v); }, () => { w.v = seal(w.v); w.g = null; settle(w.v); }, () => { o[kind] = { ...m, white: w, l, t, w: m.W / k, h: m.H / k, ice: null }; settle(iced(o[kind])); });
  }
}
/* tarayıcı tuvale çizileni ilk kullanımda işler; bunu vuruş anına bırakma, şimdi yaptır */
const TINY = document.createElement('canvas'); TINY.width = TINY.height = 4; const tiny = TINY.getContext('2d'), settle = v => { tiny.drawImage(v, 0, 0, 4, 4); };
function bakeTick(ms) { const t = performance.now(); while (BJ.length && performance.now() - t < ms) BJ.shift()(); }
function bakeFoes() { bakeStart(); bakeTick(1e5); }
function iced(b) { if (b.ice) return b.ice; const v = oc(b.v.width, b.v.height), g = v.getContext('2d'); g.drawImage(b.v, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .38; g.fillStyle = '#8fe3ff'; g.fillRect(0, 0, v.width, v.height); return b.ice = seal(v); }
/* sık kullanılan efektleri savaş başlamadan depoya koy: ilk vuruşta takılma olmasın */
function warm() {
  const v = document.createElement('canvas'); v.width = v.height = 1; const c = v.getContext('2d'), z = { x: 0, y: 0, z: 0, t: 1, life: 9, vx: 1, vz: 1, w: 4 };
  shadow(c, 0, 0, 1); shadow(c, 0, 0, .3); star(c, 0, 0, 5, '#ffe58a'); star(c, 0, 0, 20, '#ffe08a'); drawFx(c, { ...z, k: 'dust', r: 9 }, false);
  for (const col of ['#ffd23e', '#ffe9c4', '#e9b56a', '#dff', '#cfe', '#ff6a4d', '#d9b3ff', '#ffb35c', '#fff']) drawFx(c, { ...z, k: 'spark', col }, false); for (const col of ['#ffb35c', '#d9b3ff', '#ff9a4a', '#ffd23e', '#9fe5dc', '#ff7a3c', '#d3453e']) drawFx(c, { ...z, k: 'mote', col }, false); for (const k in LIGHTS) gl(c, 0, 0, 4, LIGHTS[k].sis, 1); for (const k of ['#ff6a2a', '#ffcf4a', '#ff9a4a', '#dff2f8', '#ffd98c']) gl(c, 0, 0, 4, k, 1);
  for (const [r, col] of [[46, '#ffd23e'], [34, '#dfeaf5']]) for (const a of [0, .15, .3]) drawFx(c, { ...z, k: 'pop', r, col, a }, false);
  for (const col of ['#ffe9c4', '#ff8b3d', '#ffd23e']) beamSpr(col);
  for (const e of [{ K: { poise: 1 } }, { K: {} }]) hpSpr(e);
  for (const col of ['#fff', '#ffd23e', '#dfeaf5', '#ff7d5e', '#ff6a5a', '#ff9a4a', '#9be08a']) for (const q of (col === '#ff7d5e' ? '-,' : col === '#9be08a' ? '+' : '') + '0123456789') numSpr({ txt: q, col });
  for (const [txt, col] of [['kesildi', '#ffe9c4'], ['son anda!', '#bff3ff'], ['tam anında!', '#ffd23e'], ['1/3', '#dfe8f2'], ['2/3', '#dfe8f2'], ['fazladan sekme', '#ffd23e'], ['karşıladın!', '#ffd23e'], ['kusursuz', '#ffd23e']]) numSpr({ txt, col });
  SP.close();
}
const beamSpr = col => SP.get('isin' + col, 120, 12, g => { for (const [f, h, l] of [[col, 6, 60], ['#fff', 2.1, 42]]) { const q = g.createLinearGradient(-60, 0, 60, 0); q.addColorStop(0, f); q.addColorStop(1, f === '#fff' ? '#fff' : 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(-60, -h, 60 + l, h * 2); } });
const hpW = e => (e.K.poise ? 66 : 42), hpSpr = e => { const w = hpW(e); return SP.get('can' + w, w + 8, 10, g => { g.fillStyle = 'rgba(6,9,17,.78)'; g.beginPath(); g.roundRect(-w / 2 - 2, -3.6, w + 4, 7.2, 3.6); g.fill(); }); };
function drawFoe(c, e) {
  const x = X(e.x), y = Y(e.y), b = BK && BK[e.kind]; let P, A, alpha = 1;
  if (b && !e.bake && !(e.z > 0)) {
    const at = e.s === 'atk', i = at ? (e.kind === 'raider' ? (e.aid === 'cut' ? 40 : 61) + Math.min(20, Math.floor(Math.max(0, e.st) / 2)) : -1) : e.s === 'stun' && !(e.lift > 0) ? 30 + Math.floor(turn1(e.st * .3) * 10) : e.s !== 'walk' ? -1 : e.moving ? Math.floor(turn1(e.walk) * 20) : 20 + Math.floor(turn1(G.t * .07 + (e.seed || 0)) * 10), hot = e.flash > 4;
    if (i >= 0 && !(hot && i > 39)) {
      const q = hot ? b.white : b; let jx = 0; if (at && e.st <= e.at.f[0]) { const u = e.st / e.at.f[0]; if (u > .5) jx = Math.sin(G.t * 1.9) * (u - .5) * 4; }
      if (hot) shadow(c, x, y, e.r * 1.15); c.translate(x + jx, y); if (e.face < 0) c.scale(-1, 1); if (e.elit) c.scale(1.14, 1.14); c.drawImage(!hot && e.slow > 0 ? iced(b) : q.v, i % 10 * q.W, Math.floor(i / 10) * q.H, q.W, q.H, b.l, b.t, b.w, b.h); return;
    }
  }
  if (e.kind === 'dummy') return drawDummy(c, e, x, y);
  const I = { ...B, ...IDLE[e.kind] };
  A = { mem: e.bake ? null : e.mem || (e.mem = {}), kit: KIT.foe[e.kind], x, y, z: e.z || 0, face: e.face, size: e.K.size, walk: e.walk, run: e.moving, seed: e.seed, wpn: { raider: 'falchion', guard: 'axe', archer: 'fbow', reis: 'satir' }[e.kind], wo: {} };
  P = e.s === 'atk' ? animPose(e.aid, FANIM, I, e.at.f, e.st) : I;
  if (P.run) A.walk = e.st * .55; if (e.elit) A.size *= 1.14;
  if (e.s === 'atk' && e.at.spin && e.st > e.at.f[0] && e.st <= e.at.f[0] + e.at.f[1]) A.face = Math.cos((e.st - e.at.f[0]) / e.at.every * 2 * PI) >= 0 ? e.face : -e.face;
  if (e.s === 'atk' && e.st <= e.at.f[0]) { const q = e.st / e.at.f[0]; if (q > .5) A.x += Math.sin(G.t * 1.9) * (q - .5) * 4; }
  if (e.kind === 'archer') { const drawing = e.s === 'atk' && e.st <= e.at.f[0]; A.wo.pull = drawing ? Math.min(1, e.st / 24) * 26 : 0; if (e.aim !== null && e.s === 'atk') { const g = Math.atan2(Math.sin(e.aim) * DY, Math.cos(e.aim) * e.face); A.aimA = g; P = { ...P, hx: 26 + Math.cos(g) * 10, hy: -9 + Math.sin(g) * 26 }; } }
  if (e.s === 'held') { P = { ...I, lean: -10, hx: 2, hy: 22, wa: 60, cr: -4, ox: 4, oy: -14 }; A.z = 8; A.hurt = 1; }
  if (e.s === 'stun') { P = { ...I, lean: -16 + Math.sin(e.st * .3) * 4, hx: 6, hy: 20, wa: 40, cr: 6, ox: -13, oy: 25 }; A.hurt = 1; }
  if (e.lift > 0 && e.s === 'stun') A.rot = -.5;
  if (e.s === 'thrown') A.rot = -e.st * .5;
  if (e.s === 'spawn') { if (e.st < 0) return; const q = Math.min(1, e.st / 26); A.z = (1 - eo(q)) * 240; alpha = Math.min(1, q * 3); A.sq = e.st > 24 ? (34 - e.st) / 10 * .16 : 0; }
  if (e.s === 'dead') { const q = Math.min(1, e.st / 18); A.rot = -q * 1.5; A.z = -20 * q * e.K.size + Math.sin(q * PI) * 26; alpha = clamp(1 - (e.st - 26) / 24, 0, 1); }
  A.P = P; c.globalAlpha = alpha; if (!BW) shadow(c, x, y, e.r * 1.15, alpha);
  if (e.rage && e.s !== 'dead') { const q = 1 + Math.sin(G.t * .16) * .06; gRing(c, x, y, 74 * q, INK, 10); gRing(c, x, y, 74 * q, '#ff5a2a', 6); if (G.t % 3 === 0) fx({ k: 'mote', x: e.x + rnd(-.8, .8), y: e.y - .02, z: rnd(20, 190) + (e.z || 0), life: 22, col: '#ff7a3c' }); }
  drawActor(c, A); if (e.flash > 4) { FLAT = '#fff'; c.globalAlpha = alpha * .84; drawBody(c, A); FLAT = null; }
  if (e.slow > 0 && e.s !== 'dead') { c.globalAlpha = .38; FLAT = '#8fe3ff'; drawActor(c, A); FLAT = null; }
  c.globalAlpha = 1;
}
function drawDummy(c, e, x, y) {
  const p = KIT.foe.dummy.p, w = e.flash ? Math.sin(e.flash * 1.6) * .1 : 0, atk = e.s === 'atk' && e.st > e.at.f[0] && e.st < e.at.f[0] + 14, F = e.flash > 3 ? '#fff' : null; shadow(c, x, y, .62, 1);
  c.save(); c.translate(x, y); c.scale(S0, S0); Art.put(c, p.d0, 0, 0, w * .3, F); c.save(); c.translate(0, -500); if (atk) c.scale(Math.cos((e.st - e.at.f[0]) * .9), 1); Art.put(c, p.d1, 0, 0, w * .6, F); c.restore(); Art.put(c, p.d2, 0, 0, w, F); c.restore();
}
function shadow(c, x, y, r, a = 1) { const q = SP.get('golge', 170, 52, g => { g.scale(1, .28); const d = g.createRadialGradient(0, 0, 0, 0, 0, 80); d.addColorStop(0, 'rgba(4,7,14,.78)'); d.addColorStop(.55, 'rgba(4,7,14,.5)'); d.addColorStop(1, 'rgba(4,7,14,0)'); g.fillStyle = d; g.fillRect(-85, -90, 170, 180); }), o = c.globalAlpha; c.globalAlpha = a; SP.put(c, q, x, y + 1, r); c.globalAlpha = o; }

/* ---------- yer işaretleri ---------- */
function gRing(c, x, y, r, f, w = 3, a0 = 0, a1 = 2 * PI) { const ink = f === INK; c.save(); c.translate(x, y); c.scale(1, DY); c.beginPath(); c.arc(0, 0, r, a0, a1); c.lineCap = 'round'; if (!ink && w > 2.4 && f[0] === '#') { const o = c.globalAlpha; c.globalAlpha = o * .24; c.strokeStyle = f; c.lineWidth = w * 3.6; c.stroke(); c.globalAlpha = o; } c.strokeStyle = ink ? 'rgba(6,9,17,.34)' : f; c.lineWidth = ink ? w : w * .72; c.stroke(); c.restore(); }
function telegraph(c, e) {
  if (!e.at || e.st > e.at.f[0] + e.at.f[1]) return;
  if (e.at.ozel) { if (!e.at.r) return; const [x, y] = e.tg || [e.x, e.y]; at3(c, x, y, 1); gRing(c, X(x), Y(y), e.at.r * U, '#e23a34', 4); gRing(c, X(x), Y(y), e.at.r * U * clamp(e.st / e.at.f[0], 0, 1), '#fff3dc', 3); return; }
  const A = e.at, w = A.f[0], q = w ? clamp(e.st / w, 0, 1) : 1, hot = e.st > w - 9, x = X(e.x), y = Y(e.y);
  if (A.arrows) base(c); else at3(c, e.x, e.y, 1); c.save(); const f0 = hot ? 'rgba(255,240,220,.42)' : 'rgba(196,20,30,.2)', f1 = hot ? 'rgba(255,90,60,.6)' : 'rgba(210,24,32,.4)', ln = hot ? '#fff3dc' : '#e23a34';
  if (A.arrows) { if (e.aim === null) { c.restore(); return; } const L = 13; for (const g0 of A.arrows) { const g = e.aim + g0, at = r => P3(e.x + Math.cos(g) * r, clamp(e.y + Math.sin(g) * r, -1, AH + 1)), a = at(.6), b = at(L), m = at(.6 + (L - .6) * q); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.strokeStyle = f0; c.lineWidth = 16 * a[2]; c.stroke(); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(m[0], m[1]); c.strokeStyle = f1; c.lineWidth = hot ? 7 : 4; c.stroke(); } c.restore(); return; }
  const x0 = A.box[0] * U, x1 = (A.dash ? A.dash + A.box[1] : A.box[1] + .2) * U, h = A.box[2] * U * DY; c.translate(x, y); c.scale(e.face, 1);
  c.fillStyle = f0; c.beginPath(); c.roundRect(x0, -h, x1 - x0, h * 2, 14); c.fill(); c.strokeStyle = ln; c.lineWidth = hot ? 3.4 : 2.2; c.stroke();
  c.fillStyle = f1; c.beginPath(); c.roundRect(x0, -h, (x1 - x0) * q, h * 2, 14); c.fill(); c.restore();
}
function boxes(c) {
  if (!CFG.boxes) return; const p = G.p; c.lineWidth = 2;
  for (const e of foes()) { at3(c, e.x, e.y, 1); gRing(c, X(e.x), Y(e.y), e.r * U, 'rgba(255,255,255,.9)', 2); } at3(c, p.x, p.y, 1);
  if (p.s === 'move' && p.mv && (p.mv.box || p.mv.r)) { const m = p.mv, on = p.st > p.f[0] && p.st <= p.f[0] + p.f[1]; const f = on ? '#ffd23e' : 'rgba(255,255,255,.55)'; if (m.r) gRing(c, X(p.x), Y(p.y), m.r * U, f, 3); else { c.strokeStyle = f; const a = m.box[0] * U * p.face, b = m.box[1] * U * p.face; c.strokeRect(X(p.x) + Math.min(a, b), Y(p.y - m.box[2]), Math.abs(b - a), Y(m.box[2] * 2)); } }
}
function heroGround(c, p) {
  const x = X(p.x), y = Y(p.y), pwr = p.power > 0 || (p.pw && p.s === 'move'), base = pwr ? '#ffd23e' : '#fff6de'; const pulse = pwr ? 1 + Math.sin(G.t * .35) * .05 : 1;
  if (pwr) { c.save(); c.globalAlpha = .25; c.fillStyle = '#ffd23e'; c.beginPath(); c.ellipse(x, y, 36, 36 * DY, 0, 0, 7); c.fill(); c.restore(); }
  { const o = c.globalAlpha; c.globalAlpha = o * (pwr ? 1 : .5); gRing(c, x, y, 33 * pulse, base, pwr ? 3.4 : 2.2); c.fillStyle = base; c.save(); c.translate(x + p.face * 42, y); c.scale(p.face, 1); c.beginPath(); c.moveTo(7, 0); c.lineTo(-2, -5); c.lineTo(-2, 5); c.closePath(); c.fill(); c.restore(); c.globalAlpha = o; } if (pwr) gl(c, x, y, 70, '#ffcf4a', .55, 44);
  const arc = (q, f, w = 6) => { gRing(c, x, y, 43, 'rgba(43,26,34,.55)', w + 3, -PI / 2, 1.5 * PI); gRing(c, x, y, 43, f, w, -PI / 2, -PI / 2 + 2 * PI * clamp(q, 0, 1)); };
  if (p.s === 'charge') { const ok = p.st >= 30 && p.st <= 38; arc(p.st / 30, ok ? '#ffd23e' : p.st > 38 ? '#c9a7a0' : '#fff6de', ok ? 11 : 6); }
  if (p.s === 'aim') arc(p.st / 22, p.st >= 22 ? '#ffd23e' : '#fff6de', p.st >= 22 ? 9 : 6);
  if (p.s === 'move' && p.chg > 2 && !p.fired) { const hf = holdFull(p), ok = p.chg >= hf; arc(p.chg / hf, ok ? '#ffd23e' : '#fff6de', ok ? 11 : 6); }
  if (p.cast) arc(p.cast.t / p.cast.need, p.cast.broken ? '#c79bff' : p.cast.need >= RULES.longCast ? '#ffd23e' : '#e7cfff', p.s === 'cast' ? 8 : 4);
  if (p.s === 'move' && p.mv.riposte && p.st > p.f[0] && p.st <= p.f[0] + p.f[1]) gRing(c, x, y, 48, '#ffd23e', 5);
  if (G.shield && G.shield.near) { const t = G.shield.near, hot = t <= RULES.catch.win; if (hot) gRing(c, x, y, 34 + t * 3.4, INK, 11); gRing(c, x, y, 34 + t * 3.4, hot ? '#ffd23e' : 'rgba(255,255,255,.8)', hot ? 7 : 4); }
}
/* oyuncunun kendi nişanı: büyünün düşeceği yer ve nişanlı atışın yönü */
function aimMark(c, p) {
  const id = p.cast && p.s === 'cast' ? p.cast.id : p.s === 'move' && p.mv.rain && !p.fired ? 'rain' : '';
  if (RULES.drop[id]) { const [x, y] = spot(p, RULES.drop[id], id === 'rain' ? p.sd : undefined), r = (id === 'rain' ? p.mv.rain.r : MOVES[id].r) * U; at3(c, x, y, 1); c.save(); c.setLineDash([12, 9]); c.lineDashOffset = -G.t * .6; gRing(c, X(x), Y(y), r, INK, 6); gRing(c, X(x), Y(y), r, PAPER, 3); c.restore(); }
  if (p.s === 'aim') { const [dx, dy] = p.sd || dirOf(p), at = r => P3(p.x + dx * r, clamp(p.y + dy * r, -1, AH + 1)), a = at(1.1), b = at(9); base(c); c.save(); c.setLineDash([10, 12]); c.lineCap = 'round'; for (const [w, f] of [[5, SOFT], [2.6, p.st >= 22 ? GOLD : PAPER]]) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } c.restore(); }
}
function foeMarks(c, e) {
  const p = G.p, x = X(e.x), y = Y(e.y), H = KIT.foe[e.kind].sk.h * e.K.size * KIT.foe[e.kind].sk.sc + 6 + (e.z || 0);
  if (e.s === 'dead' || e.s === 'spawn') return; if (e.K.boss) { if (e.s === 'stun') for (let i = 0; i < 4; i++) { const a = G.t * .1 + i * 1.57; star(c, x + Math.cos(a) * 46, y - H + 4 + Math.sin(a) * 12, 9, '#ffe58a'); } if (e.kStun > 0) { gRing(c, x, y, 74, INK, 11); gRing(c, x, y, 74, '#ffd23e', 6, -PI / 2, -PI / 2 + 2 * PI * Math.min(1, e.kStun / 75)); } return; }
  if (e.elit) { gRing(c, x, y, 44 * e.K.size, INK, 8); gRing(c, x, y, 44 * e.K.size, '#c79bff', 4); }
  // can
  const w = hpW(e), q = clamp(e.hp / e.mx, 0, 1); if (e.hp < e.mx) { SP.put(c, hpSpr(e), x, y - H - 3.5); c.fillStyle = e.K.poise ? '#ffd58a' : '#fff1ea'; c.fillRect(x - w / 2, y - H - 5, w * q, 3); }
  if (e.s === 'stun') { for (let i = 0; i < 3; i++) { const a = G.t * .12 + i * 2.09; star(c, x + Math.cos(a) * 21, y - H + 13 + Math.sin(a) * 6, 5.5, '#ffe58a'); } }
  if (e.kStun > 0 && p.w === 'sword') { gRing(c, x, y, 40 * e.K.size, INK, 9); gRing(c, x, y, 40 * e.K.size, '#ffd23e', 5, -PI / 2, -PI / 2 + 2 * PI * Math.min(1, e.kStun / 45)); }
  if (e.kImm > 0 && e.kStun <= 0 && p.w === 'sword') { gRing(c, x, y, 36 * e.K.size, 'rgba(235,240,246,.75)', 3); }
  if (p.w === 'bow' && isFar(p.x, p.y, e)) { const s = 22 * e.K.size, yy = y - 58 * e.K.size; for (const [w, f] of [[6, SOFT], [3, '#ffd23e']]) { c.strokeStyle = f; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(x + a * s, yy + b * (s + 9)); c.lineTo(x + a * s, yy + b * (s + 17)); c.lineTo(x + a * (s - 8), yy + b * (s + 17)); } c.stroke(); } }
  const o = p.open; if (p.w === 'rapier' && o && o.e === e && o.cd <= 0) for (const s of o.s === 2 ? [-1, 1] : [o.s]) {
    const r = e.r * U + 17 + Math.sin(G.t * .16) * 2.5; c.save(); c.translate(x, y); c.scale(s, DY); c.beginPath(); c.arc(0, 0, r, -.95, .95); c.strokeStyle = SOFT; c.lineWidth = 9; c.lineCap = 'round'; c.stroke(); c.strokeStyle = '#ffd97a'; c.lineWidth = 5; c.stroke(); c.restore();
    c.save(); c.translate(x + s * (r + 6), y - 58 * e.K.size); c.rotate(G.t * .02); shape(c, [[0, -15], [5, 0], [0, 15], [-5, 0]], '#fff3c4', 2.4); shape(c, [[-10, 0], [0, -4], [10, 0], [0, 4]], '#ffd23e', 0); c.restore();
  }
}
function star(c, x, y, r, f) { const R = r < 12 ? 6 : 26, q = SP.get('yildiz' + R + f, R * 3.6 + 4, R * 3.6 + 4, g => { const d = g.createRadialGradient(0, 0, 0, 0, 0, R * 1.7); d.addColorStop(0, f); d.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = .55; g.fillStyle = d; g.fillRect(-R * 1.8, -R * 1.8, R * 3.6, R * 3.6); g.globalAlpha = 1; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4 - PI / 2, q = i % 2 ? R * .24 : R; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = '#fffdf4'; g.fill(); }); SP.put(c, q, x, y, r / R); }

/* ---------- vuruş izi ---------- */
function arcBlade(c, R, a0, a1, th, f, al, cy = 1) { // iki ucu sivri hilal: beyaz çekirdek, renkli parıltı
  const n = 22, P = [], fn = t => Math.sin(PI * t ** 1.5) ** .85; th *= .74; for (let i = 0; i <= n; i++) { const g = lerp(a0, a1, i / n); P.push([Math.cos(g) * R, Math.sin(g) * R * cy]); } for (let i = n; i >= 0; i--) { const t = i / n, g = lerp(a0, a1, t), q = R - th * Math.max(0, fn(t) || 0); P.push([Math.cos(g) * q, Math.sin(g) * q * cy]); }
  c.lineJoin = c.lineCap = 'round'; c.beginPath(); P.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.strokeStyle = f; for (const [w, a] of [[26, .12], [14, .2], [6, .42]]) { c.globalAlpha = al * a; c.lineWidth = w; c.stroke(); } c.globalAlpha = al; c.fillStyle = f === PAPER ? '#fff' : f === GOLD ? '#fff3cf' : f; c.fill();
}
function spinSmear(c, p) {
  const m = p.mv, k = p.st - p.f[0], T = m.multi ? m.multi.every : p.f[1]; if (k <= 0 || k > p.f[1] + 4) return;
  const a1 = k / T * 2 * PI * p.face - .4, al = k > p.f[1] ? Math.max(0, 1 - (k - p.f[1]) / 5) : 1; c.save(); c.translate(X(p.x), Y(p.y) - 42); arcBlade(c, m.r * U, a1 - 3.6 * p.face, a1, 34, p.pw || p.gold === p.id ? GOLD : PAPER, al, .5); c.restore();
}
function smear(c, x, y, face, size, a, f, st, gold, multi, foe) {
  if (multi && st > f[0] && st <= f[0] + f[1]) st = f[0] + 1 + (st - f[0] - 1) % multi.every;
  if (!a) return; const s = f[0], q = (st - s) / Math.min(f[1], 1.7), over = (st - s - 2.5) / 8; if (q <= 0 || over >= 1) return;
  const al = over > 0 ? 1 - over : 1, k = eo(Math.min(1, q)), C = foe ? '#ffb898' : gold ? GOLD : PAPER; c.save(); c.translate(x, y - 62 * size); c.scale(face * size, size);
  if (a[0] === 'v' || a[0] === 'h') { const flat = a[0] === 'h' ? .42 : 1, a0 = a[1] * D2R, a1 = lerp(a0, a[2] * D2R, k); if (flat < 1) c.translate(0, 12); arcBlade(c, a[3], lerp(a0, a1, Math.max(0, over) * .8), a1, a[3] * .27, C, al, flat); }
  else if (a[0] === 't') { const L = a[1] * k; c.globalAlpha = al; gl(c, L * .62, a[2], L * .62, C === PAPER ? '#dff2f8' : C, .8, 26); shape(c, [[20, a[2] - 1], [L - 22, a[2] - 7 * al], [L + 18, a[2]], [L - 22, a[2] + 7 * al], [20, a[2] + 1]], C === PAPER ? '#fff' : C === GOLD ? '#fff3cf' : C, 0); }
  else { c.globalAlpha = al; const d = a[1] < 0 ? -1 : 1, X0 = a[1] * .62; c.lineCap = 'round'; gl(c, X0 + 14 * d, a[2], 46, C === PAPER ? '#dff2f8' : C, .8); for (const [w, f, o] of [[13, C, .3], [4.6, C === PAPER ? '#fff' : C, 1]]) { c.globalAlpha = al * o; c.strokeStyle = f; c.lineWidth = w * al; c.beginPath(); c.arc(X0, a[2], 24 + 10 * k, d < 0 ? 2.2 : -.95, d < 0 ? 4.1 : .95); c.stroke(); } }
  c.restore();
}

/* ---------- efekt katmanı ---------- */
const GH = { list: [], i: 0 };
function ghostImg(f) {
  if (f.img) return f.img.own === f ? f.img : null; const k = Math.min(1, sc * .55), g = GH.list[GH.i] ||= document.createElement('canvas'); GH.i = (GH.i + 1) % 20; const W = Math.ceil(260 * k), H = Math.ceil(210 * k), c = g.getContext('2d'); if (g.width !== W || g.height !== H) { g.width = W; g.height = H; } else { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); }
  c.setTransform(k, 0, 0, k, 130 * k, 170 * k); drawHero(c, f.snap, 0, 0); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = f.col; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; g.own = f; return f.img = g;
}
function drawFx(c, f, ground) {
  const q = f.t / f.life, x = X(f.x), y = Y(f.y);
  if (ground) {
    if (f.k === 'ring') { c.globalAlpha = 1 - q; gRing(c, x, y, f.r * U * (.45 + .55 * eo(q)), f.col, f.w * (1 - q * .6)); }
    if (f.k === 'ghost') { const g = ghostImg(f); if (g) c.globalAlpha = .46 * (1 - q), c.drawImage(g, x - 130, y - 170, 260, 210); }
    c.globalAlpha = 1; return;
  }
  c.globalAlpha = 1 - q;
  if (f.k === 'spark') { const dx = f.vx * 3, dy = f.vz * 3.6, L = hyp(dx, dy), q0 = SP.get('kiv' + f.col, 46, 14, g => { g.lineCap = 'round'; for (const [w, a, k] of [[9, .22, f.col], [4.4, .7, f.col], [2, 1, '#fffdf6']]) { g.globalAlpha = a; g.beginPath(); g.moveTo(-16, 0); g.lineTo(16, 0); g.strokeStyle = k; g.lineWidth = w; g.stroke(); } }); c.globalAlpha = 1; c.save(); c.translate(x - dx / 2, y - f.z - dy / 2); c.rotate(Math.atan2(dy, dx)); SP.put(c, q0, 0, 0, (L + 4) / 36, (f.w + 3) / 7 * (1 - q)); c.restore(); }
  if (f.k === 'dust') { const s = f.r * (.8 + q * 1.1); c.globalAlpha = .42 * (1 - q); SP.put(c, SP.get('toz' + LT.sis, 30, 30, g => { const d = g.createRadialGradient(0, 0, 0, 0, 0, 14); d.addColorStop(0, LT.sis); d.addColorStop(.5, LT.sis + 'aa'); d.addColorStop(1, LT.sis + '00'); g.fillStyle = d; g.fillRect(-15, -15, 30, 30); }), x, y - f.z, Math.max(.02, s / 9)); }
  if (f.k === 'mote') { c.globalAlpha = 1; SP.put(c, SP.get('zerre' + f.col, 26, 26, g => { const d = g.createRadialGradient(0, 0, 0, 0, 0, 12); d.addColorStop(0, '#fffdf4'); d.addColorStop(.22, f.col); d.addColorStop(1, f.col + '00'); g.fillStyle = d; g.fillRect(-13, -13, 26, 26); }), x, y - f.z, Math.max(.02, 1 - q)); }
  if (f.k === 'pop') { const R = 24, v = Math.floor(f.a * 7) % 3, q0 = SP.get('pat' + v, R * 4.3, R * 4.3, g => { g.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + Math.sin(i * 5.3 + v * 9) * .16, l = R * (1.2 + .8 * Math.abs(Math.sin(i * 3.1 + v * 4))); g.beginPath(); g.moveTo(Math.cos(a - .13) * R * .3, Math.sin(a - .13) * R * .3); g.lineTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + .13) * R * .3, Math.sin(a + .13) * R * .3); g.fill(); } g.beginPath(); g.arc(0, 0, R * .42, 0, 7); g.fill(); }); c.save(); c.globalAlpha = q > .5 ? (1 - q) / .5 : 1; gl(c, x, y - f.z, f.r * (1.7 + q * .6), f.col.length > 5 ? f.col : '#dff2f8', .9); c.translate(x, y - f.z); c.rotate(f.a); SP.put(c, q0, 0, 0, f.r / R * (.7 + q * .5)); c.restore(); }
  if (f.k === 'flash') { c.globalAlpha = 1; star(c, x, y - f.z, f.r * (1.35 - q * .6), '#ffe08a'); }
  if (f.k === 'beam') { const [ax, ay, as] = P3(f.x, f.y, 56), [bx, by, bs] = P3(f.x + f.dx * f.len, clamp(f.y + f.dy * f.len, -2, AH + 2), 56), L = hyp(bx - ax, by - ay) || 1, w = f.w * (1 - q) * (as + bs); c.save(); c.translate(ax, ay); c.rotate(Math.atan2(by - ay, bx - ax)); c.globalAlpha = 1 - q; SP.put(c, beamSpr(f.col), L / 2, 0, L / 120, w / 12); c.restore(); }
  if (f.k === 'blast') { c.save(); c.translate(x, y - 50); c.scale(f.dir, .72); const R = 40 + 115 * eo(q); for (const [k, a] of [[1, .35], [.8, .5], [.55, .7]]) { c.globalAlpha = (1 - q) * a; c.fillStyle = k < .6 ? '#fff6e4' : f.col; c.beginPath(); c.arc(-24, 0, R * (.6 + .4 * k), -.7 * k, .7 * k); c.arc(-24, 0, R * (.1 + q * .8), .7 * k, -.7 * k, true); c.fill(); } c.restore(); }
  if (f.k === 'bolt') { const [x1, y1, s1] = P3(f.x, f.y, 56), [x2, y2, s2] = P3(f.x2, f.y2, 56), n = 8; for (const [w, l, o] of [[22, f.col, .25], [9, f.col, .8], [3.6, '#fff', 1]]) { c.globalAlpha = (1 - q) * o; c.strokeStyle = l; c.lineWidth = w * (1 - q) * (s1 + s2) / 2; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? Math.sin(f.seed + i * 7.3 + Math.floor(f.t / 3)) * 17 * lerp(s1, s2, t) : 0; c.lineTo(lerp(x1, x2, t) + j * .4, lerp(y1, y2, t) + j); } c.stroke(); } }
  if (f.k === 'ice') { const h = f.h * eo(Math.min(1, q * 4)); c.save(); c.translate(x, y); gl(c, 0, -h * .4, h * .7, '#8fe3ff', .5); shape(c, [[-8, 0], [-3, -h], [3, -h * .8], [8, 0]], '#d6f6ff', 0); c.restore(); }
  if (f.k === 'damla') { const s = f.r * (1 - q * .6); c.globalAlpha = 1; c.fillStyle = '#070b13'; c.beginPath(); c.ellipse(x, y - f.z, s * 1.3, s * .8, f.a, 0, 7); c.fill(); }
  c.globalAlpha = 1;
}
function zoneGround(c, z, x, y) {
  const R = z.r * U;
  if (z.k === 'golge') { const q = z.t / z.dur; c.globalAlpha = .18 + .3 * q; c.fillStyle = '#2b0f1c'; c.beginPath(); c.ellipse(x, y, R * (.4 + .6 * q), R * (.4 + .6 * q) * DY, 0, 0, 7); c.fill(); c.globalAlpha = 1; return; }
  if (z.k === 'sok') { const q = z.t / z.dur; c.globalAlpha = 1 - q * .6; gRing(c, x, y, R, INK, 17); gRing(c, x, y, R, '#ffb08a', 11); gRing(c, x, y, R - 9, '#ffe9c4', 4); c.globalAlpha = 1; return; }
  if (z.k === 'fitil') { gRing(c, x, y, 16, INK, 6); gRing(c, x, y, 16, '#ff9a3c', 3, 0, 2 * PI * (1 - z.t / z.dur)); if (z.t % 4 === 0) fx({ k: 'mote', x: z.x, y: z.y, z: 8, life: 10, col: '#ffb35c' }); return; }
  if (z.k === 'ates') { if (z.t < 0) return; c.globalAlpha = Math.min(1, (z.dur - z.t) / 30) * .5; c.fillStyle = '#5a2a1c'; c.beginPath(); c.ellipse(x, y, R, R * DY * .8, 0, 0, 7); c.fill(); c.globalAlpha = 1; return; }
  if (z.k === 'rain') { c.save(); c.globalAlpha = .22; c.fillStyle = '#ffd98a'; c.beginPath(); c.ellipse(x, y, R, R * DY, 0, 0, 7); c.fill(); c.restore(); gRing(c, x, y, R, '#ffe9c4', 4); }
  if (z.k === 'hole') { const q = z.t / z.dur, r = 20 + 30 * Math.min(1, q * 3); gRing(c, x, y, R * (1.25 - q * .5), 'rgba(199,155,255,.7)', 4); c.save(); c.translate(x, y - 6); c.scale(1, DY); for (let i = 0; i < 4; i++) { c.rotate(z.t * .12 + i); c.strokeStyle = ['#efdcff', '#c79bff', '#8a55cf', '#4b2a7a'][i]; c.lineWidth = 9; c.beginPath(); c.arc(0, 0, r + (3 - i) * 13, 0, 3.6); c.stroke(); } c.fillStyle = '#24103a'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.restore(); }
  if (z.k === 'trap') { const on = z.t > 14, g = z.dur - z.t < 60 ? .4 : 1; c.globalAlpha = g; gRing(c, x, y, 25, INK, 8); gRing(c, x, y, 25, on ? '#c79bff' : '#8a7a96', 4); c.save(); c.translate(x, y); c.scale(1, DY); c.rotate(G.t * .03); shape(c, [[0, -17], [15, 9], [-15, 9]], on ? '#efdcff' : '#a99bb5', 2.4); c.restore(); c.globalAlpha = 1; }
}
function rainFall(c, z) {
  for (let i = 0; i < 9; i++) { const ph = ((z.t * .09 + i * .37) % 1), a = i * 2.4, rr = (.25 + (i * .29) % .75) * z.r * U, x = X(z.x) + Math.cos(a) * rr, y = Y(z.y) + Math.sin(a) * rr * DY, h = (1 - ph) * 330; if (z.t < 14 && ph < .6) continue; c.globalAlpha = Math.min(1, ph * 3); c.save(); c.translate(x - h * .2, y - h); c.rotate(1.36); shape(c, [[-20, -1.8], [12, -1.8], [12, -5], [22, 0], [12, 5], [12, 1.8], [-20, 1.8]], '#f3e6c8', 2); c.restore(); } c.globalAlpha = 1;
}
function drawShot(c, s) {
  const x = X(s.x), y = Y(s.y), p = G.p, l = .2 / (hyp(s.vx, s.vy) || 1), [x0, y0] = P3(s.x, s.y, 56), [x1, y1] = P3(s.x + s.vx * l, s.y + s.vy * l, 56), a = Math.atan2(y1 - y0, x1 - x0);
  if (s.k === 'rope') { const [hx, hy, d] = P3(p.x, p.y, 56); base(c); for (const [w, f] of [[5, SOFT], [2.4, '#e2bd74']]) { c.strokeStyle = f; c.lineWidth = w * d; c.beginPath(); c.moveTo(hx + p.face * 34 * d, hy); c.lineTo(x0, y0); c.stroke(); } }
  at3(c, s.x, s.y); c.save(); c.globalAlpha = .28; c.fillStyle = '#2b0f1c'; c.beginPath(); c.ellipse(x, y, 11, 4, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  c.translate(x, y - 56); c.rotate(a);
  if (s.k === 'dalga') { c.rotate(-a); c.translate(0, 34); c.scale(sgn(s.vx), 1); const q = Math.min(1, s.t / 5) * Math.min(1, s.left / 1.2 + .3), h = 46 * q; gl(c, 0, -10, 76, s.col, .7, 60); for (const [dx, f, w] of [[0, s.col, .9], [5, '#fffdf4', .5]]) { c.beginPath(); c.moveTo(-20 + dx, 22 * w); c.quadraticCurveTo(34 * w + dx, 10 * w, 16 * w + dx, -h * w - 8 * w); c.quadraticCurveTo(-8 + dx, -6, -44 * w + dx, 22 * w); c.closePath(); c.globalAlpha = f === s.col ? .55 : 1; c.fillStyle = f; c.fill(); } c.restore(); if (s.t % 2 === 0) dust(s.x, s.y, 1); return; }
  if (s.k === 'spark') { gl(c, 0, 0, 34, '#b27cf0', 1); shape(c, [[-15, 0], [0, -5], [11, 0], [0, 5]], '#fbf4ff', 0); }
  else { const gold = s.back || (s.ox !== undefined && isFar(s.ox, s.oy, s)); if (gold || s.k === 'arrow') { c.lineCap = 'round'; for (const [w, f, x0, o] of [[9, gold ? GOLD : '#ff6a4a', -70, .28], [2.6, gold ? '#fff3cf' : '#ffc0ac', -72, 1]]) { c.globalAlpha = o; c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.moveTo(x0, 0); c.lineTo(-24, 0); c.stroke(); } c.globalAlpha = 1; } c.scale(S0, S0); if (s.k === 'arrow') Art.put(c, KIT.wpn.arrow, 60, 0, 0, null, 1.15); else Art.put(c, KIT.wpn.bolt, -150, 0, 0, null, 1.1); }
  c.restore();
}

const runes = p => p.w !== 'wand' ? 0 : p.cast ? (p.cast.need >= 60 ? 3 : p.cast.need > 30 ? 2 : 1) : p.path.replace(/[^L]/g, '').length;

/* ---------- 2.5D: dünya -> ekran ----------
   Çizimler hep dik durur, uzaktakiler küçülür. PJ.f arka kenarın, PJ.n ön kenarın boyu; CFG.deep 0 ise düz görünüm. */
const PJ = { f: 1, n: 1, a: 1, b: 0, g: 1 }, WX0 = -1770 * .452, LW = 8000 * .452; let OX = 0, OY = 0;
function setP() { const p = Math.max(.015, CFG.deep); PJ.f = 1 - .34 * p; PJ.n = 1 + .14 * p; PJ.a = 1 / PJ.f; PJ.b = PJ.a - 1 / PJ.n; PJ.g = 1 / PJ.f / PJ.n; }
const depth = y => 1 / Math.max(.2, PJ.a - PJ.b * y / AH), gy = y => FH * (depth(y) - PJ.f) / (PJ.n - PJ.f);
/* yerden h kadar yüksekteki bir noktanın ekrandaki yeri ve boyu */
const P3 = (x, y, h = 0) => { const s = depth(y); return [camX + (X(x) - camX) * s, gy(y) - h * s, s]; };
const base = c => c.setTransform(sc, 0, 0, sc, OX, OY);
/* bir varlığın kendi yerine ve boyuna geç; flat: yere yatık şekiller, zeminin eğimiyle aynı basıklıkta */
function at3(c, x, y, flat) { const s = depth(y), v = flat ? s * s * PJ.g : s; c.setTransform(sc * s, 0, 0, sc * v, OX + sc * (camX - camX * s), OY + sc * (gy(y) - Y(y) * v)); }
/* kenar taşları, sütun, fıçı: dik duran resimler, tek atlasta. Otlar ve çakıllar zemin resminin içinde */
const BB = [], BA = {}, bbImg = [], bbLit = []; let props;
/* eşyaların rengi ve üst kenar ışığı bölgeye göre bir kez sürülür */
function litProps() { bbImg.forEach((im, i) => { if (!im || i > 1 || bbLit[i] && bbLit[i].lt === LT) return; const w = im.width, h = im.height, v = oc(w, h), g = v.getContext('2d'), t = oc(w, h), q = t.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'multiply'; q.globalAlpha = .82; q.fillStyle = LT.top; q.fillRect(0, 0, w, h); q.globalAlpha = .55; q.fillStyle = LT.bot; q.fillRect(0, 0, w, h); q.globalAlpha = 1; q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = LT.rim; g.globalAlpha = .8; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(t, 0, 0, w, h - 0, 0, 1.8, w, h); const b = seal(v); b.lt = LT; bbLit[i] = b; }); }
{ let s = 9; const R = (a, b) => { s = s * 16807 % 2147483647; return a + s / 2147483647 * (b - a); }, add = (n, x, y, k = 1) => BB.push({ n, x, y, k });
  props = n => { BB.length = 0; s = 9; let v = 0; if (n === 'koy') { for (const [q, x, y, k] of [['ors', 11.35, 1.5, 1], ['kutuk', 15.7, 6.6, 1], ['kutuk', 20.5, 7.4, 1.05], ['ates', 18.1, 6.5, 1], ['kuyu', 5.2, 4.6, 1.1], ['pano', 30, 1.2, 1], ['fener', 24.2, 1.6, 1], ['fener', 7, 2, 1], ['fici', 32.8, 3.4, 1.1], ['kasa', 33.7, 4.2, 1.15], ['kasa', 2.4, 7.8, 1.1], ['fici', 3.4, 8.3, 1.05], ['fener', 22.9, 9.6, 1.1], ['kutuk', 9.4, 9.3, 1]]) add(q, x, y, k); BB.sort((a, b) => a.y - b.y); return; }
  for (let y = .35; y < AH + 1.4; y += 1.25) for (const d of [-1, 1]) { const q = (v + (v++ >> 2) * 3) % 4; BB.push({ n: n + '-yan' + q, x: (d < 0 ? RM.x0 - 1.75 : RM.x1 + 1.75) + d * R(-.1, .5), y: y + R(-.15, .15), k: R(.86, 1.2), d }); }
  for (const [q, x, y, k] of [['sutun', -3.6, 2.6, 1.2], ['kasa', -4.4, 6.2, 1.2], ['fici', -3.7, 9.4, 1.2], ['sutun', -4.2, 13, 1.3], ['fici', AW + 3.6, 3, 1.1], ['fici', AW + 4.4, 3.5, 1.1], ['sutun', AW + 3.7, 8, 1.3], ['kasa', AW + 4, 12.4, 1.3]]) if (x < RM.x0 - 2 || x > RM.x1 + 2) add(q, x, y, k);
  if (n === 'koz') for (const [x, y] of [[RM.x0 + 2, 1], [RM.x1 - 2, 1], [AW / 2 - 6.5, .5], [AW / 2 + 6.5, .5]]) add('mangal', x, y, 1.05);
  BB.sort((a, b) => a.y - b.y); }; props('sis'); const N = ['sis-yan', 'koz-yan', 'yosun-yan', 'sutun', 'fici', 'kasa', 'ors', 'ates', 'kuyu', 'kutuk', 'pano', 'fener', 'kemer', 'parmak', 'sandik', 'sandik2', 'cesme', 'mangal'];
  Promise.all(N.map(n => new Promise(ok => { const i = new Image(); i.onload = () => ok([n, i]); i.onerror = () => ok(null); i.src = 'img/' + n + '.webp'; }))).then(L => { L = L.filter(Boolean); const T = Object.fromEntries(L), SET = [['sutun', 'fici', 'kasa', 'kemer', 'parmak', 'sandik', 'sandik2', 'cesme', 'mangal'], ['ors', 'ates', 'kuyu', 'kutuk', 'pano', 'fener']];
    SET.forEach((K, si) => { // önce yerleri, sonra çizim: kale ve köy ayrı resimlerde
      const a = oc(1100, 8), jobs = []; let x = 0, y = 0, h = 0; 
      for (const n of K.filter(n => T[n]).sort((p, q) => T[q].naturalHeight - T[p].naturalHeight)) { const i = T[n], w = i.naturalWidth; if (x + w > a.width) { x = 0; y += h + 2; h = 0; } const X0 = x, Y0 = y; BA[n] = [X0, Y0, w, i.naturalHeight, si]; jobs.push(g => g.drawImage(i, X0, Y0)); x += w + 2; h = Math.max(h, i.naturalHeight); }
      a.height = y + h + 2; const g = a.getContext('2d'); for (const f of jobs) f(g); bbImg[si] = seal(a); }); ['sis', 'koz', 'yosun'].forEach((n, i) => { const h = T[n + '-yan']; if (h) { const m = { naturalWidth: h.naturalWidth, naturalHeight: h.naturalHeight }, v = oc(h.naturalWidth, h.naturalHeight); v.getContext('2d').drawImage(h, 0, 0); bbImg[2 + i] = seal(v); for (let v = 0; v < 4; v++) BA[n + '-yan' + v] = [v * m.naturalWidth / 4, 0, m.naturalWidth / 4, m.naturalHeight, 2 + i]; } }); litProps(); });
}
function drawBB(c, b, p) {
  const q = BA[b.n]; if (!q) return; const s = depth(b.y); if (Math.abs(X(b.x) - camX) * s > vw / 2 + 170) return;
  if (b.d) { const k = b.k / 1.25, w = q[2] * k, h = q[3] * k; at3(c, b.x, b.y); c.save(); c.translate(X(b.x), Y(b.y)); c.scale(-b.d, 1); c.drawImage(bbImg[q[4]], q[0], q[1], q[2], q[3], -w / 2 - 8 * b.k, 20 * b.k - h, w, h); c.restore(); return; }
  const k = b.k / 1.6, w = q[2] * k, h = q[3] * k; at3(c, b.x, b.y); c.drawImage(bbLit[q[4]] || bbImg[q[4]], q[0], q[1], q[2], q[3], X(b.x) - w / 2, Y(b.y) - h + 10.85 * b.k, w, h);
  if (b.n === 'ates') flame(c, X(b.x), Y(b.y) - 14, 1.5, G.t); if (b.n === 'mangal') flame(c, X(b.x), Y(b.y) - 60 * b.k, 1.7 * b.k, G.t + b.x * 30); if (b.n === 'fener') { gl(c, X(b.x) + 26 * b.k, Y(b.y) - 77 * b.k, 96, '#ffb566', .85); gl(c, X(b.x) + 26 * b.k, Y(b.y) - 77 * b.k, 26, '#ffe9b8', .9); } if (b.n === 'ors') gl(c, X(b.x) + 15, Y(b.y) - 61, 40, '#ff9a3c', .8);
}
/* zemin gerçek perspektifle, surlar ve gökyüzü dik düzlemler olarak ayrı katmanlarda durur: her karede boyanmaz, yalnızca kaydırılır */
const EL = {};
function layers(ox, oy) {
  const S = sc / DP, K = PJ.n - PJ.f, K1 = oy - FH * PJ.f / K, q = -PJ.b / FH, plane = (el, s, yb, h0) => { el.style.transform = `translate(${S * (ox + (WX0 - camX) * s)}px,${S * (oy + yb - h0 * s)}px) scale(${S * s})`; };
  EL.zemin.style.transform = `matrix3d(${[S, 0, 0, 0, S * ox * q, S * K1 * q, 0, q, 0, 0, 1, 0, S * (ox * PJ.a + WX0 - camX), S * (K1 * PJ.a + FH / K), 0, PJ.a].join(',')})`;
  plane(EL.sur, PJ.f, 0, 890 * .452); plane(EL.on, depth(AH * 1.05), gy(AH * 1.035), 80 * .452); const g = .8 - .12 * CFG.deep; EL.gok.style.transform = `translate(${S * (ox - (camX - FW / 2) * .35 - LW * g / 2)}px,${S * (oy - 560 * g + 8)}px) scale(${S * g})`;
  const h = !!(menuCam && menuCam.solo); if (EL.h !== h) { EL.h = h; EL.on.style.visibility = h ? 'hidden' : ''; }
}

const NF = '800 38px "Alegreya Sans",system-ui,sans-serif', AF = '800 38px Alegreya,Georgia,serif', numSpr = n => { const F = n.ad ? AF : NF, key = (n.ad ? 'a' : 'n') + n.txt + n.col; if (SP.m.has(key)) return SP.m.get(key); SP.g.font = F; return SP.get(key, SP.g.measureText(n.txt).width + 18, 56, g => { g.font = F; g.textAlign = 'center'; g.lineWidth = 6; g.strokeStyle = 'rgba(6,9,17,.8)'; g.strokeText(n.txt, 0, 12); g.fillStyle = n.col; g.fillText(n.txt, 0, 12); }); };

const ADV0 = {}; function putNum(c, n, x, y, s) { // rakamlar yan yana
  if (!/^[-+]?[\d,.]+$/.test(n.txt)) return SP.put(c, numSpr(n), x, y, s); const T = n.txt.replace('.', ','); let w = 0;
  for (const q of T) { if (ADV0[q] === undefined) { SP.g.font = NF; ADV0[q] = SP.g.measureText(q).width; } w += ADV0[q]; } let a = x - w * s / 2; for (const q of T) { SP.put(c, numSpr({ txt: q, col: n.col }), a + ADV0[q] * s / 2, y, s); a += ADV0[q] * s; }
}

/* ---------- sahneler ---------- */
const SCN = { n: '', isik: '', ok: false, fr: {} }, SCIMG = {}; let SWAPS = 0;
const NPC = {
  demirci: { look: { race: 'human', skin: 2, hair: 'kel', hairc: 2, beard: 1, helm: 0, cape: 0, cloth: 1, fit: 'demirci' }, wpn: 'cekic' },
  usta: { look: { race: 'elf', skin: 0, hair: 'uzun', hairc: 5, beard: 1, helm: 0, cape: 1, cloth: 3, fit: 'zirh' }, wpn: 'mizrak' },
  gozcu: { look: { race: 'tiefling', skin: 1, hair: 'orgu', hairc: 1, horn: 'geri', beard: 0, helm: 1, cape: 0, cloth: 7, fit: 'siper' }, wpn: '' }
};
const LAYS = ['gok', 'zemin', 'sur', 'on'];
function sceneImg(n) { return SCIMG[n] ||= Promise.all([...LAYS, 'k1', 'k2'].map(k => new Promise(ok => { const i = new Image(), u = `img/${n}-${k}.webp`; i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => ok([k, u, i]), () => ok([k, u, i])); i.onerror = () => ok(null); i.src = u; }))).then(L => L.filter(Boolean)); }
/* sahneyi değiştir: arka plan, ışık, kenar taşları ve eşyalar. n: sis, koz, yosun, koy */
function setScene(n, isik = '') {
  SCN.isik = isik; props(n); LT = LIGHTS[n]; relight(); litProps(); if (KIT.k && G.mode === 'oda') bakeStart(); const V = document.getElementById('vin'); if (V) V.style.background = `radial-gradient(ellipse 74% 78% at 50% 55%, rgba(${LT.vin},0) 36%, rgba(${LT.vin},${(LT.va * .34).toFixed(2)}) 66%, rgba(${LT.vin},${(LT.va * .74).toFixed(2)}) 88%, rgba(${LT.vin},${LT.va}) 100%)`; document.documentElement.style.setProperty('--hz', LT.hz);
  if (SCN.n === n && SCN.ok) return Promise.resolve(); SCN.n = n; SCN.ok = false; const id = ++SWAPS; if (n === 'koy' && KIT.k) extraKits(); document.getElementById('game').style.background = LT.zem;
  return sceneImg(n).then(L => { if (id !== SWAPS) return; SCN.ok = true; SCN.fr = {}; for (const [k, u, i] of L) if (k[0] === 'k') { if (!i.bm) { const v = oc(i.naturalWidth, i.naturalHeight); v.getContext('2d').drawImage(i, 0, 0); i.bm = seal(v); } SCN.fr[k] = i.bm; } else EL[k].src = u; setTimeout(() => (n === 'sis' ? ['koy', 'yosun', 'koz'] : ['sis']).forEach(sceneImg), 1500); });
}
/* demirci, usta ve gözcünün duruşu */
const NPCP = {
  demirci: t => { const u = t % 74, q = u < 26 ? eo(u / 26) : u < 32 ? 1 - (u - 26) / 6 : 0; return { ...B, hx: 18 + q * -6, hy: 12 - q * 38, wa: 20 - q * 120, lean: 9 - q * 9, cr: 4, st: 15, ox: 26, oy: 18 }; },
  usta: t => ({ ...B, hx: 16, hy: 4 + Math.sin(t * .05), wa: -90, lean: 1, cr: 1, st: 10, ox: 4, oy: 18 }),
  gozcu: t => ({ ...B, hx: 24 + Math.sin(t * .04) * 2, hy: -6 + Math.sin(t * .04) * 2, wa: 0, lean: 2, cr: 2, st: 12, ox: 2, oy: 17 })
};
function drawNpc(c, s) { const N = NPC[s.id], K = KIT.npc && KIT.npc[s.id]; if (!K) return; const x = X(s.nx), y = Y(s.ny); shadow(c, x, y, .5); drawActor(c, { kit: K, x, y, z: 0, face: s.face, size: 1, P: NPCP[s.id](G.t + (s.nx | 0) * 7), run: false, walk: 0, wpn: N.wpn || null, wo: {}, seed: s.nx }); }
/* simgeler: kapı, ganimet, ödül */
const IC = {}; const ic = n => IC[n] ||= (() => { const p = Art.icon(n, .62); p.v = seal(p.A.img); return p; })();
function putIc(c, n, x, y, s, a = 1) { const p = ic(n), k = s / 200 / p.k; if (a !== 1) c.globalAlpha *= a; c.drawImage(p.v, x - p.ox * k, y - p.oy * k, p.sw * k, p.sh * k); if (a !== 1) c.globalAlpha /= a; }
const word = (c, txt, x, y, s, col = '#fff') => SP.put(c, numSpr({ txt, col, ad: 1 }), x, y, s);
function putBA(c, n, x, y, k, crop = 1) { const q = BA[n]; if (!q) return; const w = q[2] / 1.6 * k, h = q[3] / 1.6 * k; c.drawImage(bbLit[q[4]] || bbImg[q[4]], q[0], q[1] + q[3] * (1 - crop), q[2], q[3] * crop, x - w / 2, y - h * crop + 10.85 * k, w, h * crop); }
function drawDoor(c, d) {
  const x = X(d.x), k = 1, o = eio(d.o), col = { kart: '#ffcf4a', ganimet: '#ffb45c', can: '#8ff0b4', elit: '#c08cff', reis: '#ff6a3a' }[d.type] || '#ffcf4a';
  if (o > 0) { at3(c, d.x, .9, 1); gl(c, x, Y(.9), 150, col, o * .5, 74); } at3(c, d.x, 0); putBA(c, 'kemer', x, 0, k);
  c.save(); c.beginPath(); c.moveTo(x - 57, 4); c.lineTo(x - 57, -93); c.bezierCurveTo(x - 55, -135, x - 28, -156, x, -156); c.bezierCurveTo(x + 28, -156, x + 55, -135, x + 57, -93); c.lineTo(x + 57, 4); c.closePath(); c.clip();
  if (o > 0) { const g = c.createLinearGradient(0, -156, 0, 4); g.addColorStop(0, col + '22'); g.addColorStop(.55, col + 'bb'); g.addColorStop(1, '#fff4d8'); c.globalAlpha = o; c.fillStyle = g; c.fillRect(x - 60, -160, 120, 168); c.globalAlpha = 1; }
  if (o < 1) putBA(c, 'parmak', x, -o * 150, k); c.restore(); if (o > 0) gl(c, x, -56, 150, col, o * (.55 + Math.sin(G.t * .05 + d.x) * .06));
  if (o > .02) { const y = -196 - Math.sin(G.t * .05 + d.x) * 4, R = ROOMS[d.type]; c.globalAlpha = o; gl(c, x, y, 74, col, d.near ? 1 : .7); putIc(c, R.ic, x, y, d.near ? 70 : 60); word(c, R.n + (d.who ? ` ${d.who}/${mates.length + 1}` : ''), x, y + 52, .62, d.near ? '#fff' : '#f3ead8'); c.globalAlpha = 1; }
}
function drawPrize(c, z) {
  const x = X(z.x), y = Y(z.y), q = Math.min(1, z.t / 18), up = (1 - q) * (1 - q) * 260;
  if (z.k === 'cesme') {
    shadow(c, x, y, 2); putBA(c, 'cesme', x, y + 6, 1.05); const a = z.done ? .25 : 1; gl(c, x, y - 26, 190, '#a8ffd0', .6 * a, 60);
    c.save(); c.globalAlpha = z.done ? .25 : .85; c.strokeStyle = '#dcffe8'; c.lineCap = 'round'; c.lineWidth = 2.6; for (const d of [-1, 1, -.5, .5]) { c.beginPath(); c.moveTo(x + d * 32, y - 96); c.quadraticCurveTo(x + d * 48, y - 84, x + d * 50, y - 28); c.stroke(); } c.restore();
    if (!z.done) { const s = 1 + Math.sin(G.t * .06) * .04, Y0 = y - 112 - Math.sin(G.t * .045) * 4; gl(c, x, Y0 - 28, 150, '#c8ffd8', .9); c.save(); c.translate(x, Y0); c.scale(s, s); c.fillStyle = '#f6fff2'; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-40, -25, -34, -60, -15, -60); c.bezierCurveTo(-5, -60, 0, -53, 0, -47); c.bezierCurveTo(0, -53, 5, -60, 15, -60); c.bezierCurveTo(34, -60, 40, -25, 0, 0); c.fill(); c.restore(); } return; }
  if (z.done && z.k !== 'sandik') return; shadow(c, x, y, .7); if (z.k === 'sandik') { putBA(c, z.done ? 'sandik2' : 'sandik', x, y - up, .82 * (z.done && z.dt < 10 ? 1 + (10 - z.dt) * .012 : 1)); gl(c, x, y - 40 - up, z.done ? 110 : 70, '#ffcf7a', z.done ? .8 : .4 + .1 * Math.sin(G.t * .08)); return; }
  const b = Math.sin(G.t * .07) * 5, col = z.nadir ? '#b98cff' : '#ffcf4a'; gl(c, x, y, 110, col, .6, 40); gl(c, x, y - 62 - b - up, 120, col, .9); c.save(); c.translate(x, y - 62 - b - up); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .22; c.fillStyle = col; for (let i = 0; i < 8; i++) { c.rotate(PI / 4 + (i ? 0 : G.t * .006)); c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, -96); c.lineTo(7, -96); c.closePath(); c.fill(); } c.restore(); putIc(c, 'kart', x, y - 62 - b - up, 88);
}
function drawItem(c, i) { const x = X(i.x), y = Y(i.y), h = y - 15 - i.z - (i.z <= 0 ? Math.abs(Math.sin(G.t * .07 + i.sd)) * 5 : 0); shadow(c, x, y, .22); gl(c, x, h, 34, i.m === 'koz' ? '#ff8a3c' : i.m === 'boynuz' ? '#ff6a3a' : LT.hz, .6); putIc(c, i.m, x, h, i.m === 'boynuz' ? 46 : 32); }
function flame(c, x, y, s, t) { gl(c, x, y - 26 * s, 92 * s, '#ff9a4a', .62 + .08 * Math.sin(t * .31)); for (const [f, k] of [['#ff6a2a', 1], ['#ffa040', .7], ['#ffeab0', .4]]) { const w = 17 * s * k; c.beginPath(); c.moveTo(x - w, y); for (let i = 0; i <= 6; i++) { const u = i / 6, h = (i % 2 ? 1 : .5) * (36 + 9 * Math.sin(t * .23 + i * 1.9)) * s * k, a = x + (u * 2 - 1) * w + Math.sin(t * .17 + i) * 2.2, b = y - h * (1 - Math.abs(u - .5) * .9); i ? c.quadraticCurveTo(a - w * .16, b + h * .2, a, b) : c.lineTo(a, b); } c.quadraticCurveTo(x + w * 1.1, y - 6 * s, x + w, y); c.closePath(); c.fillStyle = f; c.fill(); } gl(c, x, y - 14 * s, 34 * s, '#ffeab0', .6); }

/* uçuşanlar kayıt tutmaz: yerleri zamandan ve kameradan hesaplanır */
const frac = v => v - Math.floor(v), WX = Array.from({ length: 80 }, (_, i) => [frac(i * .7548 + .11), frac(i * .5698 + .37), frac(i * .3247 + .71)]);
function weather(c) {
  if (menuCam && menuCam.solo) return; base(c); const k = LT.hava, x0 = camX - vw / 2, y0 = camY - vh / 2 + 0, t = G.t;
  if (k === 'yagmur') { c.strokeStyle = '#e4f6f8'; c.lineCap = 'round'; for (const [n0, n1, w, a, v, l] of [[0, 46, 1, .22, 15, 26], [46, 72, 1.7, .34, 21, 44]]) { c.globalAlpha = a; c.lineWidth = w; c.beginPath(); for (let i = n0; i < n1; i++) { const q = WX[i], y = y0 + frac(q[1] + t * v / vh * (.85 + q[2] * .3)) * (vh + 80) - 60, x = x0 + frac(q[0] - camX * .9 / vw - t * .0011) * (vw + 60) - 30; c.moveTo(x, y); c.lineTo(x - l * .17, y + l); } c.stroke(); } c.globalAlpha = 1;
    c.strokeStyle = '#cfeef4'; c.lineWidth = 1.1; for (let i = 0; i < 9; i++) { const q = WX[i], u = frac(t * .022 + q[2]), n = Math.floor(t * .022 + q[2]), a = frac(q[0] + n * .618) * AW, b = frac(q[1] + n * .414) * AH; const [x, y, s] = P3(a, b); c.globalAlpha = (1 - u) * .5; c.beginPath(); c.ellipse(x, y, (3 + u * 15) * s, (1.2 + u * 5) * s, 0, 0, 7); c.stroke(); } }
  else if (k === 'koz') { c.fillStyle = '#ffc27a'; for (let i = 0; i < 54; i++) { const q = WX[i], u = frac(q[1] - t * (.0016 + q[2] * .0022)), x = x0 + frac(q[0] - camX * (.8 + q[2] * .5) / vw + Math.sin(t * .012 + i) * .012) * (vw + 40) - 20, y = y0 + u * vh, s = 1.1 + q[2] * 2.4; c.globalAlpha = Math.min(1, (1 - u) * 3, u * 4) * (.55 + .45 * Math.sin(t * .13 + i * 2)); c.fillRect(x, y, s * 1.7, s); if (i % 4 === 0) gl(c, x, y, s * 6, '#ff8a3c', .8); } }
  else for (let i = 0; i < (k === 'spor' ? 40 : 26); i++) { const q = WX[i], ff = k !== 'spor', x = x0 + frac(q[0] - camX * (.85 + q[2] * .3) / vw + Math.sin(t * .006 + i * 1.7) * .02) * (vw + 40) - 20, y = y0 + (ff ? .36 + .6 * frac(q[1] + Math.sin(t * .004 + i) * .03) : frac(q[1] - t * .00045 * (1 + q[2]))) * vh, a = .3 + .7 * Math.max(0, Math.sin(t * (.02 + q[2] * .03) + i * 2.1)); c.globalAlpha = a; gl(c, x, y, 7 + q[2] * 9, ff ? '#ffe07a' : '#dfffb0', .9); }
  c.globalAlpha = 1;
}
/* odanın dışı karanlığa gömülür */
function roomDark(c) { if (SCN.n === 'koy') return; base(c); c.fillStyle = `rgba(${LT.kar},.115)`; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { const x = s < 0 ? RM.x0 - .7 - i * .42 : RM.x1 + .7 + i * .42, A = P3(x, -.4), B0 = P3(x, AH + 2.6), e = s * 2400; if (s < 0 ? B0[0] < camX - vw && A[0] < camX - vw / 2 : B0[0] > camX + vw && A[0] > camX + vw / 2) continue; c.beginPath(); c.moveTo(A[0] + s * 90, A[1] - 420); c.lineTo(A[0], A[1]); c.lineTo(B0[0], B0[1]); c.lineTo(B0[0] + e, B0[1]); c.lineTo(A[0] + e, A[1] - 420); c.fill(); } }
/* pus: sur dibinde ve yerde ağır ağır sürüklenir */
function mist(c) { base(c); for (let i = 0; i < 4; i++) { const a = AW * frac(i * .27 + G.t * .00006 * (i % 2 ? 1 : -1.3) + .1) * 1.3 - 5, b = [0, .4, 6.5, 11][i], [x, y, s] = P3(a, b); gl(c, x, y - 10 * s, 520 * s, LT.sis, i < 2 ? .2 : .1, (i < 2 ? 62 : 84) * s); } }
function front(c) { if (menuCam && menuCam.solo) return; const F = SCN.fr, L = SCN.n === 'koy' ? [['k1', -1.6], ['k2', AW + 1.6]] : [['k1', RM.x0 - 1.9], ['k2', RM.x1 + 1.9]]; for (const [k, x] of L) { const i = F[k]; if (!i) continue; const y = AH + 1.2, s = depth(y), w = i.width / .7, h = i.height / .7; if (Math.abs(X(x) - camX) * s > vw / 2 + w * .62) continue; at3(c, x, y); c.drawImage(i, X(x) - w / 2, Y(y) - h + 110, w, h); } }

/* ---------- kare ---------- */
function render() {
  const c = cx, p = G.p; if (!EL.zemin || !KIT.hero || !p) return; setP();
  const half = vw / 2 / PJ.f, mn = Math.min(FW / 2, Math.max(half + WX0 + 10, vw / 2 - 150)), dp = DP / sc;
  const up0 = G.mode === 'oda' && G.phase === 'bitti' && innerWidth < 760 ? 345 : 288; let tx = clamp(X(p.x) + (p.face || 0) * 26, mn, FW - mn) + padR * dp / 2, ty = clamp(gy(p.y) - (up0 - 135), vh / 2 - up0, Math.max(vh / 2 - up0, FH + 138 - vh / 2));
  if (menuCam) { const s = depth(menuCam.cy); tx = X(menuCam.cx) - menuCam.x * dp / s; ty = gy(menuCam.cy) - menuCam.up * s - menuCam.y * dp; if (menuCam.cut) { camX = tx; camY = ty; menuCam.cut = 0; } }
  const ck = 1 - (menuCam ? .84 : .91) ** fdt; camX += (tx - camX) * ck; camY += (ty - camY) * ck;
  const ox = vw / 2 + rnd(-1, 1) * G.shake * CFG.stop * .7, oy = vh / 2 - camY + rnd(-1, 1) * G.shake * CFG.stop * .5; OX = (ox - camX) * sc; OY = oy * sc; layers(ox, oy);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  roomDark(c); mist(c); for (const d of G.doors) drawDoor(c, d);
  if (SCN.isik) { c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = SCN.isik; c.fillRect(0, 0, cv.width, cv.height); }
  // zemin
  if (CFG.tele) for (const e of G.en) if (e.s === 'atk') telegraph(c, e);
  for (const z of G.zones) if (z.k !== 'none') { at3(c, z.x, z.y, 1); const x = X(z.x), y = Y(z.y); if (z.k !== 'meteor') { zoneGround(c, z, x, y); continue; } c.globalAlpha = .3; c.globalAlpha = 1; gl(c, x, y, z.r * U * 1.3, '#ff7a2c', .7, z.r * U * DY * 1.3); gRing(c, x, y, z.r * U, z.pw ? '#ffd23e' : '#ff8b3d', 4); gRing(c, x, y, z.r * U * Math.max(0, z.t / z.dur), '#fff0c0', 3); }
  for (const f of G.fx) if (f.k === 'ring' || f.k === 'ghost') { at3(c, f.x, f.y, f.k === 'ring'); drawFx(c, f, true); }
  if (p.s !== 'dead' && !(menuCam && menuCam.solo)) { at3(c, p.x, p.y, 1); heroGround(c, p); if (p.back) { at3(c, p.back.x, p.back.y, 1); c.globalAlpha = p.back.t / 60; gRing(c, X(p.back.x), Y(p.back.y), 26, '#c79bff', 5); c.globalAlpha = 1; } aimMark(c, p); }
  // derinliğe göre sırala
  const all = [...G.en.map(e => [e.y, () => { at3(c, e.x, e.y); drawFoe(c, e); }]), [p.y + .01, () => {
    at3(c, p.x, p.y); shadow(c, X(p.x), Y(p.y), .5); p.noShield = !!G.shield; const bl = p.inv > 0 && p.s !== 'move' && G.t % 8 < 3; c.globalAlpha = bl ? .45 : 1;
    drawHero(c, p, X(p.x), Y(p.y), { glow: runes(p) * .6 }); c.globalAlpha = 1;
    for (let i = 0; i < runes(p); i++) { const a = G.t * .045 + i * 2.09; c.save(); c.translate(X(p.x) + Math.cos(a) * 34, Y(p.y) - 66 + Math.sin(a) * 11); shape(c, [[0, -9], [6, 0], [0, 9], [-6, 0]], '#efdcff', 2.2); c.restore(); }
  }], ...G.sh.map(s => [s.y, () => drawShot(c, s)]), ...G.items.map(i => [i.y, () => { at3(c, i.x, i.y); drawItem(c, i); }])];
  for (const r of mates) { all.push([r.y, () => { at3(c, r.x, r.y); drawMate(c, r); }]); if (r.sh && r.kk && r.w === 'shield') all.push([r.sh.y, () => { const s = r.sh; at3(c, s.x, s.y); shadow(c, X(s.x), Y(s.y), .3); c.save(); c.translate(X(s.x), Y(s.y) - 60 - s.z); c.scale(S0, S0); Art.put(c, r.kk.wpn.shield, 0, 0, s.t * .55); c.restore(); }]); }
  if (G.prize) all.push([G.prize.y, () => { at3(c, G.prize.x, G.prize.y); drawPrize(c, G.prize); }]); if (SCN.n === 'koy' && G.mode !== 'menu' && !menuCam) for (const s of STNS) if (s.nx) all.push([s.ny, () => { at3(c, s.nx, s.ny); drawNpc(c, s); }]);
  for (const z of G.zones) if (z.k === 'ates' && z.t > 0) all.push([z.y, () => { at3(c, z.x, z.y); const q = Math.min(1, z.t / 8, (z.dur - z.t) / 20); flame(c, X(z.x) - 14, Y(z.y), .8 * q, G.t + z.x * 9); flame(c, X(z.x) + 16, Y(z.y) + 5, .62 * q, G.t + z.x * 5 + 20); }]);
  if (G.shield) { const s = G.shield; all.push([s.y, () => { at3(c, s.x, s.y); shadow(c, X(s.x), Y(s.y), .3); c.save(); c.translate(X(s.x), Y(s.y) - 60 - (s.z || 0)); if (s.near && s.near <= RULES.catch.win) { c.beginPath(); c.arc(0, 0, 25, 0, 7); c.fillStyle = 'rgba(255,210,62,.45)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ffd23e'; c.stroke(); } c.scale(S0, S0); Art.put(c, KIT.wpn.shield, 0, 0, s.t * .55); c.restore(); }]); }
  all.sort((a, b) => a[0] - b[0]); let bi = 0; for (const a of all) { while (bi < BB.length && BB[bi].y <= a[0]) drawBB(c, BB[bi++], p); a[1](); } while (bi < BB.length) drawBB(c, BB[bi++], p); front(c);
  if (p.s === 'move') { const A = ANIM[p.id]; at3(c, p.x, p.y); if (p.mv.spin) spinSmear(c, p); else if (A) smear(c, X(p.x), Y(p.y) - p.z, p.face, (p.full && p.mv.box ? 1.18 : 1) * (1 + p.M.menzil + (p.mv.heavy ? 0 : p.M.uzun)), A[2], p.f, p.st, p.pw || (p.gold && p.gold === p.id), p.mv.multi); }
  for (const r of mates) if (r.s === 'move' && r.mv) { const A = ANIM[r.id]; at3(c, r.x, r.y); if (r.mv.spin) spinSmear(c, r); else if (A) smear(c, X(r.x), Y(r.y) - r.z, r.face, r.full && r.mv.box ? 1.18 : 1, A[2], r.f, r.st, r.pw, r.mv.multi); }
  for (const e of G.en) if (e.s === 'atk') { const A = FANIM[e.aid]; if (e.at.spin) { const k = e.st - e.at.f[0]; if (k > 0 && k <= e.at.f[1]) { const a1 = k / e.at.every * 2 * PI * e.face; at3(c, e.x, e.y); c.save(); c.translate(X(e.x), Y(e.y) - 70); arcBlade(c, e.at.r * U, a1 - 3.6 * e.face, a1, 44, '#e8b9a4', 1, .5); c.restore(); } } else if (A) { at3(c, e.x, e.y); smear(c, X(e.x), Y(e.y), e.face, e.K.size, A[2], e.at.f, e.st, 0, 0, 1); } }
  for (const z of G.zones) if (z.k === 'rain') { at3(c, z.x, z.y); rainFall(c, z); }
  for (const z of G.zones) if (z.k === 'meteor' && z.t > 0) { const q = z.t / z.dur, x = X(z.x) - (1 - q) * 210, y = Y(z.y) - (1 - q) * 470; at3(c, z.x, z.y); c.save(); c.translate(x, y - 20); c.rotate(z.t * .2); disc(c, 0, 0, 34, '#ff8b3d', 0); shape(c, [[-24, -10], [-8, -26], [17, -21], [27, 3], [12, 25], [-14, 22]], '#7a3a2c', 3.4); shape(c, [[-10, -9], [6, -13], [13, 3], [-2, 11]], '#ffcf6e', 0); c.restore(); fx({ k: 'mote', x: x / U, y: z.y, z: 20 + (1 - q) * 470, life: 16, col: '#ffb35c' }); }
  for (const f of G.fx) if (f.k !== 'ring' && f.k !== 'ghost') { if (f.k === 'beam' || f.k === 'bolt') base(c); else at3(c, f.x, f.y); drawFx(c, f, false); }
  if (SCN.n === 'koy' && G.mode === 'koy' && !menuCam) for (const s of STNS) { const sx = s.px || s.nx || s.x, sy = s.px ? s.py : s.nx ? s.ny : 0; at3(c, sx, sy); const on = G.near === s; if (s.px && !on) continue; word(c, s.n, X(sx), Y(sy) - (s.h || 158) - (on ? 4 + Math.sin(G.t * .12) * 3 : 0), on ? .8 : .66, on ? '#ffd23e' : '#fff'); }
  weather(c); boxes(c); for (const e of G.en) { at3(c, e.x, e.y); foeMarks(c, e); }
  base(c);
  // sayılar uzakta da okunsun diye yarı oranda küçülür
  for (const n of G.num) { const q = n.t / 48, [x, y0, d] = P3(n.x, n.y, n.z), s = n.big * (n.t < 6 ? 1.5 - n.t * .08 : 1) * (.5 + d / 2), y = y0 - eo(q) * 38; c.globalAlpha = q > .65 ? 1 - (q - .65) / .35 : 1; putNum(c, n, x, y - 9 * s, s * .73); }
  c.globalAlpha = 1;
}
