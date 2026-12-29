'use strict';
/* Döngünün kuralları: kayıt, güçlenme, oda akışı, dalgalar, ganimet. Ekranlar koy.js içinde. */
const PKEY = 'savas-prototipi-koy';
const newProfile = () => ({ v: 1, lv: 1, xp: 0, pts: 0, st: { can: 0, guc: 0, day: 0, cev: 0 }, us: Object.fromEntries(WKEYS.map(k => [k, 0])), mat: Object.fromEntries(Object.keys(MATS).map(k => [k, 0])), own: ['uzun'], eq: 'uzun', edge: 0, adv: 1, best: ADVENTURES.map(() => 0), runs: 0, kills: 0, wins: 0, seen: {} });
let PF = newProfile(), RUN = null;
const num = (v, a = 0, b = 1e6) => typeof v === 'number' && isFinite(v) ? clamp(Math.floor(v), a, b) : a;
function loadProfile(d) {
  const o = newProfile(); if (d && typeof d === 'object') {
    o.lv = num(d.lv, 1, 99); o.xp = num(d.xp); o.pts = num(d.pts, 0, 999); for (const w in o.us) o.us[w] = num(d.us?.[w]); if (!d.us) o.us.sword = num(d.ms); o.edge = num(d.edge, 0, EDGE.max); o.adv = num(d.adv, 1, ADVENTURES.length); for (const k of ['runs', 'kills', 'wins']) o[k] = num(d[k]);
    for (const k in o.st) o.st[k] = num(d.st?.[k], 0, 99); for (const k in o.mat) o.mat[k] = num(d.mat?.[k], 0, 9999); o.best = ADVENTURES.map((_, i) => num(d.best?.[i], 0, 99));
    if (Array.isArray(d.own)) o.own = [...new Set(['uzun', ...d.own.filter(k => FORMS[k])])]; if (o.own.includes(d.eq)) o.eq = d.eq; if (d.seen && typeof d.seen === 'object') for (const k in d.seen) if (d.seen[k]) o.seen[k] = 1;
  } PF = o;
}
try { loadProfile(JSON.parse(localStorage.getItem(PKEY))); } catch (e) { }
const saveProfile = () => { try { localStorage.setItem(PKEY, JSON.stringify(PF)); } catch (e) { } };

/* ---------- güçlenme ---------- */
const wpn = () => FORMS[PF.eq].w; // maceradaki silah: kuşanılan formun silahı
const weaponOpen = w => PF.runs >= ACILIS[w];
const mastery = (x = PF.us[wpn()]) => { let l = 1; for (let i = 2; i < MASTERY.length; i++) if (x >= MASTERY[i]) l = i; return l; };
const comboOpen = (node, w = wpn()) => BASIC[w].includes(node) || UNLOCKS[w].some(u => mastery(PF.us[w]) >= u[0] && u[1].includes(node));
function addEffects(M, et, k = 1) { for (const q in et) { if (q === 'zirh') M.zirh *= Math.pow(1 - et[q], k); else M[q] += et[q] * k; } }
function computeMods() {
  const M = { ...M0 }; for (const k in STATS) addEffects(M, STATS[k].et(PF.st[k])); addEffects(M, FORMS[PF.eq].et); M.hasar *= 1 + EDGE.per * PF.edge;
  if (RUN) for (const c of CARDS) if (RUN.cards[c.id]) addEffects(M, c.et, RUN.cards[c.id]); return M;
}
/* oyuncuya silahını, güçlerini, açık kombolarını ve formunun değişen hareketini giydir */
function applyHero(p) {
  const w = wpn(); if (p.w !== w) setWeapon(w, 1); p.M = computeMods(); p.max = RULES.hp + p.M.can; p.hp = Math.min(p.hp, p.max);
  const T = {}; for (const k in COMBOS[w]) if (comboOpen(k)) T[k] = COMBOS[w][k]; if (w === 'sword' && comboOpen('lkb')) T.lkb = 'lkb'; G.trees = { [w]: T };
  G.vm = {}; const mv = FORMS[PF.eq].mv || {}; for (const id in mv) G.vm[id] = { ...MOVES[id], ...mv[id] }; if (typeof setBlade === 'function') setBlade(FORMS[PF.eq].art);
}
function gainXP(n) {
  const p = G.p, m0 = mastery(); PF.xp += n; PF.us[wpn()] += n; if (RUN) RUN.xp += n;
  while (PF.xp >= levelNeed(PF.lv)) { PF.xp -= levelNeed(PF.lv); PF.lv++; PF.pts++; if (RUN) RUN.lv++; say(p.x, p.y, 'Seviye ' + PF.lv, '#ffd23e', 1.4); ring(p.x, p.y, 2, '#ffd23e', 30, 10); sfx('level'); UI.toast('lv', `Seviye ${PF.lv}`, 'Köyde Usta ile puanını kullan'); }
  const m1 = mastery(); if (m1 > m0) { for (const u of UNLOCKS[wpn()]) if (u[0] > m0 && u[0] <= m1) { if (RUN) RUN.open.push(u[3]); UI.toast('kombo', u[3], 'Yeni kombo açıldı', u[2][0]); } applyHero(p); UI.moves(); }
}
const canPay = c => Object.entries(c).every(([k, n]) => PF.mat[k] >= n), pay = c => { for (const k in c) PF.mat[k] -= c[k]; };

