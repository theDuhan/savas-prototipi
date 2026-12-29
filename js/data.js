'use strict';
/* Bütün sayılar burada. Kare = 1/60 saniye, birim = karakterin genişliği.
   Hareket: f:[hazırlık, vuruş, toparlanma], d:hasar, box:[arka, ön, yarım derinlik] ya da r:yarıçap,
   stun:sersemletme, kb:savurma, step:ileri adım, hs:darbe donması türü,
   multi:{n, every}: aynı hareketin tekrar vuruşu, full: ağır tuşu dolana kadar tutulunca değişen değerler */
const RULES = {
  hp: 100, speed: 5,
  arena: { w: 36, h: 15 },
  dodge: { frames: 24, dist: 3, inv: 14, atk: 8, grace: 10 },
  power: { dmg: 1.75, stun: 2 },
  stop: { light: 3, kabza: 5, heavy: 6, power: 9 },
  hurt: { stun: 18, inv: 30, kb: .7 },
  combo: 26,                      // hareket bittikten sonra kombonun açık kaldığı kare
  hold: { full: 20, max: 34 },    // tutulan ağır saldırının dolması
  kabza: { max: 3, immune: 120 },
  open: { back: 14, boost: 90, mult: 1.2 },
  guard: { cut: .2, max: 60, perfect: 8, broken: 60, regen: 12 },
  held: 90,                       // Shield gücünün kaldığı süre
  catch: { near: 2.5, frames: 24, win: 14 }, // dönen kalkan: son near birimi hep frames karede alır, son win karede ağırla yakalanır
  recall: { v: .42, d: 8 },       // geri çağrılan kalkanın hızı (kare başına birim) ve dönüş hasarı
  assist: 25,                     // kalkan fırlatmaları: bastığın yönün bu kadar derece yanındaki düşmana kıvrılır
  ammo: 8, far: 5,                // Arbalet: şarjör ve uzak sayılan mesafe
  longCast: 60, resume: 60,
  drop: { wS3: 6, wS4: 5, rain: 6 }, // göktaşı, kara delik ve ok yağmurunun düştüğü uzaklık
  waveHeal: 40
};

