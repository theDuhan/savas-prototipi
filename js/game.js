'use strict';
/* Savaş çekirdeği: 60 karelik sabit adım. Çizim draw.js, arayüz ui.js içinde. */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sgn = v => v < 0 ? -1 : 1, hyp = Math.hypot;
const lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a);
const AW = RULES.arena.w, AH = RULES.arena.h;
const RM = { x0: 0, x1: AW, y0: 0, y1: AH }; // oynanan alan: odalar dar ya da geniş olabilir

const CFG = { speed: 1, stop: 1, buffer: 14, perfect: 10, foeDmg: 1, tele: false, crowd: 1, deep: .7, boxes: false, god: false, sound: true, fps: false, dummyHits: false, hints: true };
const G = { t: 0, mode: 'menu', phase: 'idle', phT: 0, wave: 0, lock: false, near: null, p: null, trees: null, vm: null, items: [], doors: [], prize: null, en: [], sh: [], fx: [], num: [], zones: [], shield: null, shake: 0, gap: 0, paused: false, stats: null };
const inp = { dx: 0, dy: 0, held: {}, buf: null };
let sfx = () => {};
let onPhase = () => {};
let onMove = () => {};
let onKill = () => {};   // düşman ölünce: tecrübe ve malzeme
let loopStep = () => {}; // köy ve macera odalarının akışı
let loopPress = () => false; // köyde J: yanındakiyle konuş
/* Birlikte oyun: coop.js doldurur. on: bir odadayız, host: düşmanları biz yürütüyoruz, gs: düşmanlar kurucudan geliyor.
   ev: ötekilere giden olay. mates: aynı yerdeki öteki oyuncular */
const CO = { on: false, host: false, gs: false, n: 1, ev() { }, puppet() { }, step() { }, down() { }, shot() { }, zone() { }, ui() { }, hudMates() { }, refresh() { }, leave() { } };
let mates = [];
/* düşmanın hedefi: tek başına hep oyuncu, birlikteyken yakın ve az kuşatılmış olan */
function tgt(e) {
  if (!mates.length || CO.gs) return e.tp && e.tp.s !== 'dead' && (e.tp === G.p || mates.includes(e.tp)) ? e.tp : G.p;
  const ok = e.tp && e.tp.s !== 'dead' && (e.tp === G.p || mates.includes(e.tp)); if (ok && (e.at || G.t - e.tpT < 110)) return e.tp;
  let b = G.p, bs = 1e9; for (const p of [G.p, ...mates]) { if (p.s === 'dead') continue; let q = hyp(p.x - e.x, p.y - e.y) + (p === e.tp ? -1.2 : 0); for (const f of G.en) if (f !== e && f.tp === p && alive(f)) q += .55; if (q < bs) { bs = q; b = p; } }
  e.tp = b; e.tpT = G.t + (e.seed * 5 | 0); return b;
}
/* Kart, stat ve silah formunun oyuncuya kattıkları. Yalın hâli hiçbir şeyi değiştirmez; toplamı macera.js hesaplar */
const M0 = { can: 0, hasar: 1, hafif: 1, agir: 1, guclu: 1, kabza: 1, uzun: 0, menzil: 0, hiz: 1, atil: 1, zirh: 1, dolum: 1, hedef: 0, hayalet: 0, iz: 0, kan: 0, buz: 0, dalga: 0, diken: 0, sonan: 0, emme: 0, anka: 0, yagma: 1 };
const treeOf = p => { const k = p.w === 'shield' && G.shield ? 'fists' : p.w; return (G.trees && G.trees[k]) || COMBOS[k]; }, MV = id => (G.vm && G.vm[id]) || MOVES[id], holdFull = p => Math.max(6, Math.round(RULES.hold.full / p.M.dolum));

function newStats() { return { t: 0, dealt: 0, taken: 0, power: 0, perfect: 0, dead: 0, kill: 0, top: 0, kaldir: 0 }; }
function newPlayer(w) {
  return {
    x: 14, y: 8, face: 1, hp: RULES.hp, max: RULES.hp, M: M0, w, s: 'idle', st: 0, mv: null, id: '', f: null, hit: new Set(), hs: 0, inv: 0,
    grace: 0, age: 0, path: '', ct: 0, backed: false, chg: 0, fired: false, full: false, mi: -1, cd: {}, pw: false, power: 0, boost: 0, walk: 0, moving: false, z: 0,
    open: null, mash: 0, mashT: 0, back: null, ge: null, cast: null, guard: RULES.guard.max, guardT: 0, broke: 0, gRest: 0, ammo: RULES.ammo, holdT: 0, dir: [1, 0], sd: null, lock: [1, 0], lockT: 0
  };
}

/* ---------- girdi ---------- */
function press(b) {
  if (inp.held[b] || G.lock) return;
  inp.held[b] = true;
  const p = G.p;
  if (b === 'L' && loopPress()) return;
  const sh = G.shield;
  if (p && p.w === 'shield' && sh && p.s !== 'dead') { // kalkan dönerken ağır yakalar (erken basmanın cezası yok, yine bas), skill geri çağırır
    if (b === 'H' && sh.near) { if (sh.near <= RULES.catch.win) caught(p, sh, true); return; }
    if (b === 'S') { if (!sh.back) recall(p, sh); return; }
  }
  inp.buf = { b, t: CFG.buffer, dx: inp.dx };
}
function release(b) { inp.held[b] = false; }
function clearInput() { inp.held = {}; inp.buf = null; inp.dx = inp.dy = 0; }

/* ---------- yardımcılar ---------- */
const alive = e => e.s !== 'dead' && e.s !== 'spawn';
const foes = () => G.en.filter(alive);
function nearest(x, y, max = 99, skip) {
  let b = null, bd = max;
  for (const e of foes()) { if (skip && skip(e)) continue; const d = hyp(e.x - x, e.y - y); if (d < bd) { bd = d; b = e; } }
  return b;
}
/* Nişan oyuncuda: basılan yön, yön yoksa bakılan yön. Hiçbir saldırı kendiliğinden hedef seçmez */
function dirOf(p) { const l = hyp(inp.dx, inp.dy); return l > .3 ? [inp.dx / l, inp.dy / l] : [p.face, 0]; }
/* art arda atışta yön kilitli kalır: geri çekilirken de ateş edebilirsin */
const LOCK = 30; function shotDir(p, dx = 0) { if (p.lockT > 0) return p.lock; const d = dirOf(p); return !inp.dx && !inp.dy && dx ? [sgn(dx), 0] : d; }
function keepIn(o, r = .5) {
  const x = clamp(o.x, RM.x0 + r, RM.x1 - r), y = clamp(o.y, RM.y0 + .25, RM.y1 - .25), hit = x !== o.x || y !== o.y;
  o.x = x; o.y = y; return hit;
}

/* ---------- efektler ---------- */
function fx(o) { if (CO.on && !o.net && (o.k === 'beam' || o.k === 'bolt' || o.k === 'blast')) CO.fx(o); if (G.fx.length < 260) G.fx.push(Object.assign({ t: 0, life: 20 }, o)); }
function sparks(x, y, z, n, col, pow = 1, dir = 0) {
  for (let i = 0; i < n; i++) { const a = dir ? (dir > 0 ? 0 : Math.PI) + rnd(-.9, .9) : rnd(0, 6.28), v = rnd(2, 7) * pow; fx({ k: 'spark', x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v - 1.5, col, life: rnd(10, 22), w: rnd(1.5, 4) * pow }); }
}
function dust(x, y, n = 4) { for (let i = 0; i < n; i++) fx({ k: 'dust', x: x + rnd(-.3, .3), y: y + rnd(-.15, .15), z: 4, vx: rnd(-1, 1), vz: rnd(-.9, -.2), r: rnd(5, 11), life: rnd(16, 28) }); }
function ring(x, y, r, col, life = 18, w = 5) { fx({ k: 'ring', x, y, r, col, life, w }); }
function say(x, y, txt, col = '#fff', big = 1) { const word = !/^[-\d]/.test(txt); G.num.push({ x: x + (word ? 0 : rnd(-.15, .15)), y, z: word ? 138 : 96, txt, col, big, t: 0 }); if (G.num.length > 40) G.num.shift(); }
function shake(v) { G.shake = Math.max(G.shake, v); }

