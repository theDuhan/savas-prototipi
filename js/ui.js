'use strict';
/* Arayüz, girdi ve ana döngü */
{
  const $ = i => document.getElementById(i), DEF = { ...CFG }, STORE = 'savas-prototipi-2';
  let started = false, tried = {}, weapon = 'sword', acc = 1, prev = 0, hudKey = '';
  const loop = () => G.mode === 'koy' || G.mode === 'oda', W1 = () => loop() ? wpn() : weapon;

  /* kayıt: yalnızca bu tarayıcıda */
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ cfg: CFG, tried, weapon, look })); } catch (e) { } };
  const load = d => { if (!d) return; for (const k in DEF) if (typeof d.cfg?.[k] === typeof DEF[k]) CFG[k] = d.cfg[k]; tried = d.tried || {}; if (WEAPONS[d.weapon]) weapon = d.weapon; if (d.look) setLook(d.look); };
  try { load(JSON.parse(localStorage.getItem(STORE))); } catch (e) { }

  /* silah simgeleri ve portreler: oyundaki parçaların kendisi */
  function icon(cv, w) {
    const d = 2, W = cv.clientWidth || 92, H = cv.clientHeight || 44, p = KIT.wpn[w], q = 1 / p.k; cv.width = W * d; cv.height = H * d; const c = cv.getContext('2d'); c.scale(d, d); c.translate(W / 2, H / 2);
    const [g, s, x, y] = { sword: [-.3, .098, -330, 0], rapier: [-.3, .094, -370, 0], wand: [-.3, .115, -130, 0], shield: [0, .112, 0, 0], bow: [-.2, .125, -100, -10] }[w]; c.rotate(g); c.scale(s, s); c.translate(x, y); c.imageSmoothingQuality = 'high';
    if (w === 'bow') Art.put(c, KIT.wpn.bolt, 0, -24); Art.put(c, p, 0, 0); if (w === 'bow') { c.lineWidth = 12; c.lineCap = 'round'; c.strokeStyle = INK; c.beginPath(); c.moveTo(252, -182); c.lineTo(46, -22); c.lineTo(252, 182); c.stroke(); } void q;
  }
  function portrait(cv, q) { const d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth || 80, H = cv.clientHeight || W, s = W / 580, p = Art.bust(q, s * d * 1.05); cv.width = W * d; cv.height = H * d; const c = cv.getContext('2d'); c.scale(d * s, d * s); c.imageSmoothingQuality = 'high'; if (p.hat) { c.translate(150, 112 * H / W); c.scale(.74, .74); } c.translate(304, 520 * H / W); for (const k of ['body', 'plume', 'head']) if (p[k]) Art.put(c, p[k], k === 'body' ? 10 : k === 'plume' ? -49 : 0, k === 'body' ? 362 : k === 'plume' ? -284 : 0); }

  /* silah çubuğu ve seçim */
  const pickHtml = WKEYS.map(k => `<button data-w="${k}" aria-pressed="false"><canvas></canvas><span><b>${WEAPONS[k].n}</b>${WEAPONS[k].ask}</span></button>`).join('');
  $('pick').innerHTML = pickHtml;
  $('ws').innerHTML = WKEYS.map((k, i) => `<button class="w" data-w="${k}" aria-pressed="false"><canvas></canvas><em>${i + 1}</em><span>${WEAPONS[k].n}</span></button>`).join('');
  function choose(k) {
    if (loop()) return movesPanel(); weapon = k; if (G.p) { if (started) setWeapon(k); else G.p.w = k; }
    document.querySelectorAll('[data-w]').forEach(b => b.setAttribute('aria-pressed', b.dataset.w === (started && G.p ? G.p.w : k))); movesPanel(); save();
  }
  document.querySelectorAll('[data-w]').forEach(b => b.addEventListener('click', () => { Snd.on(); choose(b.dataset.w); b.blur(); }));

  /* tuş rozetleri: panelde ve kombo şeridinde aynı dil */
  const KEY = { L: '<kbd class="kl">J</kbd>', H: '<kbd class="kh">K</kbd>', S: '<kbd class="ks">L</kbd>', D: '<kbd class="kd">Boşluk</kbd>', '>': '<i>ileri</i>', '<': '<i>ters yön</i>', 'H*': '<kbd class="kh">K<u>tut</u></kbd>', 'S+': '<kbd class="ks">L<u>üst üste</u></kbd>' };
  const chips = UI.chips = t => t.split(' ').map(k => KEY[k]).join('');
  const pathChips = k => chips(k.replace(/^!/, '').replace(/^f/, 'D>').replace(/^b/, 'D<').split('').join(' '));

  /* karakter ekranı */
  let heroOpen = false, stash = null;
  const race = () => Art.RACES[look.race], sw = (k, cols, cur, n) => `<div class="sw">${cols.map((c, i) => `<button data-k="${k}" data-v="${i}" aria-pressed="${i === cur}" aria-label="${n} ${i + 1}" style="background:${c}"></button>`).join('')}</div>`, op = (k, list, cur) => `<div class="op">${list.map(([v, n]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${v === cur}">${n}</button>`).join('')}</div>`;
  const YN = [[1, 'Var'], [0, 'Yok']], FIT = [['zirh', 'Şövalye'], ['siper', 'Military Magician']];
  function heroPanel() {
    const L = look, R = race(), dr = L.race === 'dragonborn', g = (t, h, w) => `<div${w ? ' class="wide"' : ''}><h2>${t}</h2>${h}</div>`;
    $('hRace').innerHTML = Object.entries(Art.RACES).map(([k, r]) => `<button data-k="race" data-v="${k}" aria-pressed="${k === L.race}"><canvas></canvas>${r.n}</button>`).join('');
    $('hOpt').innerHTML = g(dr ? 'Pul rengi' : 'Ten rengi', sw('skin', R.skin, L.skin, 'Ten')) + g('Göz rengi', sw('eye', R.eye, L.eye, 'Göz')) +
      (dr ? '' : g('Saç', op('hair', Art.HAIR, L.hair), 1) + g('Saç rengi', sw('hairc', Art.HAIRC, L.hairc, 'Saç'), 1)) + (R.horn ? g('Boynuz', op('horn', Art.HORN, L.horn), dr ? 0 : 1) : '') + (R.tail ? g('Kuyruk', op('tail', YN, L.tail)) : '') + (dr ? '' : g('Sakal', op('beard', YN, L.beard))) +
      g('Kıyafet', op('fit', FIT, L.fit), 1) + g(L.fit === 'zirh' ? 'Kumaş rengi' : 'Astar rengi', sw('cloth', Art.CLOTH, L.cloth, 'Kumaş'), 1) + g(L.fit === 'zirh' ? 'Miğfer' : 'Şapka', op('helm', YN, L.helm)) + (L.fit === 'zirh' ? g('Pelerin', op('cape', YN, L.cape)) : '');
    [...$('hRace').querySelectorAll('canvas')].forEach((c, i) => { const k = Object.keys(Art.RACES)[i], r = Art.RACES[k]; portrait(c, { ...L, race: k, helm: 0, skin: k === L.race ? L.skin : 0, eye: k === L.race ? L.eye : 0, skin2: r }); });
  }
  function faces() { const n = race().n; $('meTxt').textContent = n + ', ' + FIT.find(q => q[0] === look.fit)[1]; if (!$('start').hidden) portrait($('me').firstChild, look); if (started) portrait($('face'), look); if (KIT.wpn) document.querySelectorAll('[data-w=shield] canvas').forEach(c => c.clientWidth && icon(c, 'shield')); }
  $('hero').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k, v = b.dataset.v, L = { ...look, [k]: k === 'race' || k === 'hair' || k === 'horn' || k === 'fit' ? v : +v }; if (k === 'fit') { L.helm = 1; if (v === 'siper' && L.cloth === 0) L.cloth = 1; } if (k === 'race') { L.helm = 0; if (v !== look.race) L.skin = L.eye = 0; } if (['skin', 'eye', 'hair', 'hairc', 'horn', 'beard'].includes(k)) L.helm = k === 'eye' ? L.helm : 0; Snd.on(); const at = b.dataset; setLook(L); heroPanel(); save(); $('hero').querySelector(`[data-k="${at.k}"][data-v="${at.v}"]`)?.focus({ preventScroll: true }); });
  $('hRnd').onclick = () => { const r = a => Math.floor(Math.random() * a), k = Object.keys(Art.RACES)[r(4)], R = Art.RACES[k]; setLook({ race: k, skin: r(R.skin.length), eye: r(R.eye.length), hair: Art.HAIR[r(4)][0], hairc: r(Art.HAIRC.length), horn: Art.HORN[r(3)][0], beard: r(3) === 0, helm: 0, cape: r(4) > 0, cloth: r(Art.CLOTH.length), tail: 1, fit: r(3) ? 'zirh' : 'siper' }); heroPanel(); save(); };
  UI.say = (a, b, ms) => banner(a, b, ms);
  function openHero() { heroOpen = true; stash = [G.en, $('pause').hidden, $('start').hidden]; G.en = []; $('pause').hidden = $('start').hidden = true; G.lock = loop(); clearInput(); $('near').hidden = true; $('mats').hidden = true; for (const i of ['tl', 'tr', 'bar', 'touch', 'pMoves', 'pSet']) { $(i).dataset.was = $(i).hidden ? '1' : ''; $(i).hidden = true; } $('hero').hidden = false; heroPanel(); aimMenu(1); }
  function closeHero() { heroOpen = false; $('hero').hidden = true; G.en = stash[0]; $('pause').hidden = stash[1]; $('start').hidden = stash[2]; for (const i of ['tl', 'tr', 'bar', 'touch', 'pMoves', 'pSet']) $(i).hidden = !!$(i).dataset.was; menuCam = null; aimMenu(1); if (started) { zoom = G.mode === 'koy' ? 1.18 : 1; fit(); ready(); $('cv').focus(); } if (loop()) G.lock = false; CO.refresh(); if (G.mode === 'koy') { $('mats').hidden = false; UI.near(G.near); } faces(); }
  UI.hero = openHero;
  $('me').onclick = openHero; $('toHero').onclick = openHero; $('hOk').onclick = closeHero;

  /* kombo paneli */
  function movesPanel() {
    const W = WEAPONS[W1()], t = tried[W1()] || {}, done = W.list.filter(r => t[r[1]]).length, lp = loop(), open = n => !lp || comboOpen(n);
    $('pMoves').innerHTML = `<h2>${lp ? FORMS[PF.eq].n + (PF.edge ? ' +' + PF.edge : '') : W.n}</h2><p><b>Güçlü vuruş:</b> ${W.rule}</p><p>${lp ? `${W.n} ustalığı ${mastery()}. Bu silahla dövüştükçe yeni kombolar açılır.` : `${done}/${W.list.length} kombo yapıldı`}</p>` + W.list.map(([keys, node, id, txt]) => {
      const u = lp && !open(node) && UNLOCKS[W1()].find(q => q[1].includes(node)); if (u) return `<div class="mv kapali"><span class="ch">${chips(keys)}</span><span class="num">ustalık ${u[0]}</span><span><b>${id ? MOVES[id].n : u[3]}</b></span></div>`;
      const m = MV(id), d = m && m.d ? m.d + (m.full && m.full.d && m.full.d !== m.d ? '-' + m.full.d : '') : '';
      return `<div class="mv${t[node] ? ' done' : ''}" data-k="${node}"><span class="ch">${chips(keys)}</span><span class="num">${d}</span><span>${m ? `<b>${m.n}.</b> ` : ''}${txt}</span></div>`;
    }).join('');
  }
  let lastMove = null;
  onMove = (id, key) => {
    const t = tried[W1()] ||= {}; if (key && !t[key]) { t[key] = 1; movesPanel(); save(); }
    const r = [...$('pMoves').querySelectorAll('.mv')].find(q => q.dataset.k === key); if (r) { r.classList.add('hit'); setTimeout(() => r.classList.remove('hit'), 420); r.scrollIntoView?.({ block: 'nearest' }); }
    if (id) lastMove = { id, key: key || '', t: G.t };
  };

  /* kombo şeridi: yaptığın dizi ve buradan devam edebileceklerin */
  let comboKey = '';
  function ticker() {
    const p = G.p, E = $('combo'); if (!started || !p || !CFG.hints) { if (comboKey) { comboKey = ''; E.innerHTML = ''; } return; }
    const live = p.path && (p.s === 'move' || p.s === 'cast' || p.ct > 0), fist = p.w === 'shield' && G.shield, T = treeOf(p); void fist; let h = '';
    UI.moves = movesPanel; if (live && lastMove && MOVES[lastMove.id]) {
      const next = ['L', 'H'].map(b => { let v = T[p.path + b]; if (!v) return ''; if (v[0] === '=') v = T[v.slice(1)]; const id = v[0] === 'C' ? v.slice(1) : v; return MOVES[id] ? `<span class="nx">${KEY[b]}${MV(id).n}</span>` : ''; }).join('');
      h = `<span class="now">${/^(ra|lk)/.test(p.path) ? '' : pathChips(p.path)}<b>${p.s === 'cast' && p.cast ? MOVES[p.cast.id].n : MV(lastMove.id).n}</b></span>${next}`;
    }
    if (h !== comboKey) { comboKey = h; E.innerHTML = h; }
  }

  /* ayarlar */
  const SL = [['speed', 'Oyun hızı', .25, 1, .05, v => Math.round(v * 100) + '%'], ['stop', 'Darbe donması', 0, 2, .1, v => Math.round(v * 100) + '%'], ['buffer', 'Tuş belleği', 4, 24, 1, v => v + ' kare'], ['perfect', 'Son anda dodge penceresi', 4, 14, 1, v => v + ' kare'], ['foeDmg', 'Düşman hasarı', 0, 2, .1, v => Math.round(v * 100) + '%'], ['crowd', 'Düşman kalabalığı', .5, 2, .25, v => '%' + Math.round(v * 100)], ['deep', '2.5D derinliği', 0, 1, .1, v => v ? '%' + Math.round(v * 100) : 'düz görünüm']];
  const CK = [['tele', 'Düşman saldırı alanını göster'], ['hints', 'Kombo ipuçları'], ['boxes', 'Vuruş alanlarını göster'], ['god', 'Ölümsüz ol'], ['dummyHits', 'Kukla saldırsın'], ['sound', 'Ses'], ['fps', 'Kare hızını göster']];
  function setPanel() {
    $('pSet').innerHTML = '<h2>Ayarlar</h2><p>Oynarken değiştir, beğendiğin değerleri kopyala.</p>' +
      SL.map(([k, n, a, b, s, f]) => `<label class="row" for="s-${k}"><span>${n}</span><output id="o-${k}">${f(CFG[k])}</output><input type="range" id="s-${k}" min="${a}" max="${b}" step="${s}" value="${CFG[k]}"></label>`).join('') +
      CK.map(([k, n]) => `<label class="row" for="s-${k}"><span>${n}</span><input type="checkbox" id="s-${k}"${CFG[k] ? ' checked' : ''}></label>`).join('') +
      '<div class="btns"><button class="btn" id="cCopy">Değerleri kopyala</button><button class="btn" id="cReset">Sıfırla</button><button class="btn" id="cWipe">Köy kaydını sil</button></div>';
    for (const [k, , , , , f] of SL) $('s-' + k).addEventListener('input', e => { CFG[k] = +e.target.value; $('o-' + k).textContent = f(CFG[k]); save(); });
    for (const [k] of CK) $('s-' + k).addEventListener('change', e => { CFG[k] = e.target.checked; save(); });
    $('cWipe').addEventListener('click', e => { const b = e.target; if (b.dataset.ok) { PF = newProfile(); saveProfile(); b.textContent = 'Silindi'; b.dataset.ok = ''; if (G.mode === 'oda' || G.mode === 'koy') enterVillage(); return; } b.dataset.ok = '1'; b.textContent = 'Emin misin? Bir daha bas'; setTimeout(() => { if (b.dataset.ok) { b.dataset.ok = ''; b.textContent = 'Köy kaydını sil'; } }, 3000); });
    $('cReset').addEventListener('click', () => { Object.assign(CFG, DEF); save(); setPanel(); });
    $('cCopy').addEventListener('click', async e => { const txt = SL.map(([k, n, , , , f]) => `${n}: ${f(CFG[k])}`).join('\n'); try { await navigator.clipboard.writeText(txt); e.target.textContent = 'Kopyalandı'; } catch (x) { e.target.textContent = 'Kopyalanamadı'; } setTimeout(() => e.target.textContent = 'Değerleri kopyala', 1400); });
  }
  function panel(id) { let open = null; for (const [p, b] of [['pMoves', 'bMoves'], ['pSet', 'bSet']]) { const on = p === id && $(p).hidden; $(p).hidden = !on; $(b).setAttribute('aria-pressed', on); if (on) open = $(p); } padR = open && innerWidth > 760 ? open.offsetWidth + 16 : 0; }
  $('bMoves').onclick = e => { panel('pMoves'); e.currentTarget.blur(); }; $('bSet').onclick = e => { panel('pSet'); e.currentTarget.blur(); };

  /* akış */
  function banner(a, b, ms) { $('ban').children[0].textContent = a; $('ban').children[1].textContent = b; $('ban').classList.add('on'); clearTimeout(banner.t); if (ms) banner.t = setTimeout(() => $('ban').classList.remove('on'), ms); }
  onPhase = ph => {
    if (loop()) { if (ph === 'intro') banner(RUN.type === 'reis' ? 'Yağmacı Reisi' : ADV().n, RUN.type === 'reis' ? 'Avlunun hâkimi' : `${RUN.d}. oda`, RUN.type === 'reis' ? 1900 : 1200); if (ph === 'dead') banner('Düştün', '', 1900); if (ph === 'bitti' && RUN && RUN.type === 'reis') { banner('Reis devrildi!', '', 2600); Snd.play('win'); } return; }
    const W = WAVES[G.wave];
    if (ph === 'intro') banner(W.n, waveText(G.list), 1500);
    if (ph === 'clear') { banner('Temizlendi', `+${RULES.waveHeal} can`, 1500); Snd.play('win'); }
    if (ph === 'dead') banner('Düştün', 'Dalga baştan başlıyor', 2000);
    if (ph === 'win') { Snd.play('win'); setTimeout(showEnd, 700); }
  };
  function showEnd() {
    const s = G.stats, E = $('end'); if (G.phase !== 'win') return; $('eKim').hidden = $('eLoop').hidden = true; $('eWave').hidden = false; $('eMat').innerHTML = ''; E.querySelector('h2').textContent = 'Üç dalga bitti'; E.querySelector('p').textContent = `${WEAPONS[G.p.w].n} ile bitirdin.`;
    E.querySelector('dl').innerHTML = [['Süre', (s.t / 60).toFixed(1).replace('.', ',') + ' sn'], ['Verdiğin hasar', s.dealt], ['Aldığın hasar', Math.round(s.taken)], ['Güçlü vuruş', s.power], ['Son anda dodge ve karşılama', s.perfect]].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); E.hidden = false;
  }
  const ready = () => { clearTimeout(rebuildT); buildKits(); extraKits(); bakeStart(); if (!SP.full) warm(); }; // takımlar savaşa girmeden hazır olsun, ortasında değil
  function play(mode, wave = 0) {
    Snd.on(); started = true; menuCam = null; clearInput(); for (const i of ['start', 'end', 'pause']) $(i).hidden = true; for (const i of ['tl', 'tr', 'bar']) $(i).hidden = false; $('touch').hidden = !matchMedia('(pointer:coarse)').matches;
    if (G.p) G.p.w = weapon; RUN = null; G.lock = false; G.near = null; setBlade(''); setScene('sis'); zoom = 1; fit(); ready(); begin(mode, wave); loopHud(false); $('where').textContent = mode === 'train' ? 'Antrenman' : ''; $('ws').querySelectorAll('canvas').forEach((c, i) => icon(c, WKEYS[i])); choose(weapon); faces(); $('cv').focus();
    if (mode === 'train') { banner('Antrenman', 'Kuklalar ölmez, hareketleri dene', 1700); if ($('pMoves').hidden && innerWidth > 900) panel('pMoves'); }
  }
  /* köy ve macera ekranı */
  function loopHud(on) { $('ws').hidden = on; $('crow').hidden = !on || G.mode !== 'oda'; CO.hudMates(); $('xpb').hidden = !on; $('mats').hidden = G.mode !== 'koy'; $('res').hidden = G.mode === 'koy'; $('near').hidden = true; $('restart').textContent = on ? 'Macerayı bırak' : 'Dalgayı baştan al'; $('restart').hidden = G.mode === 'koy' || G.mode === 'train'; $('boss').hidden = true; hudKey = ''; if (on) UI.matsTop(); document.querySelector('#pads [data-b=L]').textContent = 'Hafif'; }
  UI.show = () => { // köy açıldı
    Snd.on(); started = true; menuCam = null; wantBoss = false; G.near = null; if (KIT.foe && KIT.foe.reis) { delete KIT.foe.reis; } clearInput(); for (const i of ['start', 'end', 'pause', 'deal']) $(i).hidden = true; for (const i of ['tl', 'tr', 'bar']) $(i).hidden = false; $('touch').hidden = !matchMedia('(pointer:coarse)').matches; if (!$('pMoves').hidden) panel('pMoves'); zoom = 1.18; fit(); clearTimeout(rebuildT); buildKits(); extraKits(); camX = X(G.p.x); camY = gy(G.p.y) - 70; loopHud(true); movesPanel(); faces(); $('cv').focus();
    if (!PF.seen.koy) { PF.seen.koy = 1; saveProfile(); banner('Köy', 'Sefer kapısından maceraya çık', 2600); }
  };
  UI.prep = () => { wantBoss = true; zoom = 1; fit(); loopHud(true); ready(); $('crow').hidden = false; $('mats').hidden = true; $('res').hidden = false; $('restart').hidden = false; };
  UI.pause0 = () => { $('pause').hidden = true; G.paused = false; };
  const toVillage = () => { G.paused = false; $('pause').hidden = true; UI.fade(() => enterVillage()); };
  $('goKoy').onclick = () => { Snd.on(); UI.fade(() => enterVillage()); };
  $('goFree').onclick = () => { const on = $('free').hidden; $('free').hidden = !on; $('goFree').setAttribute('aria-expanded', on); if (on) $('pick').querySelectorAll('canvas').forEach((c, i) => icon(c, WKEYS[i])); aimMenu(); };
  function menu() {
    if (CO.on) CO.leave('');
    if (RUN) for (const i of G.items) takeItem(i); saveProfile(); RUN = null; G.lock = false; G.near = null; G.items = []; G.doors = []; G.prize = null; G.trees = G.vm = null; Object.assign(RM, { x0: 0, x1: AW, y0: 0, y1: AH }); wantBoss = false; setBlade(''); setScene('sis'); UI.close(); loopHud(false); $('deal').hidden = true; $('koyTxt').textContent = PF.runs ? `Seviye ${PF.lv}, ${FORMS[PF.eq].n}${PF.edge ? ' +' + PF.edge : ''}` : 'Köyden maceraya çık, güçlen, Reis’i devir';
    started = false; G.mode = 'menu'; G.phase = 'idle'; G.paused = false; G.en = []; G.sh = []; G.zones = []; G.fx = []; G.num = []; G.shield = null; G.p = newPlayer(weapon); G.p.x = 16.8; G.p.y = 4.6;
    for (const [k, x, y] of [['raider', 19.9, 6.2], ['guard', 20.8, 3], ['archer', 23.2, 5]]) { const e = spawnFoe(k, x, y); e.s = 'walk'; e.face = -1; }
    for (const i of ['tl', 'tr', 'bar', 'end', 'pause', 'pMoves', 'pSet', 'touch']) $(i).hidden = true; for (const b of ['bMoves', 'bSet']) $(b).setAttribute('aria-pressed', false); $('ban').classList.remove('on'); $('start').hidden = false; padR = 0; aimMenu(1); $('pick').querySelectorAll('canvas').forEach((c, i) => icon(c, WKEYS[i])); choose(weapon); faces();
  }
  function pause(v) { if (!started || G.phase === 'win' || G.phase === 'dead' && loop() || !$('end').hidden || CO.on && UI.fading) return; G.paused = v && !CO.on; if (CO.on) { G.lock = v; $('restart').textContent = G.mode === 'koy' || !CO.host ? 'Odadan ayrıl' : 'Macerayı bırak'; $('restart').hidden = false; } $('pause').querySelector('p').textContent = v && CO.on ? 'Birlikte oynarken oyun durmaz, arkadaşların dövüşmeye devam ediyor.' : 'Devam etmek için P\'ye bas ya da düğmeyi kullan.'; $('pause').hidden = !v; clearInput(); if (!v) $('cv').focus(); }
  UI.pause = pause; $('goWave').onclick = () => play('wave'); $('goTrain').onclick = () => play('train'); $('again').onclick = () => play('wave'); $('toStart').onclick = $('toStart2').onclick = menu; $('resume').onclick = () => pause(false); $('restart').onclick = () => { if (CO.on && (G.mode === 'koy' || !CO.host)) { const run = G.mode === 'oda'; pause(false); CO.leave(''); $('restart').hidden = !run; if (run) toVillage(); return; } if (G.mode === 'oda') { pause(false); RUN.going = true; endRun(false); } else play(G.mode, G.wave); }; $('bPause').onclick = () => pause(true); { const k = UI.linkCode(); if (k) { $('goCoop').querySelector('b').textContent = 'Odaya katıl'; $('goCoop').querySelector('span').textContent = 'Oda ' + k; $('goCoop').classList.add('go'); $('goKoy').classList.remove('go'); } } $('goCoop').onclick = () => { Snd.on(); UI.fade(() => { const r = enterVillage(); setTimeout(() => { if (G.mode === 'koy' && !UI.open) UI.panel('kamp'); }, 420); return r; }); };

  /* klavye ve fare */
  const DIR = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' }, ACT = { KeyJ: 'L', KeyK: 'H', KeyL: 'S', Space: 'D' }, keys = {};
  const axes = () => { inp.dx = G.lock ? 0 : (keys.r ? 1 : 0) - (keys.l ? 1 : 0); inp.dy = G.lock ? 0 : (keys.d ? 1 : 0) - (keys.u ? 1 : 0); };
  let locked = false; const relock = () => { if (locked !== !!G.lock) { locked = !!G.lock; axes(); } };
  /* açık ekranda ok ve WASD ile düğmeler arasında gezinme, J ile seçme */
  let navRoot = null; UI.pad = e => { navRoot = e; };
  function nav(k) { if (!navRoot) return; const L = [...navRoot.querySelectorAll('button:not([disabled])')].filter(b => b.offsetParent), i = L.indexOf(document.activeElement); if (!L.length) return; if (k === 'ok') return void (i >= 0 ? L[i] : L[0]).click(); const j = i < 0 ? 0 : (i + (k === 'u' || k === 'l' ? -1 : 1) + L.length) % L.length; L[j].focus(); L[j].scrollIntoView({ block: 'nearest' }); sfx('ui'); }
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (e.target.tagName === 'INPUT' && e.target.type === 'text') { if (c === 'Escape' || c === 'Enter') { e.preventDefault(); e.target.blur(); UI.pad($('panel')); } return; }
    if (heroOpen) { if (c === 'Escape') closeHero(); return; }
    if (!started) { if (c === 'Enter' && document.activeElement.tagName !== 'BUTTON') $('goKoy').click(); return; }
    if (navRoot) { if (UI.deal && /^(Digit|Numpad)[1-3]$/.test(c)) return void (!e.repeat && UI.pickCard(+c.slice(-1) - 1)); if (c === 'Escape' && UI.open) return UI.close(); if (DIR[c]) { keys[DIR[c]] = true; e.preventDefault(); nav(DIR[c]); } else if ((c === 'KeyJ' || c === 'KeyE') && !e.repeat) { e.preventDefault(); nav('ok'); } return; }
    if (/^(INPUT)$/.test(document.activeElement.tagName) && document.activeElement.type === 'range' && /Arrow/.test(c)) return;
    if (DIR[c] || ACT[c]) { e.preventDefault(); if (e.repeat) return; if (DIR[c]) { keys[DIR[c]] = true; axes(); } else if (!G.paused) press(ACT[c]); return; }
    if (e.repeat) return; const n = c.match(/^(?:Digit|Numpad)([1-5])$/);
    if (n) { if (!loop()) choose(WKEYS[n[1] - 1]); } else if (c === 'KeyE' || c === 'Enter') { if (G.mode === 'koy') loopPress(); } else if (c === 'KeyM') panel('pMoves'); else if (c === 'KeyO') panel('pSet'); else if (c === 'KeyP' || c === 'Escape') pause($('pause').hidden); else if (loop()) return; else if (c === 'KeyR') play(G.mode, G.wave); else if (c === 'KeyT') play(G.mode === 'train' ? 'wave' : 'train');
  });
  addEventListener('keyup', e => { const c = e.code; if (DIR[c]) { keys[DIR[c]] = false; axes(); } if (ACT[c]) release(ACT[c]); });
  const lose = () => { for (const k in keys) keys[k] = false; clearInput(); if (started && !G.paused && G.phase !== 'win' && (G.mode === 'wave' || G.mode === 'oda') && !UI.busy() && !CO.on) pause(true); };
  addEventListener('blur', lose); addEventListener('pagehide', saveProfile); document.addEventListener('visibilitychange', () => { if (document.hidden) { lose(); saveProfile(); } });
  $('cv').addEventListener('contextmenu', e => e.preventDefault());
  let mouse = null;
  $('cv').addEventListener('mousedown', e => { if (!started || G.paused || matchMedia('(pointer:coarse)').matches) return; $('cv').focus(); mouse = e.button === 2 ? 'H' : 'L'; press(mouse); });
  addEventListener('mouseup', () => { if (mouse) release(mouse); mouse = null; });

  /* dokunmatik */
  { const S = $('stick'), k = S.firstChild; const mv = e => { const r = S.getBoundingClientRect(), x = (e.clientX - r.left - 66) / 50, y = (e.clientY - r.top - 66) / 50, l = Math.max(1, hyp(x, y)); inp.dx = Math.abs(x) < .25 ? 0 : x / l; inp.dy = Math.abs(y) < .25 ? 0 : y / l; k.style.transform = `translate(${x / l * 40}px,${y / l * 40}px)`; };
    S.addEventListener('pointerdown', e => { S.setPointerCapture(e.pointerId); mv(e); }); S.addEventListener('pointermove', e => { if (S.hasPointerCapture(e.pointerId)) mv(e); }); const up = () => { inp.dx = inp.dy = 0; k.style.transform = ''; }; S.addEventListener('pointerup', up); S.addEventListener('pointercancel', up);
    $('pads').querySelectorAll('button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); press(b.dataset.b); }); const off = () => release(b.dataset.b); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); }); }

  /* gamepad */
  const pad = {}; let padOn = false;
  function pollPad() {
    let g = null; try { g = [...(navigator.getGamepads?.() || [])].find(q => q && q.connected); } catch (e) { } if (!g) return;
    const b = i => !!g.buttons[i]?.pressed, dz = v => Math.abs(v) < .3 ? 0 : v; let x = dz(g.axes[0] || 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), y = dz(g.axes[1] || 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    if (navRoot) { const q = x < -.5 ? 'l' : x > .5 ? 'r' : y < -.5 ? 'u' : y > .5 ? 'd' : ''; if (q !== pad.nav) { pad.nav = q; if (q) nav(q); } } if (G.lock) x = y = 0; if (x || y) { padOn = true; inp.dx = clamp(x, -1, 1); inp.dy = clamp(y, -1, 1); } else if (padOn) { padOn = false; axes(); }
    for (const [i, a] of [[2, 'L'], [3, 'H'], [0, 'D'], [5, 'S'], [7, 'S']]) { const d = b(i); if (d && !pad[i] && navRoot) { if (a === 'L' || a === 'D') nav('ok'); else if (a === 'H') UI.close(); } else if (d && !pad[i] && started && !G.paused) press(a); if (!d && pad[i]) release(a); pad[i] = d; }
    if (b(9) && !pad[9] && !heroOpen) started ? pause(!G.paused) : $('goKoy').click(); pad[9] = b(9);
  }

  /* gösterge */
  function hud() {
    const p = G.p; if (!started || !p) return; const q = clamp(p.hp / p.max, 0, 1) * 100, w = p.w, H = $('hp').children, az = q < 30; if ($('hp').classList.contains('az') !== az) $('hp').classList.toggle('az', az);
    const cd = MOVES[{ sword: 'lsG', rapier: 'raR', wand: 'waB', shield: 'shK', bow: 'arR' }[w]], id = Object.keys(MOVES).find(k => MOVES[k] === cd), left = p.cd[id] || 0; let x = '';
    if (w === 'sword') x = p.power > 0 && p.M.sonan ? '<span class="hot">Güçlü vuruş hazır</span>' : `<span>Kabza, sonra ağır</span>`;
    if (w === 'rapier') x = p.boost > 0 ? '<span class="hot">Hızlandın</span>' : '<span>Parlayan taraftan vur</span>';
    if (w === 'wand') x = `<span>Kıvılcım</span><span class="pips">${[0, 1, 2].map(i => `<i class="${runes(p) > i ? 'on' : ''}"></i>`).join('')}</span>` + (p.cast && p.s !== 'cast' ? '<span class="hot">Ağırla sürdür</span>' : '') + (p.back ? '<span class="hot">Skill: geri dön</span>' : '');
    if (w === 'shield') x = `<span>${p.broke ? 'Siper kırık' : 'Siper'}</span><span class="m"><i style="width:${Math.round(p.guard / RULES.guard.max * 100)}%"></i></span>` + (p.power > 0 ? '<span class="hot">Güçlü vuruş hazır</span>' : G.shield ? (G.shield.near && G.shield.near <= RULES.catch.win ? '<span class="hot">K: yakala</span>' : G.shield.back ? '<span>Kalkan dönüyor</span>' : '<span>L: geri çağır</span>') : '');
    if (w === 'bow') x = `<span class="ammo">${Array.from({ length: RULES.ammo }, (_, i) => `<i class="${i < p.ammo ? 'on' : ''}"></i>`).join('')}</span>` + (p.ammo ? '' : '<span class="hot">Boş</span>') + '<span>L: doldur</span>';
    const lp = loop(); if (w !== 'bow' && !G.shield && (!lp || comboOpen('S'))) x += `<span>Skill ${left > 0 ? Math.ceil(left / 60) + ' sn' : 'hazır'}</span>`;
    const B = G.mode === 'oda' && G.en.find(e => e.K.boss && e.s !== 'dead'); if (!!B === $('boss').hidden) $('boss').hidden = !B; if (B) { const v = Math.max(0, B.hp / B.mx * 100).toFixed(1); if ($('boss').dataset.v !== v) { $('boss').dataset.v = v; $('bossI').style.width = v + '%'; $('bossL').style.width = v + '%'; } }
    const key = q.toFixed(1) + p.max + x + G.wave + G.mode + G.en.length + (lp ? PF.xp + '/' + PF.lv + PF.pts + (RUN ? RUN.d : '') : ''); if (key === hudKey) return; hudKey = key;
    H[0].style.width = `calc((100% - 8px) * ${q / 100})`; H[1].style.width = q + '%'; H[2].textContent = loop() ? `${Math.ceil(p.hp)}/${p.max}` : Math.ceil(p.hp); $('res').innerHTML = x;
    if (lp) { $('where').textContent = G.mode === 'koy' ? `Köy, seviye ${PF.lv}${PF.pts ? `, ${PF.pts} puan` : ''}` : `${ADV().n}, oda ${RUN.d}/${ADV().oda}`; $('xpI').style.width = PF.xp / levelNeed(PF.lv) * 100 + '%'; $('xpT').textContent = PF.lv; } else $('where').textContent = G.mode === 'train' ? 'Antrenman' : `${WAVES[G.wave].n}, ${G.en.filter(e => e.s !== 'dead').length} düşman`;
  }

  /* 60'ın altına düşen kareler çoğalırsa çözünürlüğü bir basamak azalt; işe yaramıyorsa geri al ve bir süre dokunma */
  const Tn = { n: 0, late: 0, old: -1, wait: 0, skip: 40, tries: 0, f: 0, ft: 0, wm: 0 }, STEPS = [1, .85, .7, .55];
  function tune(ms) {
    if (CFG.fps) { Tn.f++; Tn.ft += ms; Tn.wm = Math.max(Tn.wm, ms); if (Tn.ft > 1000) { $('fps').hidden = false; $('fps').textContent = `${Math.round(Tn.f * 1000 / Tn.ft)} FPS, en uzun kare ${Math.round(Tn.wm)} ms, çözünürlük %${Math.round(QUAL * 100)}`; Tn.f = Tn.ft = Tn.wm = 0; } } else if (!$('fps').hidden) $('fps').hidden = true;
    if (!started || G.paused || document.hidden || ms > 250) { Tn.skip = 30; return; } if (Tn.skip > 0) { Tn.skip--; return; } if (Tn.wait > 0) { Tn.wait--; return; }
    if (ms > 21.5) Tn.late++; if (++Tn.n < 90) return; const a = Tn.late / 90, i = STEPS.indexOf(QUAL); Tn.n = Tn.late = 0;
    const set = q => { QUAL = q; fit(); Tn.skip = 20; };
    if (Tn.old >= 0 && a > Tn.old * .75) { set(STEPS[Math.max(0, i - 1)]); Tn.old = -1; Tn.wait = 1200 * ++Tn.tries; return; } // çözünürlük sorun değilmiş
    if (a > .12 && i < STEPS.length - 1) { Tn.old = a; set(STEPS[i + 1]); } else Tn.old = -1;
  }

  /* döngü: oyun 60 karelik sabit adımla ilerler. Ekran 60 Hz ise her kareye tam bir adım düşer; 75, 120, 144 Hz'de ve kare kaçınca
     iki adımın arası çizilir, hareket takılmaz */
  const mov = () => { const L = [...G.en, ...G.sh, ...mates]; if (G.p) L.push(G.p); if (G.shield) L.push(G.shield); return L; };
  function between(a) {
    const L = mov(), S = []; for (const o of L) { if (o.px === undefined || hyp(o.x - o.px, o.y - o.py) > 1.4) continue; S.push(o, o.x, o.y, o.z); o.x = lerp(o.px, o.x, a); o.y = lerp(o.py, o.y, a); if (o.z !== undefined && o.pz !== undefined) o.z = lerp(o.pz, o.z, a); }
    render(); for (let i = 0; i < S.length; i += 4) { const o = S[i]; o.x = S[i + 1]; o.y = S[i + 2]; o.z = S[i + 3]; }
  }
  function frame(t) {
    requestAnimationFrame(frame); const raw = t - prev, on = !G.paused && !window.__hold; prev = t; tune(raw); pollPad(); relock(); fdt = clamp(raw * .06, 0, 6);
    if (on) {
      let d = clamp(raw * .06, 0, 6); if (Math.abs(d - Math.round(d)) < .12 && d > .5) { d = Math.round(d); if (acc < 1) acc = Math.min(1, acc + .03); } acc += d * (CO.on ? 1 : CFG.speed); let n = 0;
      while (acc > 1.0001 && n++ < 6) { for (const o of mov()) { o.px = o.x; o.py = o.y; o.pz = o.z; } step(); acc--; } if (n > 6) acc = 1;
    }
    if (BJ.length && !menuCam) bakeTick(5);
    if (heroOpen && G.paused) G.t++;
    if (on && acc < .985) between(acc); else render(); hud(); ticker();
  }
  /* giriş ekranında kamera boş kalan alana bakar */
  function aimMenu(cut) {
    if (started && !heroOpen) return; setP(); const r = $(heroOpen ? 'hero' : 'start').firstElementChild.getBoundingClientRect(), low = r.width > innerWidth * .9, z = heroOpen ? (low ? 2 : 3.7) / depth(G.p.y) : low ? .88 : 1.75; if (z !== zoom) { zoom = z; fit(); }
    menuCam = { cx: heroOpen ? G.p.x : 19.5, cy: heroOpen ? G.p.y : 4.6, up: heroOpen ? 62 : 46, x: low ? 0 : r.width / 2, y: low ? r.top / 2 - innerHeight / 2 + 12 : 0, solo: heroOpen, cut };
  }
  addEventListener('resize', () => { fit(); aimMenu(); }); new ResizeObserver(() => { fit(); aimMenu(); }).observe($('game'));
  initDraw($('cv')); setPanel();
  const boot = d => { if (d && d.pf) loadProfile(d.pf); if (d && d.cfg) { load(d); setPanel(); } menu(); if (d && d.on) { if (d.mode === 'koy' || d.mode === 'oda') enterVillage(); else play(d.mode === 'train' ? 'train' : 'wave', clamp(d.wave | 0, 0, WAVES.length - 1)); } sceneImg('koy'); requestAnimationFrame(frame); };
  window.claude?.hot?.snapshot?.(() => ({ cfg: CFG, tried, weapon, look, pf: PF, on: started, mode: G.mode, wave: G.wave }));
  if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data);
}