const MOVES = {
  /* ---------- Long Sword ---------- */
  ls1: { n: 'Namlu kesiği', f: [6, 4, 12], d: 12, box: [-.2, 2, .85], stun: 18, kb: .25, step: .4, hs: 'light' },
  ls2: { n: 'Ters kesik', f: [6, 4, 12], d: 12, box: [-.2, 2, .85], stun: 18, kb: .25, step: .4, hs: 'light' },
  ls3: { n: 'Dikey kesik', f: [6, 4, 12], d: 16, box: [0, 2.1, .7], stun: 24, kb: .5, step: .5, hs: 'light' },
  lk1: { n: 'Kabza', f: [4, 3, 10], d: 8, box: [0, 1.7, .75], stun: 60, kb: .15, step: .7, hs: 'kabza', fam: 'kabza' },
  lk2: { n: 'Dirsek', f: [4, 3, 10], d: 9, box: [0, 1.7, .75], stun: 60, kb: .15, step: .7, hs: 'kabza', fam: 'kabza' },
  lkb: { n: 'Arkaya kabza', f: [4, 3, 9], d: 8, box: [-1.9, 0, .85], stun: 60, kb: .15, hs: 'kabza', fam: 'kabza', back: true },
  lsH: { n: 'İki elle biçme', f: [14, 5, 20], d: 30, box: [-.4, 2.3, 1.4], stun: 30, kb: 1, step: .7, hs: 'heavy', heavy: true, full: { d: 42, box: [-.6, 2.7, 1.7], kb: 1.7 } },
  lsY: { n: 'Yarım kılıç', f: [11, 4, 18], d: 24, box: [0, 2.6, .55], stun: 30, kb: .5, step: 1, hs: 'heavy', heavy: true, pierce: true, full: { d: 36, box: [0, 3.7, .7] } },
  lsS: { n: 'Pervane', f: [9, 7, 16], d: 16, r: 1.95, stun: 24, kb: .4, hs: 'heavy', heavy: true, spin: true, full: { d: 14, f: [9, 21, 18], multi: { n: 3, every: 7 }, drift: .6 } },
  lsU: { n: 'Yükselen biçme', f: [8, 4, 18], d: 22, box: [-.2, 2, .95], stun: 46, kb: .3, step: .6, hs: 'heavy', heavy: true, lift: true, full: { d: 34 } },
  lsK: { n: 'Kabza yağmuru', f: [5, 12, 13], d: 6, box: [0, 1.8, .85], stun: 60, kb: .1, step: .8, hs: 'kabza', fam: 'kabza', multi: { n: 3, every: 4 }, full: { f: [5, 24, 13], multi: { n: 6, every: 4 } } },
  lsB: { n: 'Dev biçme', f: [11, 5, 22], d: 28, box: [-.7, 2.8, 1.6], stun: 34, kb: 2.2, step: 1, hs: 'heavy', heavy: true, full: { d: 42, box: [-1, 3.3, 2] } },
  lsO: { n: 'Omuz atma', f: [5, 6, 12], d: 10, box: [0, 1.2, .8], stun: 60, kb: .2, step: 2, hs: 'kabza', fam: 'kabza', stopOnHit: true },
  lsT: { n: 'Dönüş kesiği', f: [6, 4, 12], d: 14, box: [-.4, 2.3, 1.15], stun: 22, kb: .4, step: 2, hs: 'light' },
  lsG: { n: 'Kap ve fırlat', f: [7, 4, 16], d: 10, d2: 20, jab: 6, box: [0, 1.7, .8], hs: 'kabza', step: .8, cd: 360, grab: true },

  /* ---------- Rapier ---------- */
  ra1: { n: 'Saplama', f: [3, 2, 8], d: 8, box: [0, 2.5, .45], stun: 13, kb: .1, step: .2, hs: 'light' },
  ra2: { n: 'Saplama', f: [3, 2, 8], d: 8, box: [0, 2.5, .45], stun: 13, kb: .1, step: .2, hs: 'light' },
  ra3: { n: 'Saplama', f: [3, 2, 8], d: 8, box: [0, 2.5, .45], stun: 13, kb: .1, step: .2, hs: 'light' },
  ra4: { n: 'Saplama', f: [3, 2, 8], d: 8, box: [0, 2.5, .45], stun: 18, kb: .4, step: .3, hs: 'light' },
  raG: { n: 'Geçiş', f: [3, 6, 7], d: 10, box: [-.4, 1, .75], stun: 18, kb: 0, dash: 3.2, aimed: true, hs: 'light', through: true, turn: true },
  raF: { n: 'Saplama yağmuru', f: [5, 12, 11], d: 6, box: [0, 2.7, .6], stun: 16, kb: .05, step: .5, hs: 'light', multi: { n: 3, every: 4 }, full: { f: [5, 28, 11], multi: { n: 7, every: 4 } } },
  raL: { n: 'Uzun hamle', f: [8, 7, 15], d: 20, box: [-.4, 1, .7], stun: 28, kb: .2, dash: 4.2, aimed: true, hs: 'heavy', through: true, full: { d: 32, dash: 5.8 } },
  raH: { n: 'Hamle', f: [0, 6, 16], d: 20, box: [-.2, 1.5, .6], stun: 24, kb: .5, dash: 3, hs: 'heavy' },
  raP: { n: 'Kusursuz hamle', f: [0, 6, 14], d: 26, box: [-.6, 1.5, .8], stun: 34, kb: 0, dash: 3.6, hs: 'heavy', through: true, turn: true },
  raD: { n: 'Adım saplaması', f: [4, 4, 9], d: 6, box: [0, 2.5, .5], stun: 13, kb: .1, step: 1.1, hs: 'light', multi: { n: 2, every: 2 } },
  raS: { n: 'Sıçrayıp dalış', f: [12, 4, 16], d: 20, r: 1.4, stun: 36, kb: .4, hs: 'heavy', jump: 2.4, holdAt: 2, full: { d: 30, r: 1.9 } },
  raB: { n: 'Geri sıçrama', f: [6, 4, 14], d: 14, box: [-.2, 2.4, 1], stun: 20, kb: .3, step: .8, hop: 3, hs: 'light', slow: 120, seek: true },
  raT: { n: 'Dönüş saplaması', f: [5, 3, 9], d: 12, box: [0, 2.7, .55], stun: 20, kb: .2, step: 2, hs: 'light' },
  raC: { n: 'Çember kesiği', f: [6, 5, 13], d: 15, r: 2, stun: 22, kb: .5, hs: 'light', slow: 90, spin: true, full: { d: 14, f: [6, 14, 13], multi: { n: 2, every: 7 }, r: 2.3 } },
  raK: { n: 'Karşı hamle', f: [6, 6, 15], d: 22, box: [-.4, 1, .75], stun: 30, kb: .2, dash: 3.6, aimed: true, hs: 'heavy', through: true, turn: true, full: { d: 34, dash: 4.8 } },
  raR: { n: 'Karşılama', f: [4, 20, 20], d: 20, cd: 480, riposte: true },
  raR2: { n: 'Karşı atak', f: [0, 8, 12], d: 20, hs: 'power' },
  raQ: { n: 'Seri saplama', f: [2, 2, 5], d: 7, box: [0, 2.7, .7], stun: 16, kb: .05, hs: 'light' },

  /* ---------- Wand ---------- */
  wa1: { n: 'Kıvılcım', f: [5, 1, 9], d: 6, shot: 'spark', walk: .4 },
  wa2: { n: 'Kıvılcım', f: [5, 1, 9], d: 6, shot: 'spark', walk: .4 },
  wa3: { n: 'Kıvılcım', f: [5, 1, 9], d: 7, shot: 'spark', walk: .4 },
  waP: { n: 'Asa itişi', f: [5, 3, 12], d: 6, box: [0, 2.3, 1.3], stun: 34, kb: 2.8, hs: 'light', wave: true },
  waF: { n: 'Yelpaze', f: [4, 1, 12], d: 5, shot: 'fan', walk: .4 },
  waT: { n: 'İten dalga', f: [5, 3, 12], d: 8, box: [0, 3.6, 1.5], stun: 40, kb: 3, hs: 'light', wave: true },
  wS1: { n: 'Alev mızrağı', f: [0, 3, 14], d: 22, cast: 22 },
  wS2: { n: 'Buz halkası', f: [0, 4, 14], d: 32, r: 3, cast: 46, slow: 120 },
  wS3: { n: 'Göktaşı', f: [0, 6, 14], d: 52, r: 3, cast: 75 },
  wS4: { n: 'Kara delik', f: [0, 4, 14], d: 24, r: 2.8, cast: 38 },
  wS5: { n: 'Yıldırım zinciri', f: [0, 4, 14], d: 13, chain: 5, cast: 60 },
  wS6: { n: 'Rün tuzağı', f: [0, 2, 10], d: 28, r: 1.7, cast: 16 },
  waB: { n: 'Işınlanma', cd: 360, dist: 4 },

  /* ---------- Shield ---------- */
  sh1: { n: 'Kenar vuruşu', f: [6, 4, 10], d: 9, box: [0, 1.7, .8], stun: 18, kb: .2, step: .5, hs: 'light' },
  sh2: { n: 'Yumruk', f: [5, 4, 10], d: 9, box: [0, 1.7, .7], stun: 18, kb: .2, step: .5, hs: 'light' },
  sh3: { n: 'Seken kalkan', f: [7, 1, 12], d: 10, toss: { hits: 3, per: 1, v: 15, range: 7 } },
  shB: { n: 'Kalkan darbesi', f: [8, 4, 15], d: 16, box: [0, 1.8, .95], stun: 28, kb: 2, step: .7, hs: 'heavy', parry: true, full: { d: 26, kb: 3.4, stun: 50 } },
  shG: { n: 'Yere çakma', f: [10, 4, 16], d: 18, r: 2, stun: 40, kb: .6, hs: 'heavy', parry: true, slam: true, full: { d: 28, r: 3 } },
  shR: { n: 'Hücum', f: [4, 16, 12], d: 12, box: [0, 1.1, .8], stun: 26, kb: .4, step: 4, hs: 'light', carry: true },
  shU: { n: 'Aparkat', f: [7, 4, 16], d: 18, box: [-.1, 1.7, .9], stun: 48, kb: .2, step: .5, hs: 'heavy', parry: true, lift: true, full: { d: 28 } },
  shS: { n: 'Sıçrayıp çakılma', f: [12, 4, 18], d: 22, r: 2, stun: 45, kb: .7, hs: 'heavy', jump: 3, holdAt: 2, slam: true, full: { d: 30, r: 2.6 } },
  shT: { n: 'Dönen kenar', f: [6, 5, 12], d: 14, r: 1.8, stun: 24, kb: .4, step: 2.8, hs: 'light', spin: true },
  shV: { n: 'Kalkan kasırgası', f: [7, 18, 12], d: 8, r: 1.8, stun: 20, kb: .1, hs: 'light', spin: true, multi: { n: 3, every: 6 }, drift: .7, full: { f: [7, 36, 12], multi: { n: 6, every: 6 } } },
  shO: { n: 'Yörünge', f: [8, 1, 10], d: 8, orbit: 90, full: { orbit: 170 } },
  shK: { n: 'Kalkan fırlatma', f: [6, 1, 10], d: 10, cdIn: 60, toss: { line: true, v: 18, range: 9 } },
  sf1: { n: 'Yumruk', f: [4, 3, 8], d: 6, box: [0, 1.5, .7], stun: 16, kb: .15, step: .4, hs: 'light' },
  sf2: { n: 'Tekme', f: [4, 3, 8], d: 6, box: [0, 1.6, .7], stun: 18, kb: .4, step: .4, hs: 'light' },
  sfH: { n: 'Uçan diz', f: [6, 5, 12], d: 16, box: [0, 1.3, .85], stun: 40, kb: .5, step: 1.9, hs: 'heavy' },

  /* ---------- Arbalet ---------- */
  ar1: { n: 'Ok', f: [5, 1, 11], d: 9, bolt: { v: 26, range: 13 }, stun: 14, kb: .35, hs: 'light', walk: .6, am: 1 },
  ar2: { n: 'Ok', f: [5, 1, 11], d: 9, bolt: { v: 26, range: 13 }, stun: 14, kb: .35, hs: 'light', walk: .6, am: 1 },
  ar3: { n: 'Ok', f: [5, 1, 11], d: 10, bolt: { v: 26, range: 13 }, stun: 18, kb: .6, hs: 'light', walk: .6, am: 1 },
  arN: { n: 'Nişanlı atış', f: [0, 1, 16], d: 22, beam: 14, stun: 30, kb: .9, hs: 'heavy', walk: .4, am: 1 },
  arE: { n: 'Ayak oku', f: [7, 1, 12], d: 10, bolt: { v: 26, range: 13 }, stun: 16, kb: 0, hs: 'light', slow: 150, walk: .5, am: 1, full: { d: 16, stun: 70 } },
  arF: { n: 'Yelpaze', f: [8, 1, 13], d: 8, bolt: { v: 24, range: 8, fan: 3 }, stun: 22, kb: .9, hs: 'light', walk: .4, am: 2, full: { bolt: { v: 24, range: 9, fan: 6 } } },
  arX: { n: 'Patlayan ok', f: [10, 1, 15], d: 24, bolt: { v: 20, range: 12, boom: 1.9 }, stun: 34, kb: 1.2, hs: 'heavy', walk: .3, am: 2, full: { d: 34, bolt: { v: 20, range: 13, boom: 2.7 } } },
  arK: { n: 'Kayarak atış', f: [4, 1, 11], d: 10, bolt: { v: 26, range: 13 }, stun: 18, kb: .4, step: 1.2, hs: 'light', am: 1 },
  arJ: { n: 'Geri sıçrayıp seri atış', f: [6, 13, 10], d: 8, bolt: { v: 26, range: 13 }, volley: { n: 3, every: 5 }, stun: 14, kb: .2, hop: 2.8, hs: 'light', am: 3, full: { f: [6, 23, 10], volley: { n: 5, every: 5 } } },
  arT: { n: 'Dönüp atış', f: [6, 1, 11], d: 12, bolt: { v: 26, range: 13 }, stun: 20, kb: .6, hs: 'light', am: 1 },
  arY: { n: 'Ok yağmuru', f: [9, 1, 14], d: 6, rain: { r: 2.1, n: 5 }, hs: 'light', am: 3, full: { rain: { r: 2.4, n: 9 } } },
  arG: { n: 'Geri tepmeli atış', f: [7, 2, 16], d: 20, box: [0, 2.9, 1.3], stun: 34, kb: 1.6, hop: 4, hs: 'heavy', blast: true, am: 1, full: { d: 32, hop: 5.4 } },
  arR: { n: 'Doldur', f: [6, 1, 9], reload: true, walk: .85 }
};