/* ---------- düşmana vuruş ---------- */
function hitFoe(e, o) {
  if (!alive(e)) return false;
  const K = e.K, pw = !!o.pw, net = o.net, M = net ? M0 : G.p.M, hv = o.hs === 'heavy' || o.hs === 'power';
  let d = o.d * (pw && !net ? RULES.power.dmg * M.guclu : 1) * M.hasar * (hv ? M.agir : M.hafif);
  if (K.armor && !o.pierce && !net) d *= K.armor;
  d = Math.round(d); if (CO.on && !net) CO.hit(e, d, o, pw, M);
  e.hp -= d; e.flash = 7; e.hurtT = 90;
  if (K.dummy && e.hp < 1) e.hp = 1;
  if (!net) { G.stats.dealt += d; G.stats.top = Math.max(G.stats.top, d); if (pw) G.stats.power++; }
  const stop = Math.round((pw ? RULES.stop.power : RULES.stop[o.hs || 'light']) * CFG.stop);
  e.hs = Math.max(e.hs, stop);
  if (o.melee) { G.p.hs = Math.max(G.p.hs, stop); if (pw) G.p.gold = G.p.id; }
  // sersemletme
  let st = (o.stun || 0) * (pw && !net ? RULES.power.stun : 1) * (o.fam === 'kabza' ? M.kabza : 1);
  if (o.fam === 'kabza') {
    if (e.kImm > 0) st = 0;
    else {
      e.kn = (e.knT > 0 ? e.kn : 0) + 1; e.knT = K.poise ? 180 : 75;
      const mx = K.kn || RULES.kabza.max;
      if (K.poise) { st = e.kn >= mx ? 75 * M.kabza : 0; if (!st) say(e.x, e.y, e.kn + '/' + mx, '#dfe8f2', .7); }
      if (e.kn >= mx) { e.kn = 0; e.kImm = RULES.kabza.immune + 60; }
    }
    if (st) e.kStun = Math.max(e.kStun, st);
  } else if (K.poise && !pw && !o.force) st = 0;
  else if (K.poise && st) st = Math.max(st, 45);
  if (st > 0) stunFoe(e, st);
  if (o.slow) e.slow = o.slow; if (M.buz && hv && !o.dot) e.slow = Math.max(e.slow, M.buz);
  if ((M.kan && !hv && (o.melee || o.shot) || o.kan) && !K.dummy) e.kan = { t: 0, n: 6, d: (M.kan + (o.kan || 0)) * M.hasar, by: net };
  if (o.lift && !K.poise && !K.dummy && st) e.lift = 30;
  const kb = (o.kb || 0) * (K.poise ? (st > 0 ? .45 : .12) : K.dummy ? 0 : 1);
  e.kx = (o.kx ?? 1) * kb / 4; e.ky = (o.ky ?? 0) * kb / 4;
  // geri bildirim
  const col = pw ? '#ffd23e' : o.fam === 'kabza' ? '#dfeaf5' : '#fff';
  say(e.x, e.y, String(d), net ? '#b9c6d2' : col, net ? .72 : pw ? 1.6 : o.hs === 'heavy' ? 1.2 : 1);
  sparks(e.x, e.y, 58 * K.size, pw ? 18 : o.hs === 'heavy' ? 11 : 6, pw ? '#ffd23e' : '#ffe9c4', pw ? 1.5 : 1, o.kx ? sgn(o.kx) : 0);
  fx({ k: 'pop', x: e.x, y: e.y, z: 56 * K.size, r: pw ? 46 : o.hs === 'heavy' ? 34 : 22, col, life: pw ? 12 : 8, a: rnd(0, 6) });
  if (o.melee || pw) for (let i = 0; i < (pw ? 9 : o.hs === 'heavy' ? 6 : 3); i++) fx({ k: 'damla', x: e.x, y: e.y, z: rnd(40, 80) * K.size, vx: (o.kx ? sgn(o.kx) : 1) * rnd(1, 7), vz: rnd(-3, .5), r: rnd(1.6, 4.2), a: rnd(0, 3), life: rnd(16, 28) });
  if (net) { sfx('hit'); if (e.hp <= 0 && !CO.gs) killFoe(e, o.kx ?? 1, 1); return true; }
  shake(pw ? 9 : o.hs === 'heavy' ? 5 : o.fam ? 3 : 1.5);
  sfx(pw ? 'power' : o.fam === 'kabza' ? 'kabza' : o.hs === 'heavy' ? 'heavy' : 'hit');
  if (e.hp <= 0) killFoe(e, o.kx ?? 1);
  return true;
}
function killFoe(e, kx = 0, other) { if (e.s === 'dead') return; e.s = 'dead'; e.st = 0; e.at = null; e.z = 0; e.vx = kx * .16; G.stats.dead++; if (!other) G.stats.kill++; sparks(e.x, e.y, 50, 16, '#e9b56a', 1.4); dust(e.x, e.y, 9); sfx('die'); if (G.p.M.emme && !other) heal(G.p, G.p.M.emme); if (!e.kd) { e.kd = 1; onKill(e); } }
function heal(p, n) { const q = Math.min(p.max - p.hp, n); if (q <= 0 || p.s === 'dead') return 0; p.hp += q; say(p.x, p.y, '+' + Math.round(q), '#9be08a', n > 9 ? 1.3 : .9); return q; }
/* zamanla işleyen hasar: kanama ve ateş; sersemletmez, dondurmaz */
function sting(e, d, col, net) { if (!alive(e)) return; d = Math.max(1, Math.round(d)); if (CO.gs && !net) CO.ev(['d', e.nid, d], e, d); e.hp -= d; if (e.K.dummy && e.hp < 1) e.hp = 1; e.hurtT = 90; if (net !== 2) G.stats.dealt += d; say(e.x + rnd(-.2, .2), e.y, String(d), col, .75); if (e.hp <= 0) killFoe(e, 0, net === 2); }
/* küçük patlama: atıldığın yerde kalan fitil */
function pop(x, y, r, d) { ring(x, y, r, '#ffb35c', 18, 8); sparks(x, y, 30, 12, '#ffb35c', 1.2); dust(x, y, 6); shake(4); sfx('slam'); for (const q of foes()) if (hyp(q.x - x, q.y - y) < r + q.r * .7) hitFoe(q, { d, stun: 24, kb: .6, kx: sgn(q.x - x || 1), hs: 'light' }); }
/* yerde giden dalga: yolundaki herkesin içinden geçer */
function shoot(o) { G.sh.push(o); if (CO.on) CO.shot(o); }
function zone(o) { G.zones.push(o); if (CO.on) CO.zone(o); }
function groundWave(p, d, len, col) { shoot({ k: 'dalga', x: p.x + p.face * .9, y: p.y, vx: p.face * .27, vy: 0, left: len, d, stun: 26, kb: .7, hit: new Set(), t: 0, r: .85, col }); }
function stunFoe(e, n) {
  if (e.s === 'thrown' || e.s === 'held') return; if (CO.gs) e.hold = G.t + 26;
  if (e.at) { say(e.x, e.y, 'kesildi', '#ffe9c4', .7); e.cd = Math.max(e.cd, 35); }
  e.st = e.s === 'stun' ? Math.max(e.st, n) : n; e.s = 'stun'; e.at = null; e.vx = e.vy = 0;
}

/* ---------- oyuncuya vuruş ---------- */
function hitPlayer(src, dmg, o = {}) {
  const p = G.p;
  if (p.s === 'dead' || p.inv > 0 || p.z > 14) return 'none';
  if (p.s === 'dodge' && p.st <= RULES.dodge.inv) {
    if (p.st <= CFG.perfect && !p.perf) {
      p.perf = true; G.stats.perfect++; ring(p.x, p.y, 1.3, '#bff3ff', 20); dust(p.x, p.y, 10); say(p.x, p.y, 'son anda!', '#bff3ff', .9); sfx('perfect'); if (p.M.sonan) p.power = RULES.held + 30;
    }
    return 'dodged';
  }
  const from = src ? sgn(src.x - p.x) : -p.face, front = from === p.face || Math.abs((src ? src.x : p.x) - p.x) < .3;
  if (p.s === 'move' && p.mv.riposte && p.st > p.f[0] && p.st <= p.f[0] + p.f[1]) { riposte(p, src); return 'riposte'; }
  if (p.s === 'move' && p.mv.carry && front && p.st > p.f[0]) { sfx('block'); sparks(p.x + p.face * .6, p.y, 50, 6, '#dff'); return 'blocked'; }
  const parry = p.s === 'move' && p.mv.parry && p.age <= RULES.guard.perfect && !G.shield;
  if ((p.s === 'guard' || parry) && front) {
    if (parry || p.guardT <= RULES.guard.perfect) {
      if (parry) p.pw = true; else p.power = RULES.held; G.stats.perfect++; p.hs = Math.round(6 * CFG.stop); shake(5);
      ring(p.x + p.face * .5, p.y, 1.2, '#ffd23e', 18); sparks(p.x + p.face * .7, p.y, 56, 14, '#ffd23e', 1.3, p.face); say(p.x, p.y, 'tam anında!', '#ffd23e'); sfx('perfect');
      if (src && !o.shot && !src.K.poise) { stunFoe(src, 34); if (CO.gs) CO.ev(['u', src.nid, 34]); }
      return 'perfect';
    }
    const cut = dmg * RULES.guard.cut; p.guard -= dmg; p.gRest = 60; hurtHp(p, cut); p.hs = 3; shake(2.5);
    sparks(p.x + p.face * .7, p.y, 52, 7, '#cfe', 1, p.face); sfx('block'); p.kx = -p.face * .06;
    if (p.guard <= 0) { p.guard = 0; p.broke = 1; say(p.x, p.y, 'siper kırıldı', '#ff9c7a'); sfx('break'); shake(8); setState(p, 'hurt'); p.hurtN = RULES.guard.broken; }
    return 'blocked';
  }
  hurtHp(p, G.mode === 'oda' ? Math.round(dmg * CFG.foeDmg * p.M.zirh) : dmg * CFG.foeDmg); if (p.M.diken && src && !o.shot && alive(src)) hitFoe(src, { d: p.M.diken, stun: 0, kb: 0, hs: 'light' });
  if (p.cast) { p.cast = null; say(p.x, p.y, 'büyü bozuldu', '#d9b3ff', .85); }
  if (p.ge) drop(p);
  p.kx = -from * RULES.hurt.kb / 4; p.hs = Math.round(5 * CFG.stop); p.inv = RULES.hurt.stun + RULES.hurt.inv; p.z = 0; p.path = ''; p.ct = 0; p.pw = false;
  sparks(p.x, p.y, 56, 10, '#ff6a4d', 1.2, -from); shake(7); sfx('hurt'); inp.buf = null;
  if (p.hp <= 0 && p.M.anka && !G.anka && G.mode === 'oda') { G.anka = true; UI.cardRow(); p.hp = Math.round(p.max * .35); setState(p, 'idle'); p.inv = 110; ring(p.x, p.y, 2.4, '#ff9a3c', 30, 12); sparks(p.x, p.y, 50, 26, '#ffb35c', 1.6); say(p.x, p.y, 'küllerinden doğdun', '#ffb35c', 1.1); shake(10); sfx('meteor'); for (const q of foes()) if (hyp(q.x - p.x, q.y - p.y) < 3) hitFoe(q, { d: 20, stun: 60, kb: 2, kx: sgn(q.x - p.x || 1), hs: 'heavy' }); return 'hit'; }
  if (p.hp <= 0 && !CFG.god && G.mode !== 'train') { p.hp = 0; setState(p, 'dead'); if (CO.on) CO.down(); else setPhase('dead'); }
  else { p.hp = Math.max(1, p.hp); setState(p, 'hurt'); p.hurtN = RULES.hurt.stun; }
  return 'hit';
}
function hurtHp(p, d) { d = Math.round(d * 10) / 10; if (d <= 0) return; if (!CFG.god) p.hp -= d; G.stats.taken += d; say(p.x, p.y, '-' + Math.round(d * 10) / 10, '#ff7d5e', .95); }

function riposte(p, src) {
  p.mv = MOVES.raR2; p.id = 'raR2'; p.f = MOVES.raR2.f; p.st = 0; p.age = 0; p.path = 'S'; p.chg = 0; p.fired = true; p.inv = 34; p.hit.clear(); G.stats.perfect++;
  p.tgt = src && alive(src) && hyp(src.x - p.x, src.y - p.y) < 10 ? src : null; p.sx = p.x; p.sy = p.y; p.hs = Math.round(7 * CFG.stop);
  ring(p.x, p.y, 1.2, '#ffd23e', 18); say(p.x, p.y, 'karşıladın!', '#ffd23e'); sfx('perfect'); shake(4); onMove('raR2', 'S');
  if (p.tgt) p.face = sgn(p.tgt.x - p.x);
}

/* ---------- oyuncu hareketleri ---------- */
function setState(p, s) { p.s = s; p.st = 0; p.age = 0; if (s !== 'move') p.mv = null; }

