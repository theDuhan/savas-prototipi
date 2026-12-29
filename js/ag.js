'use strict';
/* Davetsiz birlikte oyun. Sayfa Claude dışında açılınca (GitHub Pages gibi) coop.js'in kullandığı "room" yeteneğinin yerini tutar.
   Oyuncular WebRTC ile doğrudan birbirine bağlanır (PeerJS). PeerJS'in ücretsiz sunucusu yalnızca tanıştırır, oyun verisi oradan geçmez.
   Kapı: odayı yürüten kişi, oda kodunu adres olarak açık tutar. Yeni gelen kapıya sorar, içeridekilerin listesini alır ve her birine bağlanır.
   Birbirine doğrudan bağlanamayan iki kişinin arasını odayı yürüten taşır.
   Deneme için: ?gecikme=100 yapay gecikme ekler, ?sunucu=adres:port başka bir tanıştırma sunucusu kullanır. */
const AG = (() => {
  const Q = new URLSearchParams(location.search), PRE = 'savas-co1-', MAX = 4, ID = /^[a-z0-9]{10}$/, GEC = Math.min(1000, +Q.get('gecikme') || 0), now = () => performance.now();
  const hata = code => Object.assign(new Error(code), { code });
  const opts = () => { const s = Q.get('sunucu'); if (!s) return { debug: 0 }; const [host, port] = s.split(':'); return { debug: 0, host, port: +port || 443, path: '/', secure: !port || +port === 443 }; };
  const newId = () => [...crypto.getRandomValues(new Uint8Array(10))].map(v => 'abcdefghijklmnopqrstuvwxyz0123456789'[v % 36]).join('');
  const parse = s => { try { const o = typeof s === 'string' && s.length < 16000 ? JSON.parse(s) : null; return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
  const lib = () => window.Peer ? Promise.resolve(true) : new Promise(ok => { const s = document.createElement('script'); s.src = 'js/peerjs.min.js'; s.onload = () => ok(!!window.Peer); s.onerror = () => { s.remove(); ok(false); }; document.head.append(s); });

  async function open(ver) {
    if (typeof RTCPeerConnection === 'undefined' || !(await lib())) return null;
    const me = newId(), peer = new Peer(PRE + me, opts()), wait = new Map(); // wait: adres -> cevap bekleyen arama
    const con = new Map(), far = new Map(), tries = new Map(); // con: doğrudan bağlı olanlar, far: haberi yürütenden gelenler
    let up = false, code = '', mine = {}, seq = 0, sentAt = 0, timer = null, snap = null, door = null, asking = false, fails = 0, told = new Map(), onPeers = () => { }, onLost = () => { };
    const started = new Promise(ok => { const t = setTimeout(() => ok(false), 12000); peer.on('open', () => { up = true; clearTimeout(t); ok(true); }); peer.on('error', e => { if (e.type === 'peer-unavailable') { for (const [k, f] of wait) if (String(e.message).endsWith(k)) f(); return; } if (!up) { clearTimeout(t); ok(false); } }); });
    peer.on('disconnected', () => { setTimeout(() => { if (!peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch (e) { } }, 2500); });
    if (!(await started)) { peer.destroy(); return null; }

    const changed = () => { snap = null; onPeers(); }, raw = (c, s) => { const f = () => { if (c.open) try { const d = c.dataChannel; if (!d || d.bufferedAmount < 60000) c.send(s); } catch (e) { } }; GEC ? setTimeout(f, GEC * (.4 + Math.random() * .2)) : f(); };
    const links = () => [...con].filter(([, h]) => h.c.open).map(([k]) => k);
    function drop(id) { const h = con.get(id); con.delete(id); far.delete(id); if (h) { try { h.c.close(); } catch (e) { } changed(); if (door) relay(id, JSON.stringify({ r: id, bye: 1 })); } }
    function relay(id, s) { for (const [k, h] of con) if (k !== id && !h.b.has(id)) raw(h.c, s); }
    function take(id, h, s) {
      const m = parse(s); if (!m) return; h.t = now(); if (m.r !== undefined) { // yürütenin taşıdığı haber
        if (!ID.test(m.r) || m.r === me || (con.has(m.r) && con.get(m.r).c.open)) return; if (m.bye) { if (far.delete(m.r)) changed(); return; } const f = far.get(m.r); if (!m.o || typeof m.o !== 'object' || (f && m.n <= f.n) || (!f && con.size + far.size >= MAX - 1)) return; far.set(m.r, { n: +m.n || 0, o: m.o, t: now() }); snap = null; if (!f) changed(); return;
      }
      if (m.bye) return drop(id); if (!(m.n > h.n) || !m.o || typeof m.o !== 'object') return; const first = !h.o; h.n = m.n; h.o = m.o; h.b = new Set((Array.isArray(m.b) ? m.b : []).filter(k => ID.test(k)).slice(0, MAX)); snap = null; if (first) changed(); if (door) relay(id, JSON.stringify({ r: id, n: m.n, o: m.o }));
    }
    function hook(c, id, ok) {
      const h = { c, t: now(), n: 0, o: null, b: new Set() }; c.on('open', () => { if (!code || (!con.has(id) && con.size >= MAX - 1)) { c.close(); return; } far.delete(id); con.set(id, h); h.t = now(); raw(c, JSON.stringify({ n: seq, b: links(), o: mine })); ok && ok(true); });
      c.on('data', s => { if (con.get(id) === h || (con.has(id) && c.open)) take(id, con.get(id), s); }); const end = () => { if (con.get(id) === h) drop(id); ok && ok(false); }; c.on('close', end); c.on('error', end);
    }
    function dial(id) { return new Promise(res => { const k = PRE + id, done = v => { clearTimeout(t); wait.delete(k); res(v); }, t = setTimeout(() => done(false), 12000); wait.set(k, () => done(false)); const c = peer.connect(k, { reliable: false, serialization: 'raw', metadata: { k: code } }); if (!c) return done(false); hook(c, id, done); }); }
    peer.on('connection', c => { const id = String(c.peer).slice(PRE.length), m = c.metadata || {}; if (!code || m.k !== code || !ID.test(id)) { c.on('open', () => c.close()); return; } hook(c, id); });

    /* kapı: oda kodunu tutan adres */
    function hold(k) {
      return new Promise(ok => {
        const d = new Peer(PRE + k, opts()); let on = false; const no = () => { if (!on) { d.destroy(); ok(false); } }, t = setTimeout(no, 12000);
        d.on('open', () => { if (on) return; clearTimeout(t); if (code !== k) { d.destroy(); return ok(false); } on = true; door = d; ok(true); }); d.on('error', no); d.on('disconnected', () => { if (on) setTimeout(() => { if (!d.destroyed && d.disconnected) try { d.reconnect(); } catch (e) { } }, 2500); });
        d.on('connection', c => c.on('open', () => { const id = c.metadata && c.metadata.ben, t0 = now(); for (const [q, v] of told) if (t0 - v > 15000 || con.has(q)) told.delete(q); const ids = [...new Set([...links(), ...told.keys()])].filter(q => q !== id); const a = !ID.test(id) || c.metadata.v !== ver ? { hata: 'surum' } : ids.length >= MAX - 1 ? { hata: 'dolu' } : { liste: [me, ...ids] }; if (a.liste) told.set(id, t0); raw(c, JSON.stringify(a)); setTimeout(() => c.close(), 4000); }));
      });
    }
    function ask(k) {
      return new Promise((ok, no) => {
        const a = PRE + k, c = peer.connect(a, { reliable: true, serialization: 'raw', metadata: { ben: me, v: ver } }), end = f => { clearTimeout(t); wait.delete(a); f(); }, t = setTimeout(() => end(() => { try { c.close(); } catch (e) { } no(hata('engel')); }), 16000); wait.set(a, () => end(() => no(hata('yok')))); if (!c) return end(() => no(hata('engel')));
        c.on('data', s => { const m = parse(s); if (!m) return; end(() => { setTimeout(() => c.close(), 200); m.hata ? no(hata(m.hata === 'dolu' ? 'dolu' : 'surum')) : ok((Array.isArray(m.liste) ? m.liste : []).filter(q => ID.test(q) && q !== me).slice(0, MAX - 1)); }); });
      });
    }

    /* gönderme: her seferinde son hâlin tamamı gider, eskisi beklenmez */
    function flush() { clearTimeout(timer); timer = null; sentAt = now(); seq++; const s = JSON.stringify({ n: seq, b: links(), o: mine }); for (const h of con.values()) raw(h.c, s); }
    function reset() { clearTimeout(timer); timer = null; for (const [, h] of con) { const c = h.c; raw(c, '{"bye":1}'); setTimeout(() => c.close(), 400 + GEC); } con.clear(); far.clear(); tries.clear(); told.clear(); if (door) door.destroy(); door = null; code = ''; mine = {}; fails = 0; snap = null; }
    setInterval(() => {
      if (!code) return; const t = now(); for (const [k, h] of [...con]) if (t - h.t > 8000) drop(k); for (const [k, f] of far) if (t - f.t > 5000) { far.delete(k); changed(); }
      const all = new Set(far.keys()); for (const h of con.values()) for (const k of h.b) all.add(k); for (const k of all) { if (k === me || con.has(k) || me < k) continue; const q = tries.get(k) || { n: 0, t: 0 }; if (q.n < 3 && t - q.t > 14000) { tries.set(k, { n: q.n + 1, t }); dial(k); } }
    }, 1000);
    addEventListener('pagehide', () => { for (const h of con.values()) try { h.c.send('{"bye":1}'); } catch (e) { } if (door) door.destroy(); peer.destroy(); });

    const row = (k, o) => ({ peer: k, sameTab: k === me, kind: 'viewer', presence: o });
    const room = {
      peers: () => snap || (snap = [row(me, mine), ...[...con].filter(([, h]) => h.o).map(([k, h]) => row(k, h.o)), ...[...far].filter(([k]) => !con.has(k)).map(([k, f]) => row(k, f.o))]),
      async presence(p) { if (!code) return; mine = { ...mine }; for (const k in p) if (p[k] === null || p[k] === undefined) delete mine[k]; else mine[k] = p[k]; snap = null; if (now() - sentAt > 24) flush(); else if (!timer) timer = setTimeout(flush, 25); },
      leave() { reset(); changed(); }
    };
    return {
      p2p: true, me, connected: () => up && !peer.destroyed, onConnection() { }, onPeers(f) { onPeers = f; }, set onLost(f) { onLost = f; }, peers: () => [], async presence() { },
      /* odayı kur (yeni) ya da koda katıl; olmazsa hata kodu: alinmis, yok, dolu, surum, engel */
      async oda(k, yeni) {
        reset(); code = k; try { if (yeni) { if (!(await hold(k))) throw hata(peer.disconnected ? 'engel' : 'alinmis'); return room; } const ids = await ask(k); if (!ids.length) throw hata('yok'); const rest = Promise.all(ids.slice(1).map(dial)); if (!(await dial(ids[0]))) throw hata('engel'); await Promise.race([rest, new Promise(r => setTimeout(r, 2500))]); return room; } catch (e) { reset(); throw e; }
      },
      /* odayı yürüten kişi değişince kapıyı yenisi devralır; kapı uzun süre başkasındaysa ve yanında kimse yoksa asıl kopan sensindir */
      async kapi() { if (!code || door || asking) return; asking = true; const k = code, ok = await hold(k); asking = false; if (ok || code !== k) { fails = 0; return; } if (++fails > 3 && !con.size) { fails = 0; onLost(); } },
      kapat() { if (door) { door.destroy(); door = null; } }, get dogrudan() { return links(); }, get tasinan() { return [...far.keys()]; }, _kes(id) { const h = con.get(id); if (h) h.c.close(); }
    };
  }
  return { open };
})();