/* Kombo ağacı. L hafif, H ağır, S skill; f = dodge'dan ileri, b = dodge'dan ters yöne.
   '=LL' o düğümden devam et, '@' özel durum, 'C' büyü başlat */
const COMBOS = {
  sword: { L: 'ls1', LL: 'ls2', LLL: 'ls3', H: 'lsH', LH: 'lk1', LHH: 'lsH', LHL: 'lk2', LHLH: 'lsB', LLH: 'lsY', LLLH: 'lsS', fL: 'lsO', fLH: 'lsU', fLL: '=LL', fH: 'lsY', bL: 'lsT', bLH: 'lsK', bLHH: 'lsH', bLL: '=LL', bH: 'lsB', S: 'lsG' },
  rapier: { L: 'ra1', LL: 'ra2', LLL: 'ra3', LLLL: 'ra4', H: '@charge', LH: 'raG', LHL: '=L', LHH: 'raG', LLH: 'raF', LLLH: 'raL', fL: 'raD', fLH: 'raS', fLL: '=LL', fH: 'raB', bL: 'raT', bLH: 'raC', bLL: '=LL', bH: 'raK', S: 'raR' },
  wand: { L: 'wa1', LL: 'wa2', LLL: 'wa3', H: 'waP', LH: 'CwS1', LLH: 'CwS2', LLLH: 'CwS3', fL: 'waF', fLH: 'CwS4', fLL: '=LL', fH: 'waP', bL: 'waT', bLH: 'CwS5', bLL: '=LL', bH: 'CwS6', S: '@blink' },
  shield: { L: 'sh1', LL: 'sh2', LLL: 'sh3', H: '@guard', LH: 'shB', LHL: '=LL', LLH: 'shG', fL: 'shR', fLH: 'shU', fLHL: '=LL', fLL: '=LL', fH: 'shS', bL: 'shT', bLH: 'shV', bLL: '=LL', bH: 'shO', S: 'shK' },
  fists: { L: 'sf1', LL: 'sf2', LH: 'sfH', LLH: 'sfH', H: 'sfH', fL: 'sfH', fH: 'sfH', bL: 'sf2', bH: 'sfH' },
  bow: { L: 'ar1', LL: 'ar2', LLL: 'ar3', H: '@aim', LH: 'arE', LLH: 'arF', LLLH: 'arX', fL: 'arK', fLH: 'arJ', fLL: '=LL', fH: 'arG', bL: 'arT', bLH: 'arY', bLL: '=LL', bH: 'arG', S: 'arR' }
};