function setDash(p, m) {
  if (m.aimed) { p.dir = dirOf(p); if (p.dir[0]) p.face = sgn(p.dir[0]); }
  p.dashD = m.dash; p.blockDash = false;
  if (m.turn) { // düşmanın hemen öbür yanında dur
    let b = null, bd = m.dash + 1; for (const e of foes()) { const dx = e.x - p.x, dy = e.y - p.y, al = dx * p.dir[0] + dy * p.dir[1], off = Math.abs(dx * p.dir[1] - dy * p.dir[0]); if (al > .1 && al < bd && off < e.r + .5) { bd = al; b = e; } }
    if (b) p.dashD = clamp(bd + b.r + .85, 1.6, m.dash + .6);
  }
}
function startMove(p, id, face, key) {
  const m = MV(id);
  if ((m.cd || m.cdIn) && p.cd[id] > 0) { sfx('no'); return false; } if (m.cd) p.cd[id] = m.cd; // cdIn: bekleme kalkan ele dönünce başlar
  if (m.am) { if (p.ammo <= 0) { sfx('dry'); say(p.x, p.y, 'boş: L ile doldur', '#ffe9c4', .8); return false; } }
  if (face) p.face = face;
  if (m.shot || m.bolt || m.beam || m.rain || m.toss) { p.sd = m.toss ? dirOf(p) : shotDir(p, face); if (p.sd[0]) p.face = sgn(p.sd[0]); if (!m.toss) { p.lock = p.sd; p.lockT = 999; } }
  const dir = p.dir; setState(p, 'move'); p.mv = m; p.id = id; p.f = m.f; p.hit.clear(); p.sx = p.x; p.sy = p.y; p.grace = 0; p.flip = 0;
  p.path = key || ''; if (p.path.length < 2) p.backed = false; p.ct = 999; p.chg = 0; p.fired = false; p.full = false; p.mi = -1; p.last = null; p.stopStep = false; p.dir = dir;
  p.pw = false; p.gold = '';
  if ((p.w === 'shield' || p.M.sonan) && p.power > 0) { p.pw = true; p.power = 0; }
  if (m.jump) { const d = inp.dx || inp.dy ? [inp.dx, inp.dy] : [p.face, 0], l = hyp(...d) || 1; p.dir = [d[0] / l, d[1] / l]; if (d[0]) p.face = sgn(d[0]); }
  if (m.dash) setDash(p, m); p.al = p.M.hedef && (m.box || m.r) && !m.back && !m.dash ? aimAt(p, m) : null;
  sfx(m.reload ? 'reload' : m.hs === 'heavy' || m.heavy ? 'swingBig' : m.shot || m.cast ? 'cast' : m.bolt || m.beam || m.rain ? 'aim' : 'swing');
  onMove(id, (p.w === 'shield' && G.shield ? '!' : '') + p.path);
  return true;
}
/* Şahin Gözü kartı: yakındaki düşmana döner ve hizaya girer; yön basılıysa o yöndekine */
function aimAt(p, m) { let b = null, bd = 4.2; for (const e of foes()) { const dx = e.x - p.x, dy = e.y - p.y, d = hyp(dx, dy); if ((inp.dx || inp.dy) && dx * inp.dx + dy * inp.dy < -.3) continue; if (d < bd) { bd = d; b = e; } } if (b) p.face = sgn(b.x - p.x || p.face); return b; }
function startDodge(p) {
  let dx = inp.dx, dy = inp.dy; if (!dx && !dy) dx = p.face;
  const l = hyp(dx, dy); p.dir = [dx / l, dy / l]; if (dx) p.face = sgn(dx);
  if (p.cast) { p.cast.rest = RULES.resume; p.cast.broken = true; }
  p.cd.dash = RULES.dodge.frames; setState(p, 'dodge'); p.lockT = 0; p.perf = false; p.path = ''; p.ct = 0; p.z = 0; dust(p.x, p.y, 5); sfx('dodge'); p.hit.clear();
  if (p.M.iz) { const x = p.x, y = p.y, d = p.M.iz; zone({ k: 'fitil', x, y, r: 1.7, t: 0, dur: 32, fn() { pop(x, y, 1.7, d); } }); }
}
/* dash istendi ve bekleme süresi doldu mu; dolmadıysa tuş sırada bekler */
const dz = (p, b) => !!b && b.b === 'D' && !(p.cd.dash > 0);
/* Kombo ağacında bir sonraki düğümü bulur: karar yalnızca basılan tuşlara bağlı */
function act(p) {
  const b = inp.buf; if (!b) return false;
  inp.buf = null;
  if (b.b === 'D') { if (p.cd.dash > 0) { inp.buf = b; return false; } startDodge(p); return true; }
  const dg = p.s === 'dodge' || p.grace > 0, dx = inp.dx || b.dx, face = dx ? sgn(dx) : 0, rev = face && face !== p.face, open = p.ct > 0 && p.path;
  if (p.cast && b.b === 'H') { p.cast.rest = 0; setState(p, 'cast'); if (face) p.face = face; sfx('charge'); return true; }
  if (p.w === 'rapier' && b.b === 'S' && p.mash > 0 && p.mashT > 0) { p.mash--; p.mashT = 44; return startMove(p, 'raQ', 0, 'raQ'); }
  if (p.w === 'sword' && b.b === 'L' && !dg && rev && open && !p.backed && !(G.trees && G.trees.sword && !G.trees.sword.lkb)) { const keep = p.path, f = p.face; startMove(p, 'lkb', 0, 'lkb'); p.face = f; p.path = keep; p.backed = true; return true; }
  if (b.b === 'S' && p.w === 'shield' && G.shield) { if (!G.shield.back) recall(p, G.shield); return false; } // fırlatırken erken basılan L
  const T = treeOf(p);
  let key = dg ? (rev ? 'b' : 'f') + b.b : open && T[p.path + b.b] ? p.path + b.b : b.b, v = T[key];
  if (!v) { key = b.b; v = T[key]; }
  if (v && v[0] === '=') { onMove('', key); key = v.slice(1); v = T[key]; }
  if (!v) return false;
  if (v[0] === 'C') return startCast(p, v.slice(1), face, key);
  if (v === '@blink') return blink(p);
  if (v[0] === '@') {
    if (v === '@guard' && p.broke) { sfx('no'); return false; }
    if (v === '@aim' && p.ammo <= 0) { sfx('dry'); say(p.x, p.y, 'boş: L ile doldur', '#ffe9c4', .8); return false; }
    if (v === '@aim') { p.sd = shotDir(p, face); if (p.sd[0]) p.face = sgn(p.sd[0]); } else if (face) p.face = face;
    if (v === '@guard') onMove('', key);
    setState(p, v.slice(1)); p.path = key; p.ct = 0; p.guardT = 0; p.rel = false; sfx(v === '@guard' ? 'raise' : v === '@aim' ? 'aim' : 'charge'); return true;
  }
  return startMove(p, v, face, key);
}

const aimN = p => Math.max(8, Math.round(22 / p.M.dolum));
function startCast(p, id, face, key) {
  if (p.lockT > 0) p.face = sgn(p.lock[0] || p.face); else if (face) p.face = face; p.cast = { id, key, t: 0, need: Math.round(MV(id).cast / p.M.dolum), uz: MOVES[id].cast >= RULES.longCast, broken: false, rest: 0 }; setState(p, 'cast'); p.path = key; sfx('charge'); return true;
}
function blink(p) {
  const back = p.back && p.back.t > 0;
  if (!back && p.cd.waB > 0) { sfx('no'); return false; }
  ghost(p, '#b98cf0', 26); ring(p.x, p.y, .9, '#b98cf0', 16);
  if (back) { p.x = p.back.x; p.y = p.back.y; p.back = null; onMove('waB', 'SS'); }
  else { p.cd.waB = MOVES.waB.cd; onMove('waB', 'S'); let dx = inp.dx, dy = inp.dy; if (!dx && !dy) dx = p.face; const l = hyp(dx, dy); p.back = { x: p.x, y: p.y, t: 60 }; p.x += dx / l * MOVES.waB.dist; p.y += dy / l * MOVES.waB.dist; if (p.s !== 'cast' && dx) p.face = sgn(dx); }
  keepIn(p); p.inv = Math.max(p.inv, 12); ring(p.x, p.y, .9, '#e7cfff', 18); sparks(p.x, p.y, 50, 12, '#d9b3ff'); sfx('blink');
  return true;
}
function ghost(p, col, life = 16) { if (life <= 14 && G.t - (p.gT ?? -9) < 3 && G.t >= p.gT) return; p.gT = G.t; fx({ k: 'ghost', x: p.x, y: p.y, life, col, snap: snapPose(p) }); }
function snapPose(p) { return { face: p.face, s: p.s, st: p.st, id: p.id, f: p.f, mv: p.mv, w: p.w, z: p.z, walk: p.walk, moving: p.moving, ammo: p.ammo, noShield: !!G.shield, cast: p.cast, full: p.full, chg: p.chg }; }

function walk(p, k, turn = true) {
  const l = hyp(inp.dx, inp.dy); p.moving = l > .1;
  if (!p.moving) return;
  const v = RULES.speed / 60 * k * p.M.hiz * (p.boost > 0 ? RULES.open.mult : 1) / Math.max(1, l);
  p.x += inp.dx * v; p.y += inp.dy * v; p.walk += k * .17 * (turn || inp.dx * p.face >= 0 ? 1 : -1);
  if (turn && inp.dx) p.face = sgn(inp.dx);
}

// ters yöne saldırı istendiyse ve dodge hâlâ bir düşmanın içinden geçiyorsa önce arkasına çık
function passing(p, b) {
  const dx = inp.dx || b.dx; if (!dx || sgn(dx) === p.face) return false;
  return foes().some(e => { const d = (e.x - p.x) * p.face; return d > -.6 && d < 2.2 && Math.abs(e.y - p.y) < 1; });
}

function updPlayer(p) {
  for (const k in p.cd) if (p.cd[k] > 0) p.cd[k]--;
  if (p.hs > 0) { p.hs--; return; }
  if (p.inv > 0) p.inv--; if (p.grace > 0) p.grace--; if (p.lockT > 0) { if (p.s === 'move' || p.s === 'cast') p.lockT = Math.max(p.lockT, LOCK); else p.lockT = Math.min(p.lockT, LOCK) - 1; }
  if (p.ct > 0 && p.s !== 'move' && --p.ct <= 0) p.path = '';
  if (p.boost > 0) p.boost--; if (p.power > 0) p.power--; if (p.mashT > 0) p.mashT--; if (p.back && --p.back.t <= 0) p.back = null;
  if (p.gRest > 0) p.gRest--; else if (p.guard < RULES.guard.max) { p.guard = Math.min(RULES.guard.max, p.guard + RULES.guard.regen / 60); if (p.guard > 30) p.broke = 0; }
  if (p.cast && p.s !== 'cast') { p.cast.rest--; if (p.cast.rest <= 0) p.cast = null; }
  if (p.kx) { p.x += p.kx; p.kx *= .75; if (Math.abs(p.kx) < .004) p.kx = 0; }
  p.moving = false; p.st++; p.age++;
  const b = inp.buf;
  // vuruş ve toparlanma sırasında basılan tuş hareketin sonuna kadar beklenir
  const keep = p.s === 'dodge' || (p.s === 'move' && p.st > p.f[0]);
  if (b && !keep && !(b.b === 'D' && p.cd.dash > 0) && --b.t < 0) inp.buf = null;

  switch (p.s) {
    case 'idle': if (!act(p)) walk(p, 1); break;
    case 'dodge': {
      const D = RULES.dodge, v = D.dist * p.M.atil / D.frames * (1.6 - 1.2 * (p.st - .5) / D.frames);
      p.x += p.dir[0] * v; p.y += p.dir[1] * v;
      if (p.st % 4 === 1) ghost(p, '#9fd8f0', 12);
      if (p.M.hayalet) for (const e of foes()) if (!p.hit.has(e) && hyp(e.x - p.x, e.y - p.y) < e.r + .7) { p.hit.add(e); hitFoe(e, { d: p.M.hayalet, stun: 16, kb: 0, kx: p.dir[0], hs: 'light' }); }
      if (p.st >= D.atk && b && b.b !== 'D' && !(p.st < 20 && passing(p, b)) && act(p)) break;
      if (p.st >= D.frames) { setState(p, 'idle'); p.grace = D.grace; }
      break;
    }
    case 'move': updMove(p); break;
    case 'charge': // Rapier hamlesi
      if (dz(p, b)) { act(p); break; }
      if (!inp.held.H) p.rel = true;
      if (inp.dx) p.face = sgn(inp.dx);
      if (p.st === 30) { sfx('ready'); ring(p.x, p.y, .8, '#ffd23e', 10, 4); }
      if (p.rel && p.st >= 10) {
        const ok = p.st >= 30 && p.st <= 38, d = [inp.dx, inp.dy], l = hyp(...d);
        p.dir = l > .3 ? [d[0] / l, d[1] / l] : [p.face, 0];
        startMove(p, ok ? 'raP' : 'raH', 0, 'H');
        if (ok) say(p.x, p.y, 'kusursuz', '#ffd23e', .8);
      }
      break;
    case 'aim':
      if (dz(p, b)) { act(p); break; }
      if (!inp.held.H) p.rel = true;
      walk(p, .4, false); // yürünür ama yön basıldığı anda kilitli
      if (p.st === aimN(p)) sfx('ready');
      if (p.rel && p.st >= aimN(p)) { p.lock = p.sd; p.lockT = LOCK; startMove(p, 'arN', 0, 'H'); }
      break;
    case 'cast': {
      const c = p.cast; if (!c) { setState(p, 'idle'); break; }
      if (dz(p, b)) { act(p); break; }
      if (b && b.b === 'S') { inp.buf = null; blink(p); }
      if (!inp.held.H) { c.rest = RULES.resume; c.broken = true; setState(p, 'idle'); break; }
      walk(p, .5, false); c.t++;
      if (c.t % 15 === 0) sfx('hum');
      if (c.t >= c.need) { p.cast = null; startMove(p, c.id, 0, c.key); p.pw = c.uz && !c.broken; spell(p, c.id); }
      break;
    }
    case 'guard':
      p.guardT++;
      if (dz(p, b)) { act(p); break; }
      if (b && b.b === 'L') { inp.buf = null; startMove(p, 'shB', inp.dx ? sgn(inp.dx) : 0, 'HL'); break; }
      if (!inp.held.H && p.guardT > 3) { setState(p, 'idle'); break; }
      walk(p, .45);
      break;
    case 'hold': holdFoe(p, b); break;
    case 'hurt': if (p.st >= p.hurtN) setState(p, 'idle'); break;
    case 'dead': break;
  }
  keepIn(p, .45);
  // bedenler iç içe geçmesin
  const thru = p.s === 'dodge' || p.z > 0 || (p.mv && (p.mv.through || p.mv.riposte || p.id === 'raR2' || p.mv.carry));
  if (!thru) for (const e of foes()) {
    if (e.s === 'held') continue;
    const dx = p.x - e.x, dy = p.y - e.y, m = .38 + e.r * .85;
    if (Math.abs(dx) < m && Math.abs(dy) < m * .7) { const push = (m - Math.abs(dx)) * (dx < 0 ? -1 : 1); if (e.K.poise || e.K.dummy || CO.gs) p.x += push * .6; else { p.x += push * .3; e.x -= push * .3; keepIn(e); } }
  }
  if (p.w === 'rapier') updOpen(p);
}