/* ---------- ganimet ---------- */
const rint = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pickOf = a => a[Math.floor(Math.random() * a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function dropItem(m, x, y, n = 1) { for (let i = 0; i < n; i++) { const g = rnd(0, 6.283), v = rnd(.02, .06); G.items.push({ m, x, y, z: 30, vx: Math.cos(g) * v, vy: Math.sin(g) * v * .7, vz: rnd(3.2, 5.4), t: 0, sd: rnd(0, 6) }); } }
function dropFrom(kind, x, y, k) { for (const [m, ch, a, b] of DROPS[kind].l) { let q = Math.random() < ch ? rint(a, b) : 0; if (q && k > 1) { q *= k; q = Math.floor(q) + (Math.random() < q % 1 ? 1 : 0); } if (q) dropItem(m, x, y, q); } }
function takeItem(i) { PF.mat[i.m]++; if (RUN) RUN.mat[i.m] = (RUN.mat[i.m] || 0) + 1; sfx('coin'); UI.loot(i.m); }
function stepItems() {
  const p = G.p, calm = G.phase === 'bitti';
  for (const i of G.items) {
    i.t++; if (i.z > 0 || i.vz > 0) { i.z += i.vz; i.vz -= .36; if (i.z <= 0) { i.z = 0; if (i.vz < -2.4) i.vz = -i.vz * .4; else { i.vz = 0; i.vx = i.vy = 0; } } } i.x = clamp(i.x + i.vx, RM.x0 + .4, RM.x1 - .4); i.y = clamp(i.y + i.vy, .4, AH - .4);
    const dx = p.x - i.x, dy = p.y - i.y, d = hyp(dx, dy); if (p.s === 'dead' || i.t < 26) continue;
    if (d < 2.3 || (calm && i.t > 44)) { i.pull = Math.min(.42, (i.pull || .04) + .014); i.x += dx / (d || 1) * Math.min(d, i.pull); i.y += dy / (d || 1) * Math.min(d, i.pull); i.vz = 0; i.z = Math.max(0, i.z - 1); if (d < .5) { i.gone = true; takeItem(i); } }
  }
  if (G.items.some(i => i.gone)) G.items = G.items.filter(i => !i.gone);
}
onKill = e => {
  if (G.mode !== 'oda' || !RUN) return; const D = DROPS[e.kind]; if (!D) return; RUN.kills++; PF.kills++; const k = (e.elit ? 1.6 : 1) * G.p.M.yagma; dropFrom(e.kind, e.x, e.y, k); if (e.elit) { if (Math.random() < .5) dropItem('koz', e.x, e.y, 1); }
  gainXP(Math.round(D.xp * (e.elit ? 2.2 : 1) * (1 + RUN.adv * .6)));
  if (e.K.boss) { for (const q of G.en) if (q !== e && alive(q)) { q.hp = 0; killFoe(q, sgn(q.x - e.x || 1)); } G.sh = G.sh.filter(s => !s.own); G.zones = []; }
};

/* ---------- macera ---------- */
const ADV = () => ADVENTURES[RUN.adv];
function newRun(adv) {
  RUN = { adv, d: 0, type: '', cards: {}, mat: {}, xp: 0, lv: 0, kills: 0, t: 0, open: [], next: ['kart'], got: 0 }; G.anka = false; PF.runs++; G.p = newPlayer(wpn()); G.stats = newStats(); applyHero(G.p); G.p.hp = G.p.max; saveProfile();
}
function startRun(adv) { newRun(adv); if (CO.on) CO.begin(); return enterRoom('kart'); }
function clearStage() { G.en = []; G.sh = []; G.fx = []; G.num = []; G.zones = []; G.items = []; G.doors = []; G.prize = null; G.shield = null; G.gap = 0; G.shake = 0; G.paused = false; inp.buf = null; }
/* net: birlikte oynarken odanın eni ve kapıları kurucudan gelir */
function enterRoom(type, net) {
  const p = G.p; clearStage(); G.mode = 'oda'; RUN.d++; RUN.type = type; RUN.w = 0; RUN.th = 0; RUN.gate = 0; RUN.going = false; if (CO.on) CO.room0();
  const A = ADV(), w = net ? net.w : type === 'reis' ? 32 : type === 'can' ? 22 : pickOf(RUN.d < 3 ? [24, 28] : [24, 28, 32, 36]); Object.assign(RM, { x0: (AW - w) / 2, x1: (AW + w) / 2, y0: 0, y1: AH });
  const sx = CO.on ? [0, -1.5, 1.5, 3][CO.ord % 4] : 0; Object.assign(p, { x: AW / 2 + sx, y: type === 'reis' ? 10.5 : 11.6, face: 1, z: 0, kx: 0, path: '', ct: 0, inv: 40, power: 0, ge: null, pw: false }); setState(p, 'idle');
  RUN.waves = net || type === 'can' ? [] : type === 'reis' ? [[['reis', 0]]] : makeWaves(RUN.d, type); RUN.next = type === 'reis' ? [] : net ? net.doors : pickDoors(); if (type === 'reis') { wantBoss = true; if (KIT.k) extraKits(); }
  const n = RUN.next.length; G.doors = RUN.next.map((t, i) => ({ type: t, x: AW / 2 + (i - (n - 1) / 2) * (n === 2 ? 8.4 : 6.6), o: 0, open: type === 'can' }));
  if (type === 'can') G.prize = { k: 'cesme', x: AW / 2, y: 6.6, t: 0, dt: 0 };
  RUN.best = Math.max(PF.best[RUN.adv], RUN.d); PF.best[RUN.adv] = RUN.best; const L = A.isik; const r = setScene(type === 'reis' ? 'koz' : type === 'can' ? 'yosun' : 'sis', L[Math.min(L.length - 1, RUN.d - 1)]); setPhase(type === 'can' ? 'bitti' : 'intro'); saveProfile(); return r;
}
/* kapıların arkasında ne var: en az bir kart odası, son odadan önce mutlaka çeşme */
function pickDoors() {
  const nx = RUN.d + 1, A = ADV(); if (nx >= A.oda) return ['reis']; const last = nx === A.oda - 1, out = [nx >= 3 && Math.random() < .38 ? 'elit' : 'kart'];
  const rest = ['ganimet']; if (last || (nx >= 3 && RUN.type !== 'can' && RUN.heal !== nx - 2 && Math.random() < .4)) { out.push('can'); RUN.heal = nx; } if (nx >= 3) rest.push(out[0] === 'elit' ? 'kart' : 'elit');
  const n = Math.random() < .5 ? 2 : 3; shuffle(rest); while (out.length < n && rest.length) out.push(rest.pop()); return shuffle(out);
}
/* oda düşmanları: güç bütçesi odayla artar. Çoğunlukla iki parça, bazen tek, çok nadiren üç; oyuncuya duyurulmaz */
function makeWaves(d, type) {
  const z = Math.random(), n = d === 1 ? 2 : z < .2 ? 1 : z < .93 || d < 3 ? 2 : 3; let b = (HARD.sayi + (d - 1) * HARD.sayiArt + RUN.adv * 3) * CFG.crowd * (1 + (CO.n - 1) * HARD.kisiSayi) * (n === 1 ? .7 : n === 3 ? 1.2 : 1), L = [];
  if (type === 'elit') { L.push([d >= 4 ? 'guard' : 'raider', 1]); b -= d >= 4 ? 4.5 : 2.5; } else if (d >= 4 && Math.random() < .3 + d * .06) { L.push(['guard', 0]); b -= 3; if (d >= 6 && Math.random() < .3) { L.push(['guard', 0]); b -= 3; } }
  const ar = d < 2 ? 0 : Math.min(4, rint(d < 3 ? 0 : 1, 1 + Math.floor(d / 2))); for (let i = 0; i < ar && b > 1.5; i++) { L.push(['archer', 0]); b -= 1.4; } while (b >= .8) { L.push(['raider', 0]); b--; }
  shuffle(L); const out = Array.from({ length: n }, () => []); L.sort((a, b2) => (b2[1] - a[1])); L.forEach((q, i) => out[q[1] ? n - 1 : i % n].push(q)); return out.filter(q => q.length);
}
function spawnWave(L) {
  const p = mates.length ? pickOf([G.p, ...mates].filter(q => q.s !== 'dead')) || G.p : G.p, d = RUN.d, A = ADV(), n = L.length, a0 = rnd(0, 6.28), kc = 1 + (CO.n - 1) * HARD.kisiCan, H = A.guc * HARD.can * (1 + (d - 1) * HARD.canArt) * kc, D = A.hasar * HARD.hasar * (1 + (d - 1) * HARD.hasarArt);
  L.forEach(([k, el], i) => {
    if (k === 'reis') { const e = spawnFoe('reis', clamp(p.x + 7, RM.x0 + 2, RM.x1 - 2), 6.5, 10, { hp: A.guc * (1 + (CO.n - 1) * HARD.kisiReis), d: A.hasar }); e.cd = 60; return; }
    const a = a0 + i / n * 6.283, far = k === 'archer' ? 8.5 : 5.6 + i % 3 * 1.2; let x = p.x + Math.cos(a) * far, y = p.y + Math.sin(a) * 4.6; if (x < RM.x0 + 1 || x > RM.x1 - 1) x = p.x - Math.cos(a) * far; spawnFoe(k, clamp(x, RM.x0 + 1, RM.x1 - 1), clamp(y, .8, AH - .8), i * 6, { hp: H * (el ? (k === 'raider' ? 4.2 : 2.3) : 1), d: D * (el ? 1.25 : 1), elit: el });
  });
  RUN.th = n > 6 ? 2 : n > 2 ? 1 : 0; // geriye bu kadarı kalınca sıradaki parça gelir
}
G.call = e => { // Reis yardım çağırır
  const p = tgt(e), n = Math.max(1, Math.round((2 + (e.calls > 2 ? 1 : 0) + RUN.adv) * Math.min(1.5, CFG.crowd) * (1 + (CO.n - 1) * .5))); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1; spawnFoe(RUN.adv && i === 0 ? 'archer' : 'raider', clamp(p.x + s * (6 + i), RM.x0 + 1, RM.x1 - 1), clamp(p.y + rnd(-3, 3), .8, AH - .8), i * 8, { hp: ADV().guc * .8, d: ADV().hasar }); }
};
function clearRoom() {
  setPhase('bitti'); G.sh = G.sh.filter(s => !s.own); sfx('ready'); const p = G.p; if (RUN.type === 'reis') { RUN.won = true; return; }
  if (!PF.seen.odul) { PF.seen.odul = 1; UI.toast('ipucu', 'Oda temizlendi', 'Ortadaki ödüle yürü'); }
  const x = AW / 2, y = hyp(p.x - x, p.y - 7) < 1.8 ? 5 : 7; G.prize = { k: RUN.type === 'ganimet' ? 'sandik' : 'kart', nadir: RUN.type === 'elit', x, y, t: 0, dt: 0 };
}
function chestLoot() { const d = RUN.d, k = G.p.M.yagma, x = G.prize.x, y = G.prize.y, q = (m, a, b) => { const n = Math.round(rint(a, b) * k); if (n) dropItem(m, x, y, n); }; q('demir', 2, 3 + Math.floor(d / 4)); q('deri', 1, 2 + Math.floor(d / 4)); q('zirh', d > 3 ? 1 : 0, 1); if (Math.random() < .05 + d * .03) dropItem('koz', x, y, 1); }
/* üç kart: aynısı iki kez gelmez, en çok sayısı dolan gelmez; nadirler zorlu odalarda */
function dealCards(nadir) {
  const free = CARDS.filter(c => (RUN.cards[c.id] || 0) < c.en && (!c.w || c.w.includes(wpn()))), N = shuffle(free.filter(c => c.nadir)), O = shuffle(free.filter(c => !c.nadir)), out = [];
  for (let i = 0; i < 3; i++) { const rare = nadir ? i < 2 : Math.random() < .07, a = rare && N.length ? N : O.length ? O : N; if (a.length) out.push(a.pop()); } return shuffle(out);
}
function takeCard(c) { RUN.cards[c.id] = (RUN.cards[c.id] || 0) + 1; const p = G.p, m0 = p.max; applyHero(p); if (p.max > m0) heal(p, p.max - m0); RUN.got++; sfx('level'); ring(p.x, p.y, 1.8, c.nadir ? '#c79bff' : '#ffcf4a', 26, 9); say(p.x, p.y, c.n, c.nadir ? '#dcb8ff' : '#ffd23e', 1.1); UI.cardRow(); openDoors(); }
/* birlikteyken kapılar herkes ödülünü alınca açılır: ilk çağrı yalnızca "ben hazırım" der */
function openDoors(all) {
  if (CO.on && !all) { CO.okay(); if (mates.length) UI.toast('coop', 'Ödülünü aldın', 'Kapılar herkes alınca açılır'); return; } for (const d of G.doors) d.open = true; sfx('door'); if (!PF.seen.kapi) { PF.seen.kapi = 1; UI.toast('ipucu', 'Kapılar açıldı', 'Simgesi arkasında ne olduğunu söyler, birine yürü'); }
}
function endRun(won) {
  RUN.over = 1;   for (const i of G.items) takeItem(i); G.items = []; const first = won && PF.adv <= RUN.adv + 1 && RUN.adv + 1 < ADVENTURES.length; if (won) { PF.wins++; if (RUN.adv + 2 > PF.adv) PF.adv = Math.min(ADVENTURES.length, RUN.adv + 2); } saveProfile(); UI.summary(won, first);
}

loopStep = () => {
  if (G.mode === 'koy') return stepVillage(); if (G.mode !== 'oda' || !RUN || RUN.going) return; const p = G.p; if (G.phase !== 'dead') RUN.t++; stepItems(); for (const d of G.doors) { if (d.open && d.o < 1) d.o = Math.min(1, d.o + .03); d.near = d.o >= 1 && p.y < 2.6 && Math.abs(p.x - d.x) < 1.6; d.who = mates.length ? [p, ...mates].filter(q => CO.at(q, d)).length : 0; }
  if (CO.gs && G.phase !== 'dead' && G.phase !== 'bitti') return; // düşmanlar ve dalgalar kurucudan gelir
  if (G.phase === 'intro') { if (G.phT === 14 && RUN.waves.length) spawnWave(RUN.waves[RUN.w++]); if (G.phT > 56) setPhase('fight'); return; }
  if (G.phase === 'fight') { const n = G.en.filter(e => e.s !== 'dead').length; if (RUN.w < RUN.waves.length) { if (n <= RUN.th) spawnWave(RUN.waves[RUN.w++]); } else if (!n) clearRoom(); return; }
  if (G.phase === 'dead') { if (G.phT === 130) { RUN.going = true; endRun(false); } return; }
  if (G.phase !== 'bitti') return; if (RUN.won) { if (G.phT > 200 && !G.items.some(i => i.t < 60)) { RUN.going = true; endRun(true); } return; }
  const z = G.prize; if (z) { z.t++; if (z.done) z.dt++; else if (z.t > 22 && p.s !== 'dead' && hyp(p.x - z.x, (p.y - z.y) * 1.1) < (z.k === 'cesme' ? 1.7 : 1.15)) { z.done = true; if (z.k === 'cesme') { const n = heal(p, p.max * .4); ring(p.x, p.y, 1.8, '#ff9a90', 30, 10); sfx('level'); if (!n) say(p.x, p.y, 'canın zaten dolu', '#ffe9c4', .8); } else if (z.k === 'sandik') { sfx('chest'); chestLoot(); dust(z.x, z.y, 8); openDoors(); } else { sfx('perfect'); UI.cards(dealCards(z.nadir), z.nadir); } } }
  if (CO.on) return; // birlikteyken kapıda buluşulur, kurucu geçirir (coop.js)
  const d = G.doors.find(q => q.o >= 1 && p.y < .95 && Math.abs(p.x - q.x) < 1); RUN.gate = d && (inp.dy < 0 || RUN.gate > 5) ? RUN.gate + 1 : 0; if (d && RUN.gate > 7) { RUN.going = true; sfx('door'); UI.fade(() => enterRoom(d.type)); }
};