/* Panel: [tuşlar, ağaçtaki yeri, hareket, ne yapar]. Tuşlar: L H S D, > ileri, < ters yön, H* tut, S+ üst üste */
const WEAPONS = {
  sword: {
    n: 'Long Sword', ask: 'İçeride kalabiliyor musun?', col: '#3d6fa8',
    rule: 'Kabza, dirsek ya da omuzla sersemlet, geçmeden ağırla biç.',
    list: [
      ['L L L', 'LLL', 'ls3', 'Üç namlu kesiği'],
      ['H*', 'H', 'lsH', 'Tutarsan yay genişler ve sertleşir'],
      ['L H', 'LH', 'lk1', 'Sersemletir, ağır saldırıyı hazırlar'],
      ['L H H*', 'LHH', 'lsH', 'Sersemi biçer: güçlü vuruş'],
      ['L H L H*', 'LHLH', 'lsB', 'Namlu, kabza, dirsek, dev biçme'],
      ['L L H*', 'LLH', 'lsY', 'Zırh delen saplama, tutunca uzar'],
      ['L L L H*', 'LLLH', 'lsS', 'Çevrene vurur, tutunca üç tur döner'],
      ['< L', 'lkb', 'lkb', 'Kombo ortasında: dönmeden arkana'],
      ['D > L', 'fL', 'lsO', 'Omuzla dalar, sersemletir'],
      ['D > L H*', 'fLH', 'lsU', 'Omuzdan sonra havaya kaldırır'],
      ['D < H*', 'bH', 'lsB', 'Dönüp dev bir yay çizer'],
      ['D < L H*', 'bLH', 'lsK', 'Üç kabza, tutunca altı'],
      ['S S+', 'S', 'lsG', 'Tutar, üst üste basınca kabza vurur, sonra fırlatır']
    ]
  },
  rapier: {
    n: 'Rapier', ask: 'Açığı bulabildin mi?', col: '#a5344c',
    rule: 'En yakın düşmanda parlayan taraftan vur. Açık sonra karşı tarafa geçer.',
    list: [
      ['L L L L', 'LLLL', 'ra4', 'Dört hızlı saplama'],
      ['H*', 'H', 'raP', 'Parladığı anda bırak: içinden geçer'],
      ['L H', 'LH', 'raG', 'Düşmanın öbür yanına geçer'],
      ['L H L H', 'LHL', 'raG', 'Bir o yan bir bu yan: açık dansı'],
      ['L L H*', 'LLH', 'raF', 'Üç saplama, tutunca yedi'],
      ['L L L H*', 'LLLH', 'raL', 'Çizgideki herkesi deler, tutunca uzar'],
      ['D > H', 'fH', 'raB', 'Keser ve geri sıçrar, yavaşlatır'],
      ['D > L H*', 'fLH', 'raS', 'Havadan dalıp alanı sersemletir'],
      ['D < H*', 'bH', 'raK', 'Kaçarken dönüp içinden geçer'],
      ['D < L H*', 'bLH', 'raC', 'Çember çizer, tutunca iki tur'],
      ['S', 'S', 'raR', 'Gelen ilk darbeyi siler, karşı atağa geçer'],
      ['S S+', 'raQ', 'raQ', 'Karşı ataktan sonra seri saplama']
    ]
  },
  wand: {
    n: 'Wand', ask: 'Uzun büyüye zaman yaratabildin mi?', col: '#7a4a9e',
    rule: 'Göktaşını ya da yıldırımı hiç bölmeden bitir.',
    list: [
      ['L L L', 'LLL', 'wa3', 'Yürürken atılan üç kıvılcım'],
      ['H', 'H', 'waP', 'Önündekileri iter, nefes aldırır'],
      ['L H*', 'LH', 'wS1', 'Kısa büyü: çizgiyi deler'],
      ['L L H*', 'LLH', 'wS2', 'Orta büyü: çevreni dondurur'],
      ['L L L H*', 'LLLH', 'wS3', 'Uzun büyü: önündeki işaretli yere düşer'],
      ['D > L', 'fL', 'waF', 'Üç kıvılcımlık yelpaze'],
      ['D > L H*', 'fLH', 'wS4', 'Düşmanları toplar, sonra patlar'],
      ['D < H*', 'bH', 'wS6', 'Kaçarken yere tuzak bırakır'],
      ['D < L', 'bL', 'waT', 'Kovalayanı uzağa iter'],
      ['D < L H*', 'bLH', 'wS5', 'Uzun büyü: beş kez sıçrayan yıldırım'],
      ['S', 'S', 'waB', 'Işınlanır, süren büyü bozulmaz'],
      ['S S', 'SS', 'waB', 'Bir saniye içinde eski yerine döner']
    ]
  },
  shield: {
    n: 'Shield', ask: 'Tam anında karşıladın mı?', col: '#1f7f78',
    rule: 'Darbeyi ya da oku son anda ağırla karşıla, dönen kalkanı halka altınken ağırla yakala. Ağırla biten kombolar da karşılar.',
    list: [
      ['L L L', 'LLL', 'sh3', 'İki vuruş, sonra seken fırlatma'],
      ['H*', 'H', '', 'Siper. Siperde J: kalkan darbesi'],
      ['L H*', 'LH', 'shB', 'İter, tutunca sersemletip uçurur'],
      ['L L H*', 'LLH', 'shG', 'Yer dalgası, tutunca büyür'],
      ['D > L', 'fL', 'shR', 'Koşar, önündekileri sürükler'],
      ['D > L H*', 'fLH', 'shU', 'Hücumun sonunda havaya kaldırır'],
      ['D > H*', 'fH', 'shS', 'Sıçrayıp alana çakılır'],
      ['D < L H*', 'bLH', 'shV', 'Yürüyen kasırga, tutunca altı tur'],
      ['D < H*', 'bH', 'shO', 'Kalkan çevrende döner, sen dövüşürsün'],
      ['S', 'S', 'shK', 'Bastığın yöne düz gider, yolundakilere vurur'],
      ['S', 'geri', '', 'Kalkan uçarken: direkt sana döner, dönerken vurur'],
      ['H', 'tut', '', 'Kalkan dönerken, halka altınken: yakala, güçlü vur'],
      ['L L H', '!LLH', 'sfH', 'Kalkan uçarken: yumruk, tekme, uçan diz']
    ]
  },
  bow: {
    n: 'Arbalet', ask: 'Mesafeni koruyabildin mi?', col: '#8a5a24',
    rule: 'Beş birimden uzaktaki düşmana isabet güçlüdür. Uzaktakilerde altın nişan yanar.',
    list: [
      ['L L L', 'LLL', 'ar3', 'Yürürken seri atış'],
      ['H*', 'H', 'arN', 'Nişan al, çizgideki herkesi del'],
      ['L H*', 'LH', 'arE', 'Yavaşlatır, tutunca yere çiviler'],
      ['L L H*', 'LLH', 'arF', 'Üç ok birden, tutunca altı'],
      ['L L L H*', 'LLLH', 'arX', 'Patlar, tutunca alanı büyür'],
      ['D > L H*', 'fLH', 'arJ', 'Geri sıçrarken üç ok, tutunca beş'],
      ['D < H*', 'bH', 'arG', 'Yakındakini vurur, seni geri fırlatır'],
      ['D < L H*', 'bLH', 'arY', 'Önündeki işaretli yere ok yağdırır, tutunca uzar'],
      ['S', 'S', 'arR', 'Şarjörü hemen doldurur, bekleme yok']
    ]
  }
};
const WKEYS = Object.keys(WEAPONS);