function updMove(p) {
  let m = p.mv; const hAt = m.holdAt || p.f[0];
  // ağır tutuluyorsa hazırlığın sonunda dolmayı bekle
  if (m.full && !p.fired && p.st >= hAt) {
    if (p.chg > 0 && dz(p, inp.buf)) { p.z = 0; act(p); return; }
    if (inp.held.H && p.chg < RULES.hold.max) {
      if (p.chg++ === 2) sfx('charge'); if (p.chg === holdFull(p)) { sfx('ready'); ring(p.x, p.y, .85, '#ffd23e', 12, 5); }
      if (inp.dx && !m.bolt && !m.rain && p.w !== 'bow') p.face = sgn(inp.dx); 
      p.st = hAt - 1; return;
    }
    p.fired = true;
    if (p.chg >= holdFull(p)) { p.full = true; m = p.mv = { ...m, ...m.full }; p.f = m.f; shake(2); sfx('swingBig'); }
    if (m.dash && p.chg > 3) setDash(p, m);
  }
  const [s, a, r] = p.f, st = p.st, ph = st <= s ? 0 : st <= s + a ? 1 : 2, k = st - s;
  if (p.al && alive(p.al) && st <= s + 1) { const dy = p.al.y - p.y, gap = Math.abs(p.al.x - p.x) - (m.r || m.box[1]) * .85 - p.al.r; p.y += clamp(dy, -.09, .09); if (gap > 0) p.x += p.face * Math.min(gap, .11); }
  if (m.walk) walk(p, m.walk, false);
  if (m.drift && ph === 1) walk(p, m.drift, false);
  if (m.step && st > Math.max(0, s - 3) && st <= s + a && !p.stopStep) {
    const v = m.step / (s + a - Math.max(0, s - 3)) * p.face; p.x += v;
    if (m.carry) for (const e of p.hit) if (alive(e)) { const q = v * (e.K.poise ? .5 : 1); e.x += q; keepIn(e); if (CO.gs) CO.move(e, q); }
  }
  if (m.dash && ph === 1) {
    const d = p.dashD / a, x0 = p.x, y0 = p.y;
    if (!(p.blockDash && !m.through)) { p.x += p.dir[0] * d; p.y += p.dir[1] * d; }
    keepIn(p, .45); ghost(p, m.through ? '#ffe08a' : '#e7a3b2', 12); dashHit(p, m, x0, y0);
  }
  if (m.turn && st === s + a + 1) { const e = p.last && alive(p.last) ? p.last : null; if (e) p.face = sgn(e.x - p.x); }
  if (m.jump) { const T = s + 2; if (st <= T) { const q = st / T; p.z = Math.sin(q * Math.PI) * 74; p.x += p.dir[0] * m.jump / T; p.y += p.dir[1] * m.jump / T; } else p.z = 0; if (st === s + 1) p.z = 0; }
  if ((m.slam || m.jump) && st === s + 1) { ring(p.x, p.y, m.r, '#ffe9c4', 20, 8); dust(p.x, p.y, 14); shake(p.full ? 10 : 7); sfx('slam'); }
  if (m.hop && st > s + 1 && st <= s + a + 10) { const n = a + 9, q = (st - s - 1) / n; p.x -= p.face * m.hop / n; p.z = Math.sin(q * Math.PI) * 26; } else if (m.hop) p.z = 0;
  if (p.id === 'raR2' && ph === 1 && p.tgt) {
    const side = sgn(p.sx - p.tgt.x), q = Math.min(1, st / 6); p.x = lerp(p.sx, p.tgt.x + side * (p.tgt.r + .75), q); p.y = lerp(p.sy, p.tgt.y, q); ghost(p, '#ffe08a', 12);
    if (st === 6) { hitFoe(p.tgt, { d: 20, stun: 60, kb: .2, kx: p.face, hs: 'power', force: true, melee: true }); p.open = { e: p.tgt, s: 2, cd: 0 }; p.mash = 5; p.mashT = 60; }
  }
  if (ph === 1 && (m.box || m.r) && !m.cast && !m.dash && !m.toss) melee(p, m, k);
  if (k === 1) launch(p, m);
  if (m.volley && ph === 1 && k > 1 && (k - 1) % m.volley.every === 0 && (k - 1) / m.volley.every < m.volley.n) shootBolts(p, m);
  if (m.riposte && st === s + a + 1) sfx('no');
  if (ph === 2) {
    if (dz(p, inp.buf)) { p.z = 0; act(p); return; }
    if (inp.buf && k - a >= r * .6 && !p.z) { p.ct = RULES.combo; p.s = 'idle'; if (act(p)) return; p.s = 'move'; }
  }
  if (st >= s + a + r) { p.z = 0; setState(p, 'idle'); p.pw = false; p.ct = RULES.combo; if (inp.buf) act(p); }
}

const isFar = (x, y, e) => hyp(e.x - x, e.y - y) >= RULES.far;
function pwOn(p, e, m, fromX) {
  if (p.w === 'sword') return p.pw || (!!m.heavy && e.kStun > 0);
  if (p.w === 'rapier') return takeOpen(p, e, fromX);
  if (p.w === 'bow') return isFar(p.sx, p.sy, e);
  return p.pw;
}
function melee(p, m, k) {
  const M = m.multi, i = M ? Math.floor((k - 1) / M.every) : 0;
  if (M && i !== p.mi) { p.hit.clear(); p.mi = i; if (i) sfx('swing'); }
  const end = !M || i >= M.n - 1, rc = 1 + p.M.menzil + (m.heavy ? 0 : p.M.uzun); let any = false;
  for (const e of foes()) {
    if (p.hit.has(e)) continue;
    const lx = (e.x - p.x) * p.face, ly = e.y - p.y;
    const on = m.r ? hyp(lx, ly) < m.r * rc + e.r : lx > m.box[0] - e.r && lx < m.box[1] * rc + e.r * .8 && Math.abs(ly) < m.box[2] + e.r * .5;
    if (!on) continue;
    p.hit.add(e); p.last = e; any = true;
    if (m.grab) { grab(p, e, m); return; }
    const dir = m.r ? sgn(e.x - p.x) : m.back ? -p.face : p.face, fam = m.fam && i === 0 ? m.fam : null;
    hitFoe(e, { d: m.d, stun: fam || !m.fam ? m.stun : 20, kb: end ? m.kb * (M ? 4 : 1) : m.kb * .3, kx: dir, hs: M && !end ? 'light' : m.hs, fam, pw: pwOn(p, e, m, p.sx), pierce: m.pierce, slow: m.slow, lift: m.lift, kan: m.kan, melee: true });
    if (m.stopOnHit) p.stopStep = true;
  }
  if (any && M) p.pw = false;
}
function dashHit(p, m, x0, y0) {
  const x1 = p.x + p.dir[0] * (m.through ? .3 : 1.2), y1 = p.y + p.dir[1] * (m.through ? .3 : 1.2);
  for (const e of foes()) {
    if (p.hit.has(e)) continue;
    const vx = x1 - x0, vy = y1 - y0, L = vx * vx + vy * vy || 1, q = clamp(((e.x - x0) * vx + (e.y - y0) * vy) / L, 0, 1);
    if (hyp(e.x - x0 - vx * q, e.y - y0 - vy * q) > e.r + m.box[2]) continue;
    p.hit.add(e); p.last = e; if (!m.through) p.blockDash = true;
    hitFoe(e, { d: m.d, stun: m.stun, kb: m.kb, kx: p.dir[0], ky: p.dir[1], hs: m.hs, pw: takeOpen(p, e, p.sx), kan: m.kan, melee: true });
  }
}

