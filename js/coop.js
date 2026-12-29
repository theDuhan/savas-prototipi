'use strict';
/* Birlikte oyun, en çok 4 kişi. Herkes kendi karakterini kendi bilgisayarında yürütür: tuşlar, dodge ve aldığı darbe gecikmez.
   Düşmanları ve odaların akışını tek kişi, kurucu yürütür; ötekiler düşmanları ondan alır, vuruşlarını ona bildirir.
   Bağlantı: Claude'daki sayfada "room" yeteneği, başka her yerde ag.js (oda koduyla, davetsiz). Herkes kendi son hâlini (presence) saniyede 20 kez yazar; kaybolan ileti olmaz, eskisi yenisinin üstüne yazılır.
   Vuruş gibi kaçırılmaması gerekenler sıra numarasıyla yazılır ve kurucu onaylayana kadar orada kalır.
   Kurucu çıkarsa en eski oyuncu devralır.
   Ötekiler ve düşmanlar, gönderenin kendi saatine göre biraz geriden (yaklaşık 0,1 sn) oynatılır: paketler düzensiz gelse de yol iki bilinen nokta arasında akar, tahmin edilip düzeltilmez. */
Object.defineProperties(CO, Object.getOwnPropertyDescriptors((() => {
  const VER = 3, MAX = 4, KINDS = ['raider', 'guard', 'archer', 'reis'], ST = ['spawn', 'walk', 'atk', 'stun', 'held', 'hop', 'thrown', 'dead'], PST = ['idle', 'dodge', 'move', 'charge', 'aim', 'cast', 'guard', 'hold', 'hurt', 'dead'], SHK = ['bolt', 'spark', 'dalga'], ZNK = ['ates', 'rain', 'meteor', 'hole', 'trap', 'fitil'], FXK = ['beam', 'bolt', 'blast'];
  const COLS = ['#ffd27a', '#8fe3cf', '#c9a2f5', '#ff9d88'], AIDS = Object.fromEntries(KINDS.map(k => [k, Object.keys(FOES[k].atk)]));
  const nu = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, arr = v => Array.isArray(v) ? v : [], hex = c => /^#[0-9a-f]{3,6}$/i.test(c) ? c : '#ffffff', txt = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069<>&"]/g, '').trim().slice(0, n);
  let lobby = null, room = null, solo = false, code = '', ord = -1, seq = 0, ev = [], acks = {}, tick = 0, qn = 0, nid = 1, runId = 0, gate = 0, gateD = -1, state = 'kapali', tried = false, okD = 0, lastAd = '', since = 0, wk = null, lastStep = 0;
  const SK = new Map(); let bitti = 0; // SK: bu maceradaki vuruş tablosu, bitti: sonu görülen macera (kurucu hâlâ sonuç ekranındayken oraya geri çekilme)
  const pl = new Map(); // peer -> öteki oyuncu
  let nick = ''; try { nick = txt(localStorage.getItem('savas-prototipi-ad'), 14); } catch (e) { }
  const now = () => performance.now(), r2 = v => Math.round(v * 100);

  /* ---------- bağlantı ---------- */
  const link = () => !(window.claude && window.claude.use); // Claude dışında: oda kodu ve bağlantı
  async function connect() {
    if (lobby && link() && !lobby.connected()) lobby = null; if (lobby || tried) return !!lobby; tried = true; state = 'bagli-degil';
    if (link()) { try { lobby = await AG.open(VER); } catch (e) { lobby = null; } tried = false; state = lobby ? 'hazir' : 'yok'; if (lobby) { lobby.onPeers(() => CO.ui()); lobby.onLost = () => leave('Odayla bağlantın koptu'); } return !!lobby; }
    try { const use = window.claude && window.claude.use; if (use) lobby = await Promise.race([use.call(window.claude, 'room'), new Promise(ok => setTimeout(() => ok(null), 9000))]); } catch (e) { lobby = null; }
    if (!lobby) { tried = false; state = 'yok'; return false; }
    state = lobby.connected() ? 'hazir' : 'bekliyor'; lobby.onConnection(v => { state = v ? 'hazir' : 'bekliyor'; CO.ui(); }, () => { state = 'yok'; lobby = null; if (CO.on) leave('Bağlantı kapandı'); CO.ui(); }); lobby.onPeers(() => CO.ui(), () => { }); return true;
  }
  /* açık odalar: kurucular ana odada kendilerini duyurur. Sayfaya ayrı oda verilmiyorsa (solo) oyun da ana odada döner, herkes kendi oda koduna bakar */
  function open() {
    if (!lobby) return []; const o = new Map(); for (const p of lobby.peers()) { const d = p.presence && p.presence.oda; if (p.sameTab || !d || typeof d !== 'object' || d.v !== VER) continue; const k = txt(d.k, 6); if (!/^[A-Z]{4}$/.test(k)) continue; o.set(k, { k, n: txt(d.n, 14) || 'Bir oyuncu', c: nu(d.c, 1, MAX, 1), s: nu(d.s, 0, 99, 0) }); } return [...o.values()].slice(0, 8);
  }
  const here = () => (room ? room.peers() : []).filter(p => !p.sameTab && p.kind !== 'agent' && p.presence && p.presence.k === code && p.presence.v === VER);
  async function enter(k, yeni) { if (lobby.p2p) { room = await lobby.oda(k, yeni); solo = false; code = k; return; } try { room = await lobby.join('savas-' + k.toLowerCase()); solo = false; } catch (e) { if (e && (e.code === 'not_permitted' || e.code === 'invalid_argument')) { room = lobby; solo = true; } else throw e; } code = k; }
  function start(o, host) {
    mp = ''; ord = o; seq = 0; ev = []; acks = {}; qn = 0; okD = 0; gate = 0; pl.clear(); mates = []; CO.on = true; CO.host = host; CO.n = 1; since = now(); G.paused = false; keepAlive(true); push(true); CO.ui();
  }
  async function create() {
    if (CO.on || !(await connect())) return false; const A = 'ABCDEFGHJKLMNPRSTUVYZ'; for (let q = 0; ; q++) { let k = ''; for (let i = 0; i < 4; i++) k += A[Math.random() * A.length | 0]; try { await enter(k, true); break; } catch (e) { if (e.code !== 'alinmis' || q > 4) throw e; } } start(0, true); adv(); return true;
  }
  async function join(k) {
    if (CO.on || !(await connect())) return 'baglanti'; try { await enter(k); } catch (e) { if (lobby && lobby.p2p && e && e.code) { room = null; code = ''; return e.code; } throw e; } const t0 = now(); let L = []; while (now() - t0 < 4000) { L = here(); if (L.length && now() - t0 > 900) break; await new Promise(r => setTimeout(r, 120)); }
    if (!L.length) { quit(); return 'yok'; } if (L.length >= MAX) { quit(); return 'dolu'; } start(1 + Math.max(...L.map(p => nu(p.presence.o, 0, 1e6, 0))), false); if (G.mode === 'koy') { G.p.x = clamp(G.p.x + [0, 1.7, -1.7, 3.2][ord % 4], RM.x0 + 1, RM.x1 - 1); G.p.y = Math.max(G.p.y, 8.2); } return '';
  }
  function quit() { try { if (room && !solo) room.leave(); else if (room) room.presence({ k: null, v: null, o: null, q: null, i: null, p: null, h: null, a: null, e: null, r: null }); } catch (e) { } room = null; code = ''; }
  function leave(why) {
    if (!CO.on) return; const inRun = G.mode === 'oda' && RUN, wasGuest = !CO.host; quit(); CO.on = CO.host = CO.gs = false; pl.clear(); SK.clear(); mates = []; keepAlive(false); if (lobby) { try { lobby.presence({ oda: null }); } catch (e) { } lastAd = ''; }
    if (why) UI.toast('coop', why, inRun ? 'Kaldığın yerden tek başına sürüyor' : 'Tek başınasın'); if (inRun && wasGuest) adopt(); if (inRun && G.phase === 'bitti' && okD === RUN.d) openDoors(true); if (inRun && G.p.s === 'dead' && G.phase !== 'dead') setPhase('dead'); hudMates(); CO.ui();
  }
  function adv() { if (!lobby || !CO.on || !CO.host) return; if (lobby.p2p) return void lobby.kapi(); const d = { v: VER, k: code, n: nick || 'Bir oyuncu', c: pl.size + 1, s: G.mode === 'oda' && RUN ? RUN.d : 0 }, j = JSON.stringify(d); if (j !== lastAd) { lastAd = j; Promise.resolve(lobby.presence({ oda: d })).catch(() => { }); } }
  /* sekme arkada kalınca ekran çizimi durur; kurucuysan düşmanlar herkeste donmasın diye oyunu ayrı bir sayaç yürütür */
  function keepAlive(on) {
    if (!on) { if (wk) { wk.stop(); wk = null; } return; } if (wk) return; const beat = () => { if (!CO.on || !document.hidden || window.__hold) return; const t = now(); let n = Math.min(90, Math.floor((t - lastStep) / 16.67)); while (n-- > 0) step(); };
    let w = null; try { w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' }))); w.onmessage = beat; w.onerror = () => { }; } catch (e) { } const iv = setInterval(beat, 250); wk = { stop() { clearInterval(iv); try { w && w.terminate(); } catch (e) { } } };
  }

  /* ---------- yazma ---------- */
  let mp = ''; const me6 = () => { if (!mp) { const p = room && room.peers().find(q => q.sameTab); if (p) mp = p.peer; } return mp; };
  function add(e) { ev.push([++seq, ...e]); if (ev.length > 90) ev.splice(0, ev.length - 90); ev[ev.length - 1].t = now(); }
  const place = () => G.mode === 'koy' ? 0 : G.mode === 'oda' && RUN ? RUN.d : -1;
  function rowP() {
    const p = G.p, s = G.shield, c = p.cast; return [r2(p.x), r2(p.y), Math.round(p.z), p.face, PST.indexOf(p.s), p.s === 'move' || p.s === 'cast' ? p.id || (c ? c.id : '') : '', p.st, Math.ceil(p.hp), p.max, (p.full ? 1 : 0) | (p.moving ? 2 : 0) | (p.inv > 0 ? 4 : 0) | (p.power > 0 ? 8 : 0) | (p.pw ? 16 : 0), p.ammo, p.sd ? r2(Math.atan2(p.sd[1], p.sd[0])) : p.face < 0 ? 314 : 0, s ? [r2(s.x), r2(s.y), Math.round(s.z || 0)] : 0, c ? c.t : 0, place(), okD, runId, [Math.round(G.stats.dealt), G.stats.kill, Math.round(G.stats.top), G.stats.kaldir]];
  }
  function rowE(e) {
    const o = e.tp && e.tp !== G.p ? e.tp.ord : ord, r = [e.nid, KINDS.indexOf(e.kind), ST.indexOf(e.s), r2(e.x), r2(e.y), Math.round(e.z || 0), Math.max(0, Math.ceil(e.hp)), e.face, Math.round(e.st), e.at ? AIDS[e.kind].indexOf(e.aid) : -1, o, (e.elit ? 1 : 0) | (e.rage ? 2 : 0) | (e.slow > 0 ? 4 : 0) | (e.kStun > 0 ? 8 : 0) | (e.kImm > 0 ? 16 : 0) | (e.moving ? 32 : 0), e.mx, r2(e.dm)]; if (e.tg && e.at && e.at.leap) r.push(r2(e.tg[0]), r2(e.tg[1])); return r;
  }
  function rowR() { return G.mode === 'oda' && RUN ? [runId, RUN.adv, RUN.d, RUN.type, Math.round(RM.x1 - RM.x0), G.phase, G.doors.map(d => d.type).join(), G.doors.length && G.doors[0].open ? 1 : 0, RUN.won ? 1 : 0] : [0, 0, 0, '', 0, 'koy', '', 0, 0]; }
  function push(first) {
    if (!room) return; const t = now(), hostAck = CO.host ? 0 : ackOf(); ev = ev.filter(e => t - e.t < (CO.host ? 600 : 500) || (!CO.host && e[0] > hostAck)); const vis = ev.map(e => e.slice()); // seq: [no, tür, ...]
    const d = { k: code, v: VER, o: ord, q: ++qn, t: tick, p: rowP(), h: vis, a: CO.host ? acks : null, e: CO.host && G.mode === 'oda' ? G.en.filter(e => e.nid || (e.nid = nid++)).map(rowE) : null, r: CO.host ? rowR() : null };
    if (first || qn % 20 === 0) d.i = { n: nick, f: PF.eq, l: look, lv: PF.lv, w: G.p.w }; let n = JSON.stringify(d).length; while (n > 3500 && d.h.length > 6) { d.h.splice(CO.host ? 0 : d.h.length >> 1, CO.host ? 4 : d.h.length); n = JSON.stringify(d).length; } if (n > 3700 && d.e) d.e = d.e.slice(0, 24);
    try { Promise.resolve(room.presence(d)).catch(() => { }); } catch (e) { }
  }
  const ackOf = () => { const h = hostP(); return h ? h.ack : 0; }, hostP = () => { let b = null; for (const r of pl.values()) if (!b || r.ord < b.ord) b = r; return b; };

  /* ---------- okuma ---------- */
  function read() {
    const L = here(), t = now(), seen = new Set(), mine = me6();
    for (const q of L) {
      const d = q.presence; seen.add(q.peer); let r = pl.get(q.peer); const o = nu(d.o, 0, 1e6, 99);
      if (!r) { if (pl.size >= MAX - 1 && CO.host) continue; r = Object.assign(newPlayer('sword'), { peer: q.peer, ord: o, q: -1, at: t, lastEv: -1, ack: 0, nx: 0, ny: 0, vx: 0, vy: 0, place: -9, name: '', form: 'uzun', look: Art.clean({}), mv0: {}, rv: 0, ok: 0, run: 0, kk: null, dirty: true, first: true, seed: q.peer.charCodeAt(0) % 9 }); pl.set(q.peer, r); }
      if (d.q === r.q) continue; r.q = d.q; r.at = t; r.ord = o; if (d.i && typeof d.i === 'object') info(r, d.i); const ack = d.a && typeof d.a === 'object' ? nu(d.a[mine], 0, 1e9, 0) : 0, late = []; if (ack) r.ack = ack; events(r, arr(d.h), late); clock(r, { T: nu(d.t, 0, 1e9, 0), p: arr(d.p), late, ack, r: Array.isArray(d.r) ? d.r : null, e: Array.isArray(d.e) ? d.e.slice(0, 40) : null });
      if (r.first && r.hello) { r.first = false; if (now() - since > 1500 || CO.host) { UI.toast('coop', (r.name || 'Bir oyuncu') + ' katıldı', FORMS[r.form].n + ' kuşanmış'); sfx('level'); } adv(); CO.ui(); }
    }
    for (const [k, r] of pl) if (!seen.has(k) ? t - r.at > 1200 : t - r.at > 9000) { pl.delete(k); delete acks[k]; if (!r.first) UI.toast('coop', (r.name || 'Bir oyuncu') + ' ayrıldı', ''); adv(); CO.ui(); }
    if (!CO.host) for (const r of pl.values()) if (r.ord === ord && r.peer < mine) { ord = 1 + Math.max(...[...pl.values()].map(q => q.ord)); break; }
    CO.n = pl.size + 1; const h = hostP(), was = CO.host; CO.host = !h || ord < h.ord || (ord === h.ord && mine < h.peer); if (was && !CO.host && lobby && lobby.p2p) lobby.kapat(); if (CO.host && !was) { if (now() - since < 1500 && !pl.size) CO.host = false; else { if (G.mode === 'oda' && RUN) adopt(); UI.toast('coop', 'Odayı sen yürütüyorsun', 'Kurucu ayrıldı, oyun sende sürüyor'); adv(); CO.ui(); } }
    CO.gs = !CO.host && G.mode === 'oda'; const w = place(); mates = [...pl.values()].filter(r => r.place === w && !r.first && t - r.at < 4000 && (w <= 0 || r.run === runId));
  }
  /* gönderenin saatini izle: en az geciken paket saati verir, düzensizlik arttıkça oynatma biraz daha geriden gelir */
  function clock(r, s) {
    if (!r.Q || s.T < r.T1 - 120) { r.Q = []; r.off = undefined; r.T1 = -1; r.cur = null; } if (s.T <= r.T1) return; const o = tick - s.T; if (r.off === undefined) { r.off = o; r.jit = 2; r.iv = 4; } else { r.iv += (clamp(s.T - r.T1, 1, 12) - r.iv) * .15; const l = o - r.off; if (l < 0) r.off = o; else r.off += l * .02; r.jit = Math.max(r.jit * .985, Math.min(Math.max(0, l), 18)); }
    r.T1 = s.T; if (s.e) { s.M = new Map(); for (const a of s.e) if (Array.isArray(a)) s.M.set(a[0], a); } r.Q.push(s); if (r.Q.length > 40) r.Q.shift();
  }
  const xy = a => [nu(a[0], -500, 5000) / 100, nu(a[1], -200, 2500) / 100];
  /* bir adım oynat: vakti gelen paketler sırayla uygulanır, aradaki yer iki paket arasından alınır */
  function play(r, h) {
    if (r.off === undefined) return; const want = tick - r.off - (r.iv + 1 + r.jit); if (r.rt === undefined || Math.abs(want - r.rt) > 40) r.rt = want; else r.rt += 1 + clamp((want - r.rt - 1) * .05, -.35, .35);
    while (r.Q.length && (r.Q[0].T <= r.rt || !r.cur)) { const s = r.Q.shift(), old = r.cur; r.cur = s; player(r, s.p); for (const e of s.late) try { event(r, e[1], e.slice(2)); } catch (x) { } if (old && old.T < s.T && s.T - old.T < 30) { const a = xy(old.p), b = xy(s.p), n = s.T - old.T; r.vx = (b[0] - a[0]) / n; r.vy = (b[1] - a[1]) / n; if (hyp(b[0] - a[0], b[1] - a[1]) > 3.5) r.vx = r.vy = 0; } else r.vx = r.vy = 0; if (r === h) { r.r = s.r; r.e = s.e; follow(r, s.ack); } }
    if (!r.cur) return; const a = xy(r.cur.p), n = r.Q[0], k = r.rt - r.cur.T; let x = a[0], y = a[1]; if (n) { const b = xy(n.p); if (hyp(b[0] - x, b[1] - y) < 3.5 && n.p[14] === r.cur.p[14]) { const q = clamp(k / (n.T - r.cur.T), 0, 1); x = lerp(x, b[0], q); y = lerp(y, b[1], q); } } else { const q = clamp(k, 0, 4); x += r.vx * q; y += r.vy * q; }
    if (hyp(x - r.x, y - r.y) > 3.5) { r.x = x; r.y = y; r.px = undefined; } else { r.x += (x - r.x) * .6; r.y += (y - r.y) * .6; }
  }
  function info(r, i) { const f = FORMS[i.f] ? i.f : 'uzun', l = Art.clean(i.l && typeof i.l === 'object' ? i.l : {}), k = f + JSON.stringify(l); r.name = txt(i.n, 14); r.lv = nu(i.lv, 1, 99, 1); if (k !== r.key) { r.key = k; r.form = f; r.look = l; r.mv0 = FORMS[f].mv || {}; r.dirty = true; r.tag = null; } r.w = WEAPONS[i.w] ? i.w : FORMS[f].w; r.hello = true; }
  const mvOf = (r, id, full) => { const m = MOVES[id] ? { ...MOVES[id], ...(r.mv0[id] || {}) } : null; return m && full && m.full ? { ...m, ...m.full } : m; };
  function player(r, a) {
    if (a.length < 15) return; const [x, y] = xy(a); if (r.place !== nu(a[14], -1, 99, -1)) { r.x = x; r.y = y; r.px = undefined; }
    r.nz = nu(a[2], 0, 300); r.face = a[3] < 0 ? -1 : 1; const s = PST[a[4]] || 'idle', id = MOVES[a[5]] ? a[5] : '', st = nu(a[6], 0, 1e5), fl = nu(a[9], 0, 63) | 0, full = !!(fl & 1);
    if (s !== r.s || (s === 'move' && (id !== r.id || full !== r.full || st < r.st - 9)) || Math.abs(st - r.st) > 12) { if (s === 'dead' && r.s !== 'dead') { r.rv = 0; if (!r.first) say(r.x, r.y, 'düştü', '#ff9d88', 1); } r.s = s; r.st = st; r.id = id; r.full = full; r.mv = s === 'move' ? mvOf(r, id, full) : null; if (s === 'move' && !r.mv) r.s = 'idle'; r.f = r.mv ? r.mv.f : null; if (s === 'dodge') dust(r.x, r.y, 3); }
    r.hp = nu(a[7], 0, 9999); r.max = nu(a[8], 1, 9999, 100); r.moving = !!(fl & 2); r.inv = fl & 4 ? 8 : 0; r.power = fl & 8 ? 5 : 0; r.pw = !!(fl & 16); r.ammo = nu(a[10], 0, 8, 8); const g = nu(a[11], -700, 700) / 100; r.sd = [Math.cos(g), Math.sin(g)]; const q = a[12];
    if (Array.isArray(q)) { const X = nu(q[0], -500, 5000) / 100, Y = nu(q[1], -200, 2500) / 100; if (!r.sh) r.sh = { x: X, y: Y, z: 0, t: 0 }; r.sh.nx = X; r.sh.ny = Y; r.sh.z = nu(q[2], 0, 200); } else r.sh = null; r.noShield = !!r.sh; r.cast = s === 'cast' ? { id, t: nu(a[13], 0, 200) } : null; r.place = nu(a[14], -1, 99, -1) | 0; r.ok = nu(a[15], 0, 99) | 0; r.run = nu(a[16], 0, 1e9) | 0; const k = a[17]; if (Array.isArray(k) && r.place > 0 && r.run === runId) SK.set(r.peer, { name: r.name || 'Oyuncu', ord: r.ord, d: nu(k[0], 0, 1e7) | 0, k: nu(k[1], 0, 1e5) | 0, top: nu(k[2], 0, 1e5) | 0, res: nu(k[3], 0, 999) | 0 });
  }

  /* olaylar: her göndericinin sıra numarası ilerledikçe bir kez işlenir */
  const GORSEL = { s: 1, z: 1, f: 1, p: 1 };
  function events(r, L, late) {
    const first = r.lastEv < 0; let top = r.lastEv; for (const e of L) { if (!Array.isArray(e)) continue; const n = nu(e[0], 0, 1e9, 0); if (n <= r.lastEv) continue; top = Math.max(top, n); if (!first) { if (GORSEL[e[1]]) late.push(e); else try { event(r, e[1], e.slice(2)); } catch (x) { } } } if (first && !L.length) top = 0; r.lastEv = top; if (CO.host) acks[r.peer] = top;
  }
  const byId = n => G.en.find(e => e.nid === n);
  function event(r, k, a) {
    const near = r.place === place() && (r.place <= 0 || r.run === runId); if (k === 'r') { if (a[0] === me6()) revive(r); return; } if (!near) return;
    const N = (i, lo, hi, d) => nu(a[i], lo, hi, d);
    if (k === 'h') { const e = byId(a[0]); if (!e) return; const fl = N(2, 0, 255) | 0, o = { net: 1, d: N(1, 0, 9999), stun: N(3, 0, 600), kb: N(4, 0, 900) / 100, kx: N(5, -100, 100) / 100, ky: N(6, -100, 100) / 100, slow: N(7, 0, 600), kan: N(8, 0, 100), pw: !!(fl & 1), hs: fl & 2 ? 'heavy' : 'light', fam: fl & 4 ? 'kabza' : null, lift: !!(fl & 8), force: !!(fl & 16) }; if (CO.host) hitFoe(e, o); else if (alive(e)) { e.flash = 7; say(e.x, e.y, String(Math.round(o.d)), '#b9c6d2', .72); sparks(e.x, e.y, 58 * e.K.size, 5, '#ffe9c4', .9); fx({ k: 'pop', x: e.x, y: e.y, z: 56 * e.K.size, r: 20, col: '#fff', life: 8, a: rnd(0, 6) }); sfx('hit'); } return; }
    if (k === 's') { const v = SHK[a[0]]; if (v && G.sh.length < 90) G.sh.push({ k: v, vis: 1, x: N(1, -500, 5000) / 100, y: N(2, -200, 2500) / 100, vx: N(3, -900, 900) / 1e3, vy: N(4, -900, 900) / 1e3, left: N(5, 0, 200) / 10, r: N(6, 0, 300) / 100, boom: a[7] ? 1 : 0, col: a[8] ? hex(a[8]) : undefined, hit: new Set(), t: 0 }); return; }
    if (k === 'z') { const v = ZNK[a[0]]; if (!v || G.zones.length > 60) return; const x = N(1, -100, 5000) / 100, y = N(2, -100, 2500) / 100, z = { k: v, vis: 1, x, y, r: N(3, 0, 60) / 10, t: -N(5, 0, 99), dur: N(4, 1, 900), pw: !!a[6], fn() { } }; if (v === 'trap') z.tick = q => { if (q.t > 14 && foes().some(f => hyp(f.x - x, f.y - y) < f.r + .45)) q.t = q.dur - 1; }; if (v === 'hole' && CO.host) z.tick = () => { for (const f of foes()) { const dx = x - f.x, dy = y - f.y, l = hyp(dx, dy); if (l < 4 && l > .3) { const w = f.K.poise ? .026 : .1; f.x += dx / l * w; f.y += dy / l * w; } } }; G.zones.push(z); return; }
    if (k === 'f') { const v = FXK[a[0]]; if (v) fx({ k: v, net: 1, x: N(1, -500, 5000) / 100, y: N(2, -200, 2500) / 100, dx: N(3, -100, 100) / 100, dy: N(4, -100, 100) / 100, x2: N(3, -500, 5000) / 100, y2: N(4, -200, 2500) / 100, dir: a[3] < 0 ? -1 : 1, len: N(5, 0, 300) / 10, w: N(6, 1, 30, 8), col: hex(a[7]), life: 14, seed: rnd(0, 99) }); return; }
    if (k === 'p') return void burst(N(0, 0, 3600) / 100, N(1, 0, 1500) / 100, N(2, 0, 60) / 10, { net: 1 }, hex(a[3]));
    if (!CO.host) return; const e = byId(a[0]); if (!e || !alive(e)) return;
    if (k === 'd') sting(e, N(1, 0, 999), '#ff9a4a', 2);
    if (k === 'u') stunFoe(e, N(1, 0, 120));
    if (k === 'm') { e.x += N(1, -400, 400) / 100; keepIn(e); }
    if (k === 'g' && !e.K.boss) { e.s = 'held'; e.at = null; e.vx = e.vy = 0; e.hb = r; e.hbT = 0; }
    if (k === 't') { e.hb = null; e.s = 'thrown'; e.st = e.K.poise ? 12 : 17; e.tx = N(1, -500, 500) / 1e3; e.ty = N(2, -500, 500) / 1e3; e.th = new Set([e]); }
    if (k === 'b' && e.s === 'held') { e.hb = null; e.s = 'stun'; e.st = 24; }
  }
  /* başka birinin tuttuğu düşman onun elinde durur; bırakıldığı haberi gelmezse kendi kurtulur */
  function held(e) { const r = e.hb; e.hbT = r.s === 'hold' && pl.has(r.peer) ? 0 : (e.hbT || 0) + 1; e.x = r.x + r.face * (e.r + .55); e.y = r.y; keepIn(e); if (e.hbT > 45) { e.hb = null; e.s = 'stun'; e.st = 20; } }

  /* ---------- düşmanlar kurucudan gelirken ---------- */
  const pend = a => { const m = new Map(); for (const e of ev) if (e[0] > a && (e[1] === 'h' || e[1] === 'd')) m.set(e[2], (m.get(e[2]) || 0) + e[3]); return m; };
  function applyFoes(L, ack) {
    const P = pend(ack), got = new Set(); for (const a of L) {
      if (!Array.isArray(a) || a.length < 14) continue; const id = nu(a[0], 1, 1e9, 0), kind = KINDS[a[1]], s = ST[a[2]]; if (!id || !kind || !s) continue; got.add(id); let e = byId(id); const x = nu(a[3], -500, 5000) / 100, y = nu(a[4], -200, 2500) / 100, st = nu(a[8], -200, 1e4), hp = nu(a[6], 0, 1e6), fl = nu(a[11], 0, 255) | 0, o = a[10];
      if (!e) { if (s === 'dead' || G.en.length > 60) continue; e = spawnFoe(kind, x, y, 0, { elit: !!(fl & 1) }); e.nid = id; e.st = s === 'spawn' ? st : 34; e.s = s === 'spawn' ? 'spawn' : 'walk'; e.nx = x; e.ny = y; e.dm = nu(a[13], 1, 2000, 100) / 100; if (kind === 'reis' && KIT.k) extraKits(); }
      e.mx = nu(a[12], 1, 1e6, 1); e.miss = 0; e.tp = o === ord ? G.p : [...pl.values()].find(r => r.ord === o) || null; if (fl & 2 && !e.rage) { e.rage = true; if (e.s !== 'spawn') say(e.x, e.y, 'ÖFKELENDİ', '#ff7a5a', 1.3); } e.slow = fl & 4 ? Math.max(e.slow, 8) : Math.min(e.slow, 4); if (G.t > (e.hold || 0)) e.kStun = fl & 8 ? Math.max(e.kStun, 10) : 0; e.kImm = fl & 16 ? 10 : 0;
      const far = hyp(x - e.x, y - e.y) > 4; e.nz = nu(a[5], 0, 400); if (far) { e.x = x; e.y = y; e.px = undefined; } if (e.s === 'dead') continue;
      e.hp = Math.min(e.mx, hp - (P.get(id) || 0)); if (s === 'dead' || e.hp <= 0) { e.hp = 0; killFoe(e, sgn(x - G.p.x), 1); continue; } if (G.p.ge === e || G.t < (e.hold || 0)) continue;
      if (s === 'atk') { const aid = AIDS[kind][a[9]]; if (!aid) continue; if (e.s !== 'atk' || e.aid !== aid) { if (e.s === 'atk' && e.st > e.at.f[0] + e.at.f[1] && st < 4) { } attack(e, aid); e.st = Math.max(0, st); e.face = a[7] < 0 ? -1 : 1; } else if (Math.abs(st - e.st) > 14) e.st = st; if (st >= e.at.lock) e.face = a[7] < 0 ? -1 : 1; if (a.length > 15) { e.tg = [nu(a[14], 0, 3600) / 100, nu(a[15], 0, 1500) / 100]; for (const z of G.zones) if (z.k === 'golge' && z.e === e) { z.x = e.tg[0]; z.y = e.tg[1]; } } continue; }
      if (s === 'walk') { if (e.s === 'atk' && (e.at.leap || e.st < e.at.f[0] + e.at.f[1] + 24) && (e.lag = (e.lag || 0) + 1) < 14) continue; if (e.s !== 'walk') { e.at = null; e.s = 'walk'; e.st = 0; } e.lag = 0; if (kind !== 'reis' || !e.at) e.face = a[7] < 0 ? -1 : 1; continue; }
      if (e.s !== s) { e.at = null; e.s = s; e.st = st; } else if (Math.abs(st - e.st) > 10) e.st = st;
    }
    for (const e of G.en) if (e.nid && !got.has(e.nid) && e.s !== 'dead' && ++e.miss > 6) { e.hp = 0; killFoe(e, 0, 1); }
  }
  /* düşmanın gideceği yer: kurucunun iki paketi arası */
  function track(e) {
    if (e.nx === undefined) { e.nx = e.x; e.ny = e.y; } const h = hostP(), c = h && h.cur, a = c && c.M && c.M.get(e.nid); if (!a) return; let x = nu(a[3], -500, 5000) / 100, y = nu(a[4], -200, 2500) / 100; const n = h.Q[0], b = n && n.M && n.M.get(e.nid);
    if (b) { const X = nu(b[3], -500, 5000) / 100, Y = nu(b[4], -200, 2500) / 100, q = clamp((h.rt - c.T) / (n.T - c.T), 0, 1); if (hyp(X - x, Y - y) < 4) { x = lerp(x, X, q); y = lerp(y, Y, q); } } e.nx = x; e.ny = y;
  }
  function puppet(e) {
    if (e.kan && alive(e) && ++e.kan.t % 28 === 0) { G.stats.dealt += Math.max(1, Math.round(e.kan.d)); if (--e.kan.n <= 0) e.kan = null; } // kanaman kurucuda işler, payın burada sayılır
    if (e.flash > 0) e.flash--; if (e.hurtT > 0) e.hurtT--; if (e.s === 'dead') { e.st++; e.x += e.vx || 0; e.vx = (e.vx || 0) * .9; keepIn(e); return; } if (e.hs > 0) { e.hs--; return; }
    if (e.kStun > 0) e.kStun--; if (e.kImm > 0) e.kImm--; if (e.knT > 0) e.knT--; if (e.slow > 0) e.slow--; if (G.p.ge === e) return; track(e); if (e.kx || e.ky) { e.x += e.kx; e.y += e.ky; e.kx *= .75; e.ky *= .75; if (hyp(e.kx, e.ky) < .004) e.kx = e.ky = 0; } const ox = e.x, oy = e.y, k = G.t < (e.hold || 0) ? .08 : .4; e.x += (e.nx - e.x) * k; e.y += (e.ny - e.y) * k; keepIn(e); const v = hyp(e.x - ox, e.y - oy); e.moving = false;
    switch (e.s) {
      case 'spawn': if (++e.st === 1) dust(e.x, e.y, 6); if (e.st >= 34) { e.s = 'walk'; e.st = 0; } break;
      case 'walk': e.moving = v > .012; e.walk += v * 2.6; e.z = 0; break;
      case 'stun': if (e.lift > 0) { e.lift--; e.z = Math.sin(e.lift / 30 * Math.PI) * 52; } else e.z = 0; if (--e.st <= 0) { e.s = 'walk'; e.st = 0; } break;
      case 'hop': e.st++; e.z = lerp(e.z || 0, e.nz || 0, .4); break;
      case 'thrown': e.z = 26; e.st--; if (e.st < -10) { e.s = 'stun'; e.st = 20; } break;
      case 'atk': { const X = e.x, Y = e.y, L = e.at.leap; (e.at.ozel ? updBoss : updAtk)(e); if (L) { e.nx = e.x; e.ny = e.y; } else { e.x = X; e.y = Y; e.z = 0; } break; }
    }
  }
  /* kurucu gittiğinde eldeki düşmanlar olduğu gibi devralınır */
  function adopt() { for (const e of G.en) { e.hold = 0; e.cd = rnd(30, 80); e.vx = e.vx || 0; e.vy = e.vy || 0; e.hb = null; nid = Math.max(nid, (e.nid || 0) + 1); if (e.s === 'held' && G.p.ge !== e) { e.s = 'stun'; e.st = 20; } if (e.s === 'atk') { e.at = null; e.s = 'walk'; e.st = 0; } e.z = 0; } CO.gs = false; RUN.waves = []; RUN.w = 0; if (G.phase === 'intro') setPhase('fight'); }

  /* ---------- akış ---------- */
  let going = false;
  function follow(h, ack) {
    const r = h.r; if (!r) return; const id = nu(r[0], 0, 1e9) | 0, d = nu(r[2], 0, 99) | 0, ph = r[5]; if (going || UI.fading) return;
    if (RUN && RUN.over) bitti = runId; if (id && (id === bitti || G.mode === 'koy' && (ph === 'dead' || r[8]))) return;
    if (id && d && (id !== runId || !RUN || G.mode !== 'oda' || d !== RUN.d)) {
      if (id === runId && RUN && RUN.over) return; if (G.mode !== 'oda' && G.mode !== 'koy') return; if (G.mode === 'oda' && RUN && id === runId && d < RUN.d) return; const same = id === runId && RUN && G.mode === 'oda', net = { w: nu(r[4], 14, 36, 28), doors: String(r[6]).split(',').filter(k => ROOMS[k]).slice(0, 3), type: ROOMS[r[3]] ? r[3] : 'kart' }, A = clamp(nu(r[1], 0, 9) | 0, 0, ADVENTURES.length - 1);
      going = true; sfx('door'); UI.close(); UI.fade(() => { going = false; UI.closeAll(); if (!same) { UI.prep(); newRun(A); runId = id; SK.clear(); if (d > 1) late(d); } RUN.d = d - 1; const q = enterRoom(net.type, net); UI.cardRow(); return q; }); return;
    }
    if (!id) { if (G.mode === 'oda' && RUN && !RUN.over && !RUN.won && G.phase !== 'dead') { RUN.over = 1; setPhase('dead'); } return; } if (G.mode !== 'oda' || !RUN || RUN.over) return;
    if (h.e) applyFoes(h.e, ack); if (ph === 'fight' && G.phase === 'intro') setPhase('fight'); if (ph === 'bitti' && (G.phase === 'fight' || G.phase === 'intro')) { for (const e of G.en) if (e.s !== 'dead') killFoe(e, 0, 1); clearRoom(); } if (ph === 'dead' && G.phase !== 'dead' && !RUN.won) setPhase('dead'); if (r[7] && G.doors.length && !G.doors[0].open && G.phase === 'bitti') openDoors(true);
  }
  /* sonradan katılan, kaçırdığı odaların kartlarının yarısını rastgele alır */
  function late(d) { for (let i = 0; i < Math.min(4, d >> 1); i++) { const c = dealCards(0)[0]; if (c) RUN.cards[c.id] = (RUN.cards[c.id] || 0) + 1; } applyHero(G.p); G.p.hp = G.p.max; UI.toast('coop', 'Maceraya yetiştin', RUN.d ? '' : 'Kaçırdığın odalar için birkaç kart aldın'); }
  function down() { const p = G.p; p.rv = 0; sfx('die'); if (mates.some(r => r.s !== 'dead')) UI.say('Düştün', 'Bir arkadaşın yanında durursa kalkarsın', 2200); }
  function revive(r) { const p = G.p; if (p.s !== 'dead' || G.phase === 'dead') return; p.hp = Math.round(p.max * (r ? .35 : .25)); setState(p, 'idle'); p.inv = 100; p.z = 0; ring(p.x, p.y, 1.8, '#8fe3cf', 28, 10); sparks(p.x, p.y, 50, 18, '#8fe3cf', 1.3); say(p.x, p.y, 'ayağa kalktın', '#8fe3cf', 1.1); sfx('level'); }
  function flow() {
    const p = G.p; if (G.mode !== 'oda' || !RUN) return;
    if (p.s !== 'dead') for (const r of mates) { if (r.s === 'dead' && r.st > 20 && hyp(r.x - p.x, r.y - p.y) < 1.5 && (p.s === 'idle' || p.s === 'guard')) { r.rv++; if (r.rv % 30 === 1) sfx('hum'); if (r.rv >= 110) { r.rv = -60; G.stats.kaldir++; add(['r', r.peer]); say(r.x, r.y, 'kaldırdın', '#8fe3cf', 1); sfx('level'); } } else if (r.rv > 0) r.rv -= 2; else if (r.rv < 0) r.rv++; }
    if (G.phase === 'bitti' && p.s === 'dead' && G.phT > 30) revive(null);
    if (!CO.host) return; const all = [p, ...mates]; if (G.phase === 'fight' || G.phase === 'intro') { if (p.s === 'dead' && p.st > 40 && all.every(q => q.s === 'dead')) setPhase('dead'); return; }
    if (G.phase !== 'bitti' || RUN.won || RUN.going) return; const T = [...pl.values()].filter(r => r.place > 0 && r.run === runId);
    if (G.doors.length && !G.doors[0].open) { if (okD === RUN.d && T.every(r => r.place === RUN.d && r.ok === RUN.d) || G.phT > 60 * 75) openDoors(true); return; }
    const k = G.doors.findIndex(d => d.o >= 1 && all.every(q => at(q, d))); gate = k >= 0 && k === gateD && T.every(r => r.place === RUN.d) ? gate + 1 : 0; gateD = k; if (gate > 24) { gate = 0; RUN.going = true; sfx('door'); const t = G.doors[k].type; UI.fade(() => enterRoom(t)); }
  }
  const at = (q, d) => q.y < 1.7 && Math.abs(q.x - d.x) < 1.5;

  /* her oyun adımı */
  function stepC() {
    lastStep = now(); tick++; read(); if (!CO.on) return; const H = CO.host ? null : hostP(); for (const r of [...pl.values()]) play(r, H); if (!CO.on) return;
    for (const r of pl.values()) { // öteki oyuncuların canlandırması
      r.st++; if (r.inv > 0) r.inv--; r.z = lerp(r.z, r.nz || 0, .45); if (r.moving) r.walk += .17; if (r.cast) r.cast.t++; if (r.sh) { r.sh.t++; r.sh.x += (r.sh.nx - r.sh.x) * .35; r.sh.y += (r.sh.ny - r.sh.y) * .35; if (r.sh.t % 2 === 0) fx({ k: 'mote', x: r.sh.x, y: r.sh.y, z: 56, life: 10, col: '#9fe5dc' }); }
      if (r.s === 'dodge' && r.kk && r.st % 4 === 1 && mates.includes(r)) fx({ k: 'ghost', x: r.x, y: r.y, life: 12, col: '#9fd8f0', snap: { ...snapPose(r), kk: r.kk, noShield: r.noShield } }); if (r.mv && r.st > r.f[0] + r.f[1] + r.f[2] + 8) { r.s = 'idle'; r.mv = null; }
    }
    flow(); if (mv.size && tick % 3 === 0) { for (const [e, x] of mv) if (alive(e)) add(['m', e.nid, r2(x)]); mv.clear(); } if (tick % (G.mode === 'oda' ? 3 : 4) === 0) push(); if (tick % 20 === 0) { hudMates(); if (tick % 120 === 0) adv(); }
  }
  const mv = new Map();

  /* ---------- oyunun çağırdıkları ---------- */
  function hit(e, d, o, pw, M) {
    const hv = o.hs === 'heavy' || o.hs === 'power', a = [e.nid || 0, d, (pw ? 1 : 0) | (hv ? 2 : 0) | (o.fam === 'kabza' ? 4 : 0) | (o.lift ? 8 : 0) | (o.force ? 16 : 0), Math.round((o.stun || 0) * (pw ? RULES.power.stun : 1) * (o.fam === 'kabza' ? M.kabza : 1)), r2(o.kb || 0), r2(clamp(o.kx ?? 1, -1, 1)), r2(clamp(o.ky ?? 0, -1, 1))], slow = Math.max(o.slow || 0, M.buz && hv ? M.buz : 0), kan = Math.round(((M.kan && !hv && (o.melee || o.shot) ? M.kan : 0) + (o.kan || 0)) * M.hasar);
    if (!e.nid || G.mode !== 'oda') return; if (slow || kan) a.push(slow, kan); add(['h', ...a]);
  }
  function shot(o) { if (o.own || G.mode === 'menu') return; add(['s', SHK.indexOf(o.k), r2(o.x), r2(o.y), Math.round(o.vx * 1e3), Math.round(o.vy * 1e3), Math.round(o.left * 10), r2(o.r), o.boom ? 1 : 0, ...(o.col ? [o.col] : [])]); }
  function zoneC(o) { const i = ZNK.indexOf(o.k); if (i >= 0) add(['z', i, r2(o.x), r2(o.y), Math.round(o.r * 10), o.dur, Math.max(0, -o.t), o.pw ? 1 : 0]); }
  function fxC(o) { const i = FXK.indexOf(o.k); add(['f', i, r2(o.x), r2(o.y), i === 1 ? r2(o.x2) : i ? o.dir : r2(o.dx), i === 1 ? r2(o.y2) : i ? 0 : r2(o.dy), Math.round((o.len || 0) * 10), Math.round(o.w || 8), o.col]); }

  /* ---------- gösterge ---------- */
  let hk = ''; function hudMates() {
    const E = document.getElementById('mates'); if (!E) return; const L = CO.on ? [...pl.values()].filter(r => !r.first).sort((a, b) => a.ord - b.ord) : [], k = L.map(r => r.name + r.ord + Math.round(r.hp / r.max * 40) + (r.s === 'dead' ? 'x' : '') + (r.place === place())).join('|') + G.mode; if (k === hk) return; hk = k; E.hidden = !L.length || G.mode === 'menu'; E.textContent = '';
    for (const r of L) { const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'), i = document.createElement('i'); b.textContent = (r.name || 'Oyuncu') + (r.s === 'dead' ? ', düştü' : r.place !== place() ? r.place > 0 ? `, ${r.place}. odada` : ', köyde' : ''); d.style.setProperty('--c', color(r)); i.style.width = clamp(r.hp / r.max, 0, 1) * 100 + '%'; if (r.s === 'dead') d.className = 'dustu'; s.append(i); d.append(b, s); E.append(d); }
  }
  const color = r => COLS[(r.ord | 0) % COLS.length];
  return {
    connect, create, join, leave, open, down, held, puppet, step: stepC, hit, shot, zone: zoneC, fx: fxC, ev: a => { if (CO.gs) add(a); else if (a[0] === 'p') add(a); }, move(e, x) { mv.set(e, (mv.get(e) || 0) + x); }, color, at, adv, hudMates,
    pl, get link() { return link(); }, get url() { return location.origin + location.pathname + '?oda=' + code; }, get ag() { return lobby; }, get state() { return state; }, get code() { return code; }, get nick() { return nick; }, set nick(v) { nick = txt(v, 14); try { localStorage.setItem('savas-prototipi-ad', nick); } catch (e) { } qn = Math.floor(qn / 20) * 20 + 19; },
    get ord() { return ord; }, okay() { okD = RUN.d; }, get waiting() { return okD === RUN?.d; }, begin() { runId = 1 + Math.floor(Math.random() * 1e8); okD = 0; SK.clear(); },
    board: () => [{ me: 1, name: nick || 'Sen', ord: Math.max(0, ord), d: Math.round(G.stats.dealt), k: G.stats.kill, top: Math.round(G.stats.top), res: G.stats.kaldir }, ...SK.values()].sort((a, b) => b.d - a.d), room0() { okD = 0; gate = 0; ev = ev.filter(e => e[1] !== 'z' && e[1] !== 's'); }, refresh() { qn = Math.floor(qn / 20) * 20 + 19; }
  };
})()));