/* Düşman saldırısı: f, d, box; lock = nişanın kilitlendiği hazırlık karesi */
const FOES = {
  raider: {
    n: 'Yağmacı', hp: 60, sp: 4, r: .45, size: .88,
    atk: {
      cut: { f: [24, 5, 12], d: 8, box: [0, 1.8, .8], lock: 18, next: 'cut2', step: .5 },
      cut2: { f: [0, 5, 36], d: 8, box: [0, 1.8, .8], lock: 0, step: .4 }
    }
  },
  guard: {
    n: 'Zırhlı Muhafız', hp: 180, sp: 2.5, r: .68, size: 1.32, armor: .75, poise: true,
    atk: {
      axe: { f: [42, 6, 54], d: 25, box: [0, 2.7, 1.05], lock: 30, step: .5 },
      rush: { f: [30, 18, 60], d: 15, box: [-.2, 1.1, .9], lock: 24, dash: 6.5 }
    }
  },
  archer: {
    n: 'Okçu', hp: 50, sp: 3.5, r: .42, size: .96,
    atk: {
      arrow: { f: [45, 1, 40], d: 12, lock: 33, arrows: [0], v: 9 },
      volley: { f: [60, 1, 60], d: 8, lock: 46, arrows: [-.24, 0, .24], v: 9 }
    }
  },
  dummy: {
    n: 'Kukla', hp: 300, sp: 0, r: .5, size: 1, dummy: true,
    atk: { swing: { f: [42, 6, 90], d: 5, box: [-2.2, 2.2, 1.3], lock: 42 } }
  }
};

/* Dalgalar: tür ve sayı. Ayarlardaki kalabalık çarpanı sayıları büyütür ya da küçültür */
const WAVES = [
  { n: '1. dalga', foes: { raider: 5 } },
  { n: '2. dalga', foes: { raider: 3, archer: 2, guard: 1 } },
  { n: '3. dalga', foes: { raider: 5, archer: 2, guard: 1 } }
];
const waveFoes = (w, k = 1) => Object.entries(WAVES[w].foes).flatMap(([t, n]) => Array(Math.max(1, Math.round(n * k))).fill(t));
const waveText = l => ['raider', 'guard', 'archer'].map(t => [l.filter(x => x === t).length, FOES[t].n]).filter(x => x[0]).map(x => x.join(' ')).join(', ');