/* Long Sword: tut, kabzala, fırlat */
function grab(p, e, m) {
  hitFoe(e, { d: m.d, stun: 30, kb: 0, hs: 'kabza', melee: true });
  if (!alive(e)) return;
  if (e.K.poise && e.s !== 'stun') { say(e.x, e.y, 'çok ağır', '#ffe9c4', .8); return; }
  setState(p, 'hold'); p.ge = e; p.jab = 0; p.jabT = 0; e.s = 'held'; e.hb = null; if (CO.gs) CO.ev(['g', e.nid]); e.at = null; e.vx = e.vy = 0;
}
function holdFoe(p, b) {
  const e = p.ge; if (!e || !alive(e)) { p.ge = null; setState(p, 'idle'); return; }
  if (!e.K.dummy) { e.x = p.x + p.face * (e.r + .55); e.y = p.y; keepIn(e); }
  if (p.jabT > 0) p.jabT--;
  if (dz(p, b)) { drop(p); act(p); return; }
  if (b && (b.b === 'S' || b.b === 'L') && p.jab < 4 && p.jabT <= 0) { inp.buf = null; p.jab++; p.jabT = 9; p.st = 4; hitFoe(e, { d: MOVES.lsG.jab, stun: 0, kb: 0, hs: 'kabza', melee: true }); onMove('lsG', 'S+'); if (!alive(e)) { p.ge = null; setState(p, 'idle'); return; } }
  if ((b && b.b === 'H') || p.st > 26) {
    if (b && b.b === 'H') inp.buf = null;
    let dx = inp.dx, dy = inp.dy; if (!dx && !dy) dx = p.face; const l = hyp(dx, dy); if (dx) p.face = sgn(dx); p.ge = null;
    if (e.K.dummy) hitFoe(Object.assign(e, { s: 'stun', st: 20 }), { d: MOVES.lsG.d2, stun: 30, kb: 0, hs: 'heavy', melee: true });
    else { const v = e.K.poise ? .22 : .4; e.s = 'thrown'; e.st = e.K.poise ? 12 : 17; e.tx = dx / l * v; e.ty = dy / l * v; e.th = new Set([e]); if (CO.gs) { CO.ev(['t', e.nid, Math.round(e.tx * 1e3), Math.round(e.ty * 1e3)]); e.hold = G.t + 30; } }
    sfx('swingBig'); startMove(p, 'ls3', 0, ''); p.hit.add(e); p.st = 5;
  }
}
function drop(p) { const e = p.ge; p.ge = null; if (e && alive(e)) { e.s = 'stun'; e.st = 24; if (CO.gs) { CO.ev(['b', e.nid]); e.hold = G.t + 24; } } }

/* Rapier: en yakın düşmanda açık */
function updOpen(p) {
  let o = p.open;
  if (o && (!alive(o.e) || G.en.indexOf(o.e) < 0)) o = p.open = null;
  const n = nearest(p.x, p.y, 8);
  if (!n) { p.open = null; return; }
  if (!o || (n !== o.e && hyp(o.e.x - p.x, o.e.y - p.y) - hyp(n.x - p.x, n.y - p.y) > .9 && p.s !== 'move')) p.open = { e: n, s: sgn(p.x - n.x), cd: 0 };
  else if (o.cd > 0) o.cd--;
}
function takeOpen(p, e, fromX) {
  const o = p.open; if (p.w !== 'rapier' || !o || o.e !== e || o.cd > 0) return false;
  const side = sgn(fromX - e.x); if (o.s !== 2 && o.s !== side) return false;
  if (o.s === 2) o.s = -side; else { o.s = -side; o.cd = RULES.open.back; }
  p.boost = RULES.open.boost; return true;
}

/* ---------- mermiler, büyüler ---------- */
function shootBolts(p, m) {
  const B = m.bolt, d = p.sd || dirOf(p), a0 = Math.atan2(d[1], d[0]), n = B.fan || 1, v = B.v / 60;
  for (let i = 0; i < n; i++) { const g = a0 + (i - (n - 1) / 2) * (B.aci || .14); shoot({ k: 'bolt', x: p.x + p.face * .6, y: p.y, vx: Math.cos(g) * v, vy: Math.sin(g) * v, left: B.range, d: m.d, stun: m.stun, kb: m.kb, hs: m.hs, slow: m.slow, boom: B.boom, yak: m.yak && { d: m.yak.d * p.M.hasar, t: m.yak.t }, ox: p.x, oy: p.y, hit: new Set(), t: 0, r: .55 }); }
  recoil(p, m);
}
/* yerde yanan ateş: üstündekini yavaş yavaş yakar */
function fire(x, y, d, dur, wait = 0) { x = clamp(x, RM.x0 + .3, RM.x1 - .3); y = clamp(y, .3, AH - .3); zone({ k: 'ates', x, y, r: .8, t: -wait, dur, tick(z) { if (z.t > 0 && z.t % 18 === 0) for (const q of foes()) if (hyp(q.x - x, q.y - y) < .8 + q.r * .7) sting(q, d, '#ff9a4a'); }, fn() { } }); }
function launch(p, m) {
  const hx = p.x + p.face * .7;
  if (m.dalga && (p.full || !m.dalga.dolu)) groundWave(p, m.dalga.d, m.dalga.len, m.dalga.col); else if (p.M.dalga && (p.full && (m.heavy || p.w !== 'sword') || m.cast && MOVES[p.id].cast >= 20 || p.id === 'arN')) groundWave(p, p.M.dalga, 5, '#8fd6ff');
  if (m.iz) { const d = m.dash ? p.dir : [p.face, 0]; for (let i = 0; i < m.iz.n + (p.full ? 1 : 0); i++) fire(p.x + d[0] * (1.1 + i * 1.15), p.y + d[1] * (1.1 + i * 1.15), m.iz.d * p.M.hasar, m.iz.t, i * 4); }
  if (m.am) p.ammo = Math.max(0, p.ammo - m.am);
  if (m.shot === 'spark') { const d = p.sd; shoot({ k: 'spark', x: hx, y: p.y, vx: d[0] * 18 / 60, vy: d[1] * 18 / 60, left: 8, d: m.d, hit: new Set(), t: 0, r: .55 }); }
  if (m.shot === 'fan') { const d = p.sd, a0 = Math.atan2(d[1], d[0]); for (const q of [-.3, 0, .3]) shoot({ k: 'spark', x: hx, y: p.y, vx: Math.cos(a0 + q) * 16 / 60, vy: Math.sin(a0 + q) * 16 / 60, left: 4, d: m.d, hit: new Set(), t: 0, r: .55 }); }
  if (m.bolt) shootBolts(p, m);
  if (m.reload) { p.ammo = RULES.ammo; sfx('load'); ring(p.x, p.y, .8, '#ffe9c4', 14, 4); }
  if (m.beam) {
    const d = p.sd; recoil(p, m); fx({ k: 'beam', x: hx, y: p.y, dx: d[0], dy: d[1], len: m.beam, life: 14, col: '#ffe9c4', w: 8 });
    lineHit(p, d, m.beam, .5, e => hitFoe(e, { d: m.d, stun: m.stun, kb: m.kb, kx: d[0], ky: d[1], hs: 'heavy', pw: isFar(p.x, p.y, e) }));
  }
  if (m.rain) {
    const [x, y] = spot(p, RULES.drop.rain, p.sd), ox = p.x, oy = p.y, R = m.rain;
    recoil(p, m); zone({ k: 'rain', x, y, r: R.r, t: 0, dur: 22 + R.n * 8, tick(z) { if (z.t >= 22 && (z.t - 22) % 8 === 0) { sfx('hit'); dust(x, y, 3); for (const q of foes()) if (hyp(q.x - x, q.y - y) < R.r + q.r * .5) hitFoe(q, { d: m.d, stun: 14, kb: 0, hs: 'light', pw: isFar(ox, oy, q) }); } }, fn() { } });
  }
  if (m.blast) { recoil(p, m); fx({ k: 'blast', x: p.x + p.face * .8, y: p.y, dir: p.face, life: 14, col: p.full ? '#ffd23e' : '#ffb35c' }); }
  if (m.wave) fx({ k: 'blast', x: p.x + p.face * .6, y: p.y, dir: p.face, life: 16, col: '#c79bff' });
  if (m.toss) {
    const T = m.toss, d = p.sd, v = T.v / 60;
    G.shield = { mode: 'toss', line: !!T.line, kan: m.kan, stun: T.stun || 20, kb: T.kb || .25, tgt: assist(p, d, T.range), x: hx, y: p.y, z: 0, vx: d[0] * v, vy: d[1] * v, v, left: T.range, d: m.d, hits: T.hits, per: T.per, n: new Map(), pw: p.pw, back: false, near: 0, eta: 99, t: 0, last: null, wait: 0 };
    p.pw = false; sfx('toss');
  }
  if (m.orbit) { G.shield = { mode: 'orbit', x: hx, y: p.y, z: 0, vx: 0, vy: 0, v: .27, d: m.d, dur: m.orbit, t: 0, n: new Map(), pw: p.pw, back: false, near: 0, eta: 99, wait: 0 }; p.pw = false; sfx('toss'); }
}
function recoil(p, m) { p.kx = -p.face * (m.am > 1 ? .045 : .02); shake(m.am > 1 ? 4 : 2); sfx(m.am > 1 || m.blast ? 'shootBig' : 'shoot'); fx({ k: 'flash', x: p.x + p.face * .95, y: p.y, z: 58, life: 5, r: m.am > 1 ? 24 : 15 }); }
function lineHit(p, d, len, w, fn) {
  for (const e of foes()) { const dx = e.x - p.x, dy = e.y - p.y, al = dx * d[0] + dy * d[1], off = Math.abs(dx * d[1] - dy * d[0]); if (al > -.2 && al < len && off < w + e.r) fn(e); }
}
/* alana düşen saldırıların yeri: baktığın yönde sabit uzaklık */
function spot(p, dist, d = [p.face, 0]) { return [clamp(p.x + d[0] * dist, RM.x0 + .8, RM.x1 - .8), clamp(p.y + d[1] * dist, .6, AH - .6)]; }
function burst(x, y, r, o, col) {
  if (CO.on && !o.net) CO.ev(['p', Math.round(x * 100), Math.round(y * 100), Math.round(r * 10), col]);
  ring(x, y, r, col, 26, 12); sparks(x, y, 30, 22, '#ffb35c', 1.6); dust(x, y, 12); shake(o.net ? 3 : 9); sfx('boom'); if (o.net) return;
  for (const q of foes()) if (hyp(q.x - x, q.y - y) < r + q.r * .7) hitFoe(q, { hs: 'heavy', ...o, kx: sgn(q.x - x || 1), pw: typeof o.pw === 'function' ? o.pw(q) : o.pw });
}
function spell(p, id) {
  const m = MV(id);
  if (id === 'wS1') { const d = [p.face, 0]; fx({ k: 'beam', x: p.x + p.face * .6, y: p.y, dx: d[0], dy: d[1], len: 9, life: 18, col: '#ff8b3d', w: 16 }); lineHit(p, d, 9, .6, e => hitFoe(e, { d: m.d, stun: 24, kb: .6, kx: d[0], ky: d[1], hs: 'heavy' })); sfx('fire'); shake(4); }
  if (id === 'wS2') { ring(p.x, p.y, m.r, '#a8ecff', 26, 12); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; fx({ k: 'ice', x: p.x + Math.cos(a) * m.r * rnd(.5, .95), y: p.y + Math.sin(a) * m.r * rnd(.5, .95), life: rnd(26, 44), h: rnd(22, 48) }); } sfx('ice'); shake(5); for (const e of foes()) if (hyp(e.x - p.x, e.y - p.y) < m.r + e.r) hitFoe(e, { d: m.d, stun: 30, kb: .6, kx: sgn(e.x - p.x), hs: 'heavy', slow: m.slow }); }
  if (id === 'wS3') for (let i = 0; i < (m.adet || 1); i++) { const [x0, y0] = spot(p, RULES.drop.wS3), pw = p.pw, x = clamp(x0 + [0, 1.5, -1.3][i], RM.x0 + .8, RM.x1 - .8), y = clamp(y0 + [0, .9, -1][i], .6, AH - .6); zone({ k: 'meteor', x, y, r: m.r, t: -i * 11, dur: 20, pw, fn() { burst(x, y, m.r, { d: m.d, stun: 45, kb: 1.4, pw }, pw ? '#ffd23e' : '#ff8b3d'); shake(15); sfx('meteor'); } }); sfx('fall'); }
  if (id === 'wS4') {
    const [x, y] = spot(p, RULES.drop.wS4);
    zone({ k: 'hole', x, y, r: m.r, t: 0, dur: 58, tick() { if (!CO.gs) for (const q of foes()) { const dx = x - q.x, dy = y - q.y, r = hyp(dx, dy); if (r < 4 && r > .3) { const f = q.K.dummy ? 0 : q.K.poise ? .012 : .045; q.x += dx / r * f * 2.2; q.y += dy / r * f * 2.2; } } }, fn() { burst(x, y, m.r, { d: m.d, stun: 40, kb: .8 }, '#c79bff'); } }); sfx('fall');
  }
  if (id === 'wS5') {
    const pw = p.pw, seen = new Map(); let from = { x: p.x + p.face * .6, y: p.y }, n = 0;
    const hop = () => { // ilk vuruş yalnızca önündekine; kimse yoksa boşa çakar, sonraki sıçramalar yakındakilere
      const e = nearest(from.x, from.y, n ? 5 : 7, q => q === from.e && foes().length > 1 || (seen.get(q) || 0) >= 3 || (!n && ((q.x - p.x) * p.face < 0 || Math.abs(q.y - p.y) > .7 + Math.abs(q.x - p.x) * .5)));
      if (!e) { if (!n) { fx({ k: 'bolt', x: from.x, y: from.y, x2: from.x + p.face * 6, y2: from.y, life: 14, col: pw ? '#ffd23e' : '#bfe9ff', seed: rnd(0, 99) }); sfx('zap'); } return; } seen.set(e, (seen.get(e) || 0) + 1); fx({ k: 'bolt', x: from.x, y: from.y, x2: e.x, y2: e.y, life: 14, col: pw ? '#ffd23e' : '#bfe9ff', seed: rnd(0, 99) }); hitFoe(e, { d: m.d, stun: 26, kb: .1, hs: 'heavy', pw }); sfx('zap'); from = { x: e.x, y: e.y, e }; if (++n < m.chain) G.zones.push({ k: 'none', x: 0, y: 0, r: 0, t: 0, dur: 6, fn: hop }); };
    hop();
  }
  if (id === 'wS6') { const x = p.x, y = p.y; zone({ k: 'trap', x, y, r: m.r, t: 0, dur: 720, tick(z) { if (z.t > 14 && foes().some(q => hyp(q.x - x, q.y - y) < q.r + .45)) z.t = z.dur - 1; }, fn() { burst(x, y, m.r, { d: m.d, stun: 45, kb: .8 }, '#c79bff'); } }); sfx('rune'); }
}

function updShots() {
  const p = G.p;
  for (const s of G.sh) {
    s.t++; s.x += s.vx; s.y += s.vy; s.left -= hyp(s.vx, s.vy);
    if (s.vis) { if (s.k !== 'dalga') for (const e of foes()) if (Math.abs(s.x - e.x) < s.r + e.r && Math.abs(s.y - e.y) < s.r + e.r * .6) s.left = 0; }
    else if (s.own) {
      if (!s.evaded && Math.abs(s.x - p.x) < .42 && Math.abs(s.y - p.y) < .42) {
        const r = hitPlayer(s.own, s.d, { shot: true });
        if (r === 'dodged') s.evaded = true;
        else if (r === 'perfect') { const o = s.own, tx = alive(o) ? o.x - s.x : -s.vx, ty = alive(o) ? o.y - s.y : 0, l = hyp(tx, ty) || 1; Object.assign(s, { own: null, k: 'bolt', vx: tx / l * .3, vy: ty / l * .3, left: 14, d: s.d * 2, stun: 45, kb: .8, hs: 'heavy', hit: new Set(), r: .45, back: true }); }
        else if (r !== 'none') s.left = 0;
      }
    } else for (const e of foes()) {
      if (s.hit.has(e) || Math.abs(s.x - e.x) > s.r + e.r || Math.abs(s.y - e.y) > s.r + e.r * .6) continue;
      s.hit.add(e); const l = hyp(s.vx, s.vy) || 1, kx = s.vx / l, ky = s.vy / l;
      if (s.k === 'dalga') { hitFoe(e, { d: s.d, stun: s.stun, kb: s.kb, kx, ky, hs: 'light' }); continue; }
      if (s.k === 'spark') hitFoe(e, { d: s.d, stun: 16, kb: .3, kx, ky, hs: 'light', shot: true });
      if (s.k === 'bolt' && !s.boom) hitFoe(e, { d: s.d, stun: s.stun, kb: s.kb, kx, ky, hs: s.hs, slow: s.slow, pw: !s.back && isFar(s.ox, s.oy, e), force: s.back, shot: true });
      s.left = 0; break;
    }
    if (s.x < RM.x0 - .5 || s.x > RM.x1 + .5 || s.y < -.5 || s.y > AH + .5) s.left = 0;
    if (s.boom && s.left <= 0 && !s.vis) burst(clamp(s.x, 0, AW), clamp(s.y, 0, AH), s.boom, { d: s.d, stun: s.stun, kb: s.kb, pw: q => isFar(s.ox, s.oy, q) }, '#ffb35c'); if (s.yak && s.left <= 0 && s.boom && !s.vis) for (const [a, b] of [[0, 0], [-.9, .3], [.9, .2], [.1, -.7]]) fire(s.x + a, s.y + b, s.yak.d, s.yak.t, hyp(a, b) * 6);
    if (s.k === 'spark' && s.t % 2 === 0) fx({ k: 'mote', x: s.x, y: s.y, z: 58, life: 12, col: '#d9b3ff' });
    if (s.boom && s.t % 2 === 0) fx({ k: 'mote', x: s.x, y: s.y, z: 58, life: 14, col: '#ff9a4a' });
  }
  G.sh = G.sh.filter(s => s.left > 0);
  if (G.shield) updShield(p, G.shield);
  if (p.holdT > 0 && --p.holdT === 0 && inp.held.H && !G.shield && !p.broke && (p.s === 'idle' || (p.s === 'move' && p.st > p.f[0] + p.f[1]))) { setState(p, 'guard'); p.guardT = 99; } // yakalarken basılı tutarsan sipere geçer
}
function recall(p, s) { s.mode = 'toss'; s.back = true; s.wait = 0; s.tgt = null; s.sweep = new Set(); s.v = RULES.recall.v; sfx('toss'); onMove('', 'geri'); }
/* Oto target: yalnızca kalkan fırlatmalarında. Bastığın yönün biraz yanındaki düşmanı bulur, arkana ya da başka yöne dönmez */
function assist(p, d, range) {
  let b = null, bs = 9; for (const e of foes()) { const dx = e.x - p.x, dy = e.y - p.y, l = hyp(dx, dy); if (l > range + e.r || l < .2) continue; const a = Math.acos(clamp((dx * d[0] + dy * d[1]) / l, -1, 1)) * 180 / Math.PI; if (a > RULES.assist) continue; const q = a / RULES.assist + l / range; if (q < bs) { bs = q; b = e; } }
  return b;
}
/* kalkan ele geçti: good ise halka altınken yakalandı, sıradaki saldırı güçlü */
function caught(p, s, good) {
  G.shield = null; if (s.line) p.cd.shK = MOVES.shK.cdIn;
  if (good) { p.power = RULES.held; G.stats.perfect++; ring(p.x, p.y, 1.1, '#ffd23e', 18); sparks(s.x, s.y, 58, 12, '#ffd23e'); say(p.x, p.y, 'yakaladın!', '#ffd23e'); sfx('perfect'); onMove('', 'tut'); p.holdT = 12; }
  else { sfx('catch'); if (inp.held.H) p.holdT = 1; }
}
function updShield(p, s) {
  const C = RULES.catch; s.t++;
  if (s.t % 2 === 0) fx({ k: 'mote', x: s.x, y: s.y, z: 56, life: 10, col: s.pw ? '#ffd23e' : '#9fe5dc' });
  if (s.mode === 'orbit') {
    const a = s.t * .15 * p.face, R = Math.min(1.95, .5 + s.t * .12); s.x = p.x + Math.cos(a) * R; s.y = p.y + Math.sin(a) * R * .8;
    for (const e of foes()) if (hyp(e.x - s.x, e.y - s.y) < e.r + .5 && s.t - (s.n.get(e) || -99) > 20) { s.n.set(e, s.t); hitFoe(e, { d: s.d, stun: 18, kb: .45, kx: sgn(e.x - p.x), hs: 'light', pw: s.pw }); s.pw = false; sfx('clang'); }
    if (s.t >= s.dur) { s.mode = 'toss'; s.back = true; }
    return;
  }
  if (s.back) { // dönüş: önce kendi hızıyla gelir, son bölümü nereden gelirse gelsin hep aynı sürede alır
    if (s.wait > 0) { s.wait--; return; }
    if (!s.near) {
      const dx = p.x - s.x, dy = p.y - s.y, l = hyp(dx, dy) || 1, v = Math.max(s.v, .26); s.vx = dx / l * v; s.vy = dy / l * v; s.eta = 99;
      if (l > C.near) { s.x += s.vx; s.y += s.vy; } else { s.near = C.frames; s.ox = -dx; s.oy = -dy; }
    }
    if (s.near) { // oyuncuya bağlı ilerler: kaçmak ya da üstüne koşmak süreyi değiştirmez
      s.near--; const u = s.near / C.frames; s.x = p.x + s.ox * u * u; s.y = p.y + s.oy * u * u; s.z = Math.sin(u * Math.PI) * 20; s.eta = s.near;
      if (s.near === C.win) { sfx('tick'); fx({ k: 'flash', x: s.x, y: s.y, z: 60 + s.z, life: 7, r: 16 }); }
    }
    if (s.sweep) for (const e of foes()) if (!s.sweep.has(e) && hyp(e.x - s.x, e.y - s.y) < e.r + .5) { s.sweep.add(e); hitFoe(e, { d: RULES.recall.d, stun: 22, kb: .3, kx: sgn(s.vx), hs: 'light' }); sfx('clang'); }
    if (s.near === 0 && s.eta === 0) caught(p, s, false);
    return;
  }
  if (s.wait > 0) { s.wait--; return; }
  if (s.tgt) { // hedefe doğru yumuşak kıvrıl
    const dx = s.tgt.x - s.x, dy = s.tgt.y - s.y; if (!alive(s.tgt) || s.n.has(s.tgt) || dx * s.vx + dy * s.vy <= 0) s.tgt = null;
    else { const a = Math.atan2(s.vy, s.vx), q = Math.atan2(Math.sin(Math.atan2(dy, dx) - a), Math.cos(Math.atan2(dy, dx) - a)), b = a + clamp(q, -.08, .08), v = hyp(s.vx, s.vy); s.vx = Math.cos(b) * v; s.vy = Math.sin(b) * v; }
  }
  s.x += s.vx; s.y += s.vy; s.left -= hyp(s.vx, s.vy);
  const back = () => { s.back = true; s.tgt = null; if (s.line) s.sweep = new Set(); };
  for (const e of foes()) {
    if (e === s.last || (s.line && s.n.has(e)) || hyp(e.x - s.x, (e.y - s.y) * 1.2) > e.r + .5) continue;
    const l = hyp(s.vx, s.vy) || 1; hitFoe(e, { d: s.d, stun: s.stun, kb: s.kb, kx: s.vx / l, hs: 'light', pw: s.pw, kan: s.kan, shot: true }); sfx('clang'); s.n.set(e, (s.n.get(e) || 0) + 1);
    if (s.line) continue; // düz fırlatma: durmaz, herkesin içinden geçer
    s.pw = false; s.hits--; s.last = e;
    const nx = s.hits > 0 ? nearest(s.x, s.y, 7, q => q === e || (s.n.get(q) || 0) >= s.per) : null;
    if (nx) { const dx = nx.x - s.x, dy = nx.y - s.y, d = hyp(dx, dy) || 1; s.vx = dx / d * s.v; s.vy = dy / d * s.v; s.left = 8; } else back();
    return;
  }
  const wall = s.x < RM.x0 || s.x > RM.x1; if (wall || s.left <= 0 || s.y < 0 || s.y > AH) { if (wall) { sfx('clang'); sparks(clamp(s.x, RM.x0, RM.x1), s.y, 56, 6, '#fff'); } else if (s.line) s.wait = 8; back(); }
}

/* ---------- düşmanlar ---------- */
function spawnFoe(kind, x, y, delay = 0, q = {}) { // q: { hp, d: çarpanlar, elit }
  const K = FOES[kind];
  const e = { kind, K, x, y, r: K.r * (q.elit ? 1.12 : 1), hp: Math.round(K.hp * (q.hp || 1)), mx: Math.round(K.hp * (q.hp || 1)), dm: q.d || 1, elit: !!q.elit, kan: null, face: sgn(G.p.x - x), s: 'spawn', st: -delay, at: null, hs: 0, vx: 0, vy: 0, kx: 0, ky: 0, cd: rnd(30, 70), cd2: 120, flash: 0, slow: 0, acc: 0, kn: 0, knT: 0, kImm: 0, kStun: 0, side: x > G.p.x ? 1 : -1, walk: rnd(0, 6), moving: false, hurtT: 0, seed: rnd(0, 9), count: 0 };
  G.en.push(e); return e;
}
const busy = () => G.en.filter(e => alive(e) && e.at).length;
/* saldırı sırası: yakıncılar ve okçular ayrı sayılır, kalabalıkta bir kişi daha girebilir */
function turn(e) { let n = 0, on = 0; const far = e.kind === 'archer'; for (const q of G.en) if (alive(q) && (q.kind === 'archer') === far && (!mates.length || q.tp === e.tp)) { n++; if (q.at) on++; } return on < (far ? (n > 2 ? 2 : 1) : n > 6 && G.mode === 'oda' ? 4 : n > 4 ? 3 : 2); }
/* bekleyen Yağmacılar oyuncunun iki yanında yelpaze gibi dizilir */
const FAN = [0, 1.8, -1.8, 3.3, -3.3, .9, -.9]; function slot(e) { let k = 0; for (const q of G.en) { if (q === e) break; if (q.kind === 'raider' && alive(q) && q.side === e.side && (!mates.length || q.tp === e.tp)) k++; } return [2.9 + Math.floor(k / 3) * .9 - Math.abs(FAN[k % 7]) * .3, FAN[k % 7]]; }
function attack(e, id) { const A = e.K.atk[id], u = e.rage ? .82 : e.elit ? .9 : 1; e.at = u < 1 ? { ...A, f: [Math.round(A.f[0] * u), A.f[1], Math.round(A.f[2] * u)], lock: Math.round(A.lock * u) } : A; e.aid = id; e.hits = 0; e.tg = null; e.s = 'atk'; e.st = 0; e.done = false; e.vx = e.vy = 0; e.aim = null; G.gap = G.en.length > 4 ? 15 : 22; if (e.at.f[0] > 10) sfx('warn'); }
function go(e, tx, ty, k = 1) {
  const dx = tx - e.x, dy = ty - e.y, d = hyp(dx, dy), v = d > .12 ? Math.min(e.K.sp / 60 * k, d) : 0;
  e.vx = lerp(e.vx, d ? dx / d * v : 0, .16); e.vy = lerp(e.vy, d ? dy / d * v : 0, .16);
}
function think(e) {
  const p = tgt(e), dx = p.x - e.x, dy = p.y - e.y, ax = Math.abs(dx), ay = Math.abs(dy), d = hyp(dx, dy);
  if (p.s === 'dead' || G.phase === 'bitti') { go(e, e.x, e.y); return; }
  if (e.kind !== 'dummy') e.face = sgn(dx || 1);
  const can = e.cd <= 0 && G.gap <= 0 && G.phase === 'fight' && turn(e);
  if (e.kind === 'raider') {
    if (G.t % 70 === Math.floor(e.seed * 7) % 70) { const o = G.en.filter(q => q !== e && q.kind === 'raider' && alive(q)); const r = o.filter(q => q.side > 0).length, l = o.length - r; e.side = r === l ? -p.face : r < l ? 1 : -1; }
    if (can && ax < 1.9 && ax > .4 && ay < .55) return attack(e, 'cut');
    const want = e.cd <= 25 && turn(e), [sr, sy] = slot(e), R = want ? 1.35 : sr; let ty = want ? p.y : p.y + sy, tx = p.x + e.side * R;
    if (sgn(e.x - p.x) !== e.side && ax < 2.4 && ay < 1.3) { ty = p.y + (dy > 0 ? -1.7 : 1.7); if (ty < .4 || ty > AH - .4) ty = p.y - (ty - p.y); }
    go(e, tx, clamp(ty, .4, AH - .4), want ? 1 : .65);
  } else if (e.kind === 'guard') {
    if (can && ax < 2.7 && ay < .85) return attack(e, 'axe');
    if (can && e.cd2 <= 0 && d > 3.8 && d < 9.5 && ay < .9) { e.cd2 = 330; return attack(e, 'rush'); }
    go(e, p.x - sgn(dx) * 1.9, p.y);
  } else if (e.kind === 'archer') {
    if (d < 2.1 && e.cd2 <= 0) { e.cd2 = 180; let hx = -sgn(dx); if (e.x + hx * 3.6 < RM.x0 + .6 || e.x + hx * 3.6 > RM.x1 - .6) hx = -hx; e.s = 'hop'; e.st = 0; e.vx = hx * 3.8 / 20; e.vy = clamp((AH / 2 - e.y) * .02, -.05, .05); sfx('dodge'); dust(e.x, e.y); return; }
    if (can && d > 2.4 && d < 12) { e.count++; return attack(e, e.count % 3 === 0 ? 'volley' : 'arrow'); }
    const want = 7; let tx = e.x, ty = e.y + Math.sin(G.t / 60 + e.seed) * .6;
    if (d < want - .7) { tx = e.x - sgn(dx) * 2; if (tx < RM.x0 + 1 || tx > RM.x1 - 1) { tx = p.x + sgn(dx) * 6; ty = p.y + (e.y > AH / 2 ? -3 : 3); } } else if (d > want + 1) tx = p.x - sgn(dx) * want;
    go(e, tx, clamp(ty, .5, AH - .5));
  } else if (e.kind === 'reis') thinkBoss(e, d, dx, dy, ax, ay);
  else if (CFG.dummyHits && e.cd <= 0 && d < 4 && busy() < 1) attack(e, 'swing');
}
function updFoe(e) {
  if (CO.gs) return CO.puppet(e);
  if (e.flash > 0) e.flash--; if (e.hurtT > 0) e.hurtT--;
  if (e.hs > 0) { e.hs--; return; }
  if (e.kx || e.ky) { e.x += e.kx; e.y += e.ky; e.kx *= .75; e.ky *= .75; if (hyp(e.kx, e.ky) < .004) e.kx = e.ky = 0; keepIn(e); }
  if (e.kan && alive(e) && ++e.kan.t % 28 === 0) { const q = e.kan; if (--q.n <= 0) e.kan = null; sting(e, q.d, '#ff6a5a', q.by ? 2 : 1); fx({ k: 'mote', x: e.x + rnd(-.2, .2), y: e.y, z: rnd(40, 70), life: 14, col: '#d3453e' }); if (!alive(e)) return; }
  if (e.knT > 0) e.knT--; if (e.kImm > 0) e.kImm--; if (e.kStun > 0) e.kStun--;
  if (e.slow > 0) { e.slow--; e.acc += .55; if (e.acc < 1) return; e.acc -= 1; }
  if (e.cd > 0) e.cd--; if (e.cd2 > 0) e.cd2--;
  if (e.K.dummy && e.hurtT <= 0 && e.hp < e.mx) e.hp = Math.min(e.mx, e.hp + 4);
  e.moving = false;
  switch (e.s) {
    case 'spawn': if (++e.st === 1) { dust(e.x, e.y, 6); } if (e.st >= 34) { e.s = 'walk'; e.st = 0; } return;
    case 'dead': e.st++; e.x += e.vx; e.vx *= .9; keepIn(e); return;
    case 'walk': think(e); e.x += e.vx; e.y += e.vy; e.moving = hyp(e.vx, e.vy) > .012; e.walk += hyp(e.vx, e.vy) * 2.6; break;
    case 'stun': if (e.lift > 0) { e.lift--; e.z = Math.sin(e.lift / 30 * Math.PI) * 52; } else e.z = 0; if (--e.st <= 0) { e.s = 'walk'; e.st = 0; e.z = 0; } break;
    case 'held': if (e.hb) CO.held(e); return;
    case 'hop': e.st++; e.x += e.vx; e.y += e.vy; e.z = Math.sin(Math.min(1, e.st / 20) * Math.PI) * 30; if (e.st >= 20) { e.z = 0; e.s = 'walk'; e.vx = e.vy = 0; } break;
    case 'thrown':
      e.x += e.tx; e.y += e.ty; e.z = 26; if (e.st % 2) fx({ k: 'dust', x: e.x, y: e.y, z: 20, vx: 0, vz: 0, r: 8, life: 12 });
      for (const o of foes()) if (!e.th.has(o) && hyp(o.x - e.x, o.y - e.y) < o.r + e.r + .25) { e.th.add(o); hitFoe(o, { d: MOVES.lsG.d2, stun: 45, kb: 1, kx: sgn(e.tx || 1), hs: 'heavy' }); }
      if (keepIn(e) || --e.st <= 0) { const wall = e.st > 0; e.z = 0; e.s = 'stun'; e.st = wall ? 55 : 30; if (wall) { shake(6); sfx('slam'); dust(e.x, e.y, 8); } }
      return;
    case 'atk': (e.at.ozel ? updBoss : updAtk)(e); break;
  }
  keepIn(e);
}
function updAtk(e) {
  const p = tgt(e), me = G.p, A = e.at, [w, a, r] = A.f, st = ++e.st;
  if (st <= w) {
    if (st < A.lock) { if (!e.K.dummy) e.face = sgn(p.x - e.x || e.face); if (A.box && !A.dash && !e.K.dummy) e.y += clamp(p.y - e.y, -.012, .012); if (A.arrows) e.aim = Math.atan2(p.y - e.y, p.x - e.x); }
    if (st === w - 9) sfx('tick'); if (e.kind === 'reis' && st === Math.max(1, w - 12)) { fx({ k: 'flash', x: e.x + e.face * .3, y: e.y, z: 170, life: 9, r: 20 }); }
    return;
  }
  if (st <= w + a) {
    if (st === w + 1) sfx(A.arrows ? 'twang' : 'foe');
    if (A.step) e.x += e.face * A.step / a;
    if (A.dash) { e.x += e.face * A.dash / a; if (st % 3 === 0) dust(e.x - e.face * .4, e.y, 2); if (keepIn(e, .7)) { e.at = null; e.s = 'stun'; e.st = 90; e.cd = 40; shake(9); sfx('slam'); dust(e.x, e.y, 14); say(e.x, e.y, 'duvara çarptı', '#ffe9c4', .85); return; } }
    if (A.arrows) { if (st === w + 1) for (const q of A.arrows) { const g = e.aim + q; G.sh.push({ k: 'arrow', own: e, x: e.x + Math.cos(g) * .6, y: e.y + Math.sin(g) * .6, vx: Math.cos(g) * A.v / 60, vy: Math.sin(g) * A.v / 60, left: 22, d: A.d * e.dm, t: 0 }); } }
    else if (!e.done) {
      const lx = (me.x - e.x) * e.face, ly = me.y - e.y;
      if (lx > A.box[0] - .35 && lx < A.box[1] + .35 && Math.abs(ly) < A.box[2] + .22) { const res = hitPlayer(e, A.d * e.dm); if (res !== 'none') e.done = true; }
    }
    return;
  }
  if (st >= w + a + r) {
    if (A.next && e.hp > 0) { attack(e, A.next); G.gap = Math.max(G.gap, 10); return; }
    e.at = null; e.s = 'walk'; e.st = 0; if (e.kind === 'reis') { e.last = e.aid; e.cd = e.rage ? rnd(16, 34) : rnd(34, 58); return; } e.cd = e.kind === 'raider' ? rnd(60, 120) : e.kind === 'guard' ? rnd(35, 60) : e.kind === 'archer' ? rnd(45, 80) : 70;
  }
}
function separate() {
  const a = foes();
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) {
    const p = a[i], q = a[j]; if (p.s === 'thrown' || q.s === 'thrown') continue;
    const dx = q.x - p.x, dy = q.y - p.y, m = p.r + q.r + (p.K.boss || q.K.boss ? .1 : .32), d = hyp(dx, dy * 1.3) || .01;
    if (d < m) { const k = (m - d) / d * .25, wp = p.K.poise || p.K.dummy ? .2 : 1, wq = q.K.poise || q.K.dummy ? .2 : 1; p.x -= dx * k * wp; p.y -= dy * k * wp; q.x += dx * k * wq; q.y += dy * k * wq; keepIn(p); keepIn(q); }
  }
}

/* ---------- Yağmacı Reisi ---------- */
function thinkBoss(e, d, dx, dy, ax, ay) {
  const q = e.hp / e.mx; if (e.call > 0) e.call--; if (e.jump > 0) e.jump--; if (e.spinCd > 0) e.spinCd--;
  if (!e.rage && q < .5) { e.rage = true; e.cd = 0; attack(e, 'kukre'); say(e.x, e.y, 'ÖFKELENDİ', '#ff7a5a', 1.3); return; }
  if (G.phase !== 'fight') return go(e, e.x, e.y);
  if ((e.calls | 0) < 3 && q < [.78, .5, .24][e.calls | 0] && !(e.call > 0)) { e.calls = (e.calls | 0) + 1; e.call = 240; return attack(e, 'cagir'); }
  if (e.cd <= 0) {
    if (ax > .3 && ax < 3 && ay < 1.15) { const z = rnd(0, 1); if (e.rage && !(e.spinCd > 0) && z < .4) { e.spinCd = 420; return attack(e, 'firtina'); } return attack(e, z < .62 || e.last === 'cak' ? 'pala' : 'cak'); }
    if (!(e.jump > 0) && d > 3.4 && d < 9) { e.jump = e.rage ? 200 : 300; return attack(e, 'atla'); }
    if (e.cd2 <= 0 && d > 4.5 && ay < 1.6) { e.cd2 = e.rage ? 260 : 380; return attack(e, 'boga'); }
  }
  const p = tgt(e); go(e, p.x - sgn(dx) * 2, p.y, e.rage ? 1.35 : 1);
}
function updBoss(e) { // kendine özgü saldırıları: sıçrayıp çakılma, fırtına, çağrı, kükreme
  const p = tgt(e), me = G.p, A = e.at, [w, a, r] = A.f, st = ++e.st, k = st - w;
  if (st <= w && !A.leap) { if (st < A.lock) e.face = sgn(p.x - e.x || e.face); if (st === w - 9) sfx('tick'); }
  if (A.leap) { // hazırlanır, oyuncunun durduğu yeri seçer, havadan oraya iner
    const t0 = A.lock; if (st < t0) e.face = sgn(p.x - e.x || e.face);
    if (st === t0) { e.tg = [clamp(p.x, RM.x0 + 1.2, RM.x1 - 1.2), clamp(p.y, .8, AH - .8)]; e.fr = [e.x, e.y]; sfx('dodge'); dust(e.x, e.y, 12); G.zones.push({ k: 'golge', e, x: e.tg[0], y: e.tg[1], r: A.r, t: 0, dur: w - t0, fn() { } }); }
    if (st > t0 && st <= w) { const q = (st - t0) / (w - t0); e.x = lerp(e.fr[0], e.tg[0], q); e.y = lerp(e.fr[1], e.tg[1], q); e.z = Math.sin(q * Math.PI) * 190; }
    if (st === w) e.z = 0;
  }
  if (k === 1 && A.r && !A.spin) {
    ring(e.x, e.y, A.r, '#ffb08a', 22, 12); dust(e.x, e.y, 16); shake(14); sfx('meteor'); if (hyp(me.x - e.x, me.y - e.y) < A.r + .3) hitPlayer(e, A.d * e.dm);
    if (A.sok) { const x = e.x, y = e.y, R = e.rage ? A.sok + 1.6 : A.sok, d = A.d * .55 * e.dm; G.zones.push({ k: 'sok', x, y, r: A.r, t: 0, dur: 46, R, r0: A.r, tick(z) { z.r = lerp(z.r0, z.R, z.t / z.dur); if (!z.hit && Math.abs(hyp(me.x - x, (me.y - y)) - z.r) < .42) { const q = hitPlayer(e, d, { shot: true }); if (q !== 'none') z.hit = true; } }, fn() { } }); }
  }
  if (A.spin && k > 0 && k <= a) { const dx = p.x - e.x, dy = p.y - e.y, l = hyp(dx, dy) || 1, v = A.spin / 60; if (l > .5) { e.x += dx / l * v; e.y += dy / l * v; } if (k % A.every === 1) { sfx('swingBig'); if (hyp(me.x - e.x, me.y - e.y) < A.r + .3) hitPlayer(e, A.d * e.dm); } if (k % 5 === 0) dust(e.x, e.y, 2); }
  if (A.cagir && k === 1) { sfx('warn'); sfx('roar'); shake(8); ring(e.x, e.y, 3.4, '#ffcf4a', 30, 8); say(e.x, e.y, 'YAĞMACILAR!', '#ffcf4a', 1.1); G.call && !CO.gs && G.call(e); }
  if (A.kukre && k === 1) { sfx('roar'); shake(16); ring(e.x, e.y, 4.5, '#ff6a4d', 34, 14); if (hyp(me.x - e.x, me.y - e.y) < 4.5) { me.kx = sgn(me.x - e.x || 1) * .5; } }
  if (st >= w + a + r) { e.last = e.aid; e.at = null; e.s = 'walk'; e.st = 0; e.z = 0; e.cd = e.rage ? rnd(18, 36) : rnd(34, 60); }
}

/* ---------- akış ---------- */
function setPhase(ph) { G.phase = ph; G.phT = 0; onPhase(ph); }
function begin(mode, wave = 0) {
  Object.assign(RM, { x0: 0, x1: AW, y0: 0, y1: AH }); G.trees = G.vm = null; G.items = []; G.doors = []; G.prize = null;
  const w = G.p ? G.p.w : 'sword', hp = G.p ? G.p.hp : RULES.hp;
  const keep = mode === 'wave' && wave > 0 && G.phase === 'clear';
  G.mode = mode; G.wave = wave; G.en = []; G.sh = []; G.fx = []; G.num = []; G.zones = []; G.shield = null; G.gap = 0; G.shake = 0; G.paused = false;
  G.p = newPlayer(w); if (keep) G.p.hp = Math.min(RULES.hp, hp + RULES.waveHeal);
  if (!keep || !G.stats) G.stats = newStats();
  inp.buf = null;
  if (mode === 'train') { spawnFoe('dummy', 19, 8); spawnFoe('dummy', 22.6, 6); spawnFoe('dummy', 22.2, 10.4); setPhase('fight'); return; }
  G.list = waveFoes(wave, CFG.crowd); const n = G.list.length, p = G.p;
  G.list.forEach((k, i) => { const a = (i + .5) / n * 2 * Math.PI + .35, far = k === 'archer' ? 10 : 7 + i % 3 * 1.3; spawnFoe(k, clamp(p.x + Math.cos(a) * far, 1.2, AW - 1.2), clamp(p.y + Math.sin(a) * 5.4, .8, AH - .8), 20 + i * 7); });
  setPhase('intro');
}
function setWeapon(w, quiet) {
  const p = G.p; if (!p || p.w === w || p.s === 'dead') return;
  if (p.ge) drop(p); p.w = w; p.lockT = 0; G.shield = null; p.cast = null; p.open = null; p.power = 0; p.ammo = RULES.ammo; p.pw = false; p.z = 0; p.back = null;
  if (p.s !== 'hurt') setState(p, 'idle'); p.path = ''; p.ct = 0; if (quiet) return; sfx('raise'); ring(p.x, p.y, .8, WEAPONS[w].col, 14, 4);
}
function step() {
  G.t++; G.phT++; if (G.gap > 0) G.gap -= 1 + mates.length * .6; if (CO.on) CO.step();
  if (G.mode !== 'menu') {
    if (G.phase === 'fight') G.stats.t++; loopStep();
    updPlayer(G.p); for (const e of G.en) updFoe(e); if (!CO.gs) separate(); updShots();
    { const Z = G.zones; G.zones = []; for (const z of Z) { z.t++; if (z.tick) z.tick(z); if (z.t >= z.dur) z.fn(); else G.zones.push(z); } }
    G.en = G.en.filter(e => !(e.s === 'dead' && e.st > 50));
    if (G.mode === 'wave') {
      if (G.phase === 'intro' && G.phT > 80) setPhase('fight');
      if (G.phase === 'fight' && !G.en.some(e => e.s !== 'dead')) setPhase(G.wave < WAVES.length - 1 ? 'clear' : 'win');
      if (G.phase === 'clear' && G.phT > 110) begin('wave', G.wave + 1);
      if (G.phase === 'dead' && G.phT > 130) begin('wave', G.wave);
    }
  }
  for (const f of G.fx) { f.t++; if (f.vx) f.x += f.vx / 60; if (f.vz !== undefined) { f.z -= f.vz * 1.6; if (f.k === 'spark' || f.k === 'damla') f.vz += .28; } }
  G.fx = G.fx.filter(f => f.t < f.life);
  for (const n of G.num) n.t++; G.num = G.num.filter(n => n.t < 48);
  G.shake *= .86;
}
