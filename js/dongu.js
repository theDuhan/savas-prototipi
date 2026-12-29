'use strict';
/* Döngünün bütün verisi burada: malzemeler, kartlar, kılıç türleri, kombo kilitleri, statlar, maceralar.
   Yeni kart eklemek için CARDS listesine bir satır yazmak yeter. */

const MATS = { demir: 'Hurda Demir', deri: 'Sağlam Deri', zirh: 'Zırh Parçası', koz: 'Köz Kristali', boynuz: 'Reis Boynuzu' };

/* ---------- KARTLAR ----------
   id: kısa ad, n: kartın adı, t: ne yaptığı ({} yerine değer gelir), ic: simge, et: etkisi, en: en çok kaç kez alınır, nadir: yalnızca zorlu odalardan, w: yalnızca bu silahlarda çıkar
   Etki adları:  can (+can)  hasar, hafif, agir, guclu (çarpan artışı)  kabza (sersemletme süresi)  uzun (hafif saldırı menzili)  menzil (bütün menzil)
                 hiz, atil (yürüme hızı, dodge uzaklığı)  zirh (alınan hasar azalması)  dolum (ağır saldırı dolma hızı)  hedef (oto hedef, 1)
                 hayalet (dodge ile içinden geçilene hasar)  iz (dodge edilen yerde patlama)  kan (hafif vuruşta kanama)  buz (ağır vuruşta yavaşlatma, kare)
                 dalga (dolu ağır saldırıdan giden dalganın hasarı)  diken (vurana hasar)  sonan (son anda dodge sonrası güçlü vuruş, 1)  emme (öldürünce can)
                 anka (bir kez dirilme, 1)  yagma (malzeme çarpanı) */
const CARDS = [
  { id: 'uzunkol', n: 'Uzun Kol', ic: 'kilic', t: 'Hafif saldırıların %25 daha uzağa yetişir.', et: { uzun: .25 }, en: 2, w: ['sword', 'shield', 'rapier'] },
  { id: 'sahin', n: 'Şahin Gözü', ic: 'hedef', t: 'Saldırıların yakındaki düşmana kendiliğinden döner.', et: { hedef: 1 }, en: 1 },
  { id: 'ruzgar', n: 'Rüzgâr Adımı', ic: 'tuy', t: 'Dodge %35 daha uzağa gider.', et: { atil: .35 }, en: 2 },
  { id: 'hayalet', n: 'Hayalet Kesik', ic: 'hayalet', t: 'Dodge ile içinden geçtiğin düşmanlar 14 hasar yer.', et: { hayalet: 14 }, en: 3 },
  { id: 'agirel', n: 'Ağır El', ic: 'agir', t: 'Ağır saldırıların %20 daha sert vurur.', et: { agir: .2 }, en: 3 },
  { id: 'keskin', n: 'Keskin Ağız', ic: 'kilic', t: 'Hafif saldırıların %20 daha sert vurur.', et: { hafif: .2 }, en: 3 },
  { id: 'kabza', n: 'Sağlam Kabza', ic: 'kabza', t: 'Kabza, dirsek ve omuz %35 daha uzun sersemletir.', et: { kabza: .35 }, en: 2, w: ['sword'] },
  { id: 'firsat', n: 'Fırsatçı', ic: 'guc', t: 'Güçlü vuruşların %20 daha fazla hasar verir.', et: { guclu: .2 }, en: 3 },
  { id: 'kanama', n: 'Açık Yara', ic: 'kan', t: 'Hafif saldırıların kanatır: 3 saniyede 12 hasar.', et: { kan: 2 }, en: 3 },
  { id: 'ayaz', n: 'Ayaz', ic: 'buz', t: 'Ağır saldırıların düşmanı 1,5 saniye yavaşlatır.', et: { buz: 90 }, en: 1 },
  { id: 'kasirga', n: 'Yarma', ic: 'dalga', t: 'Dolu ağır saldırın yerde giden bir dalga çıkarır: 18 hasar.', et: { dalga: 18 }, en: 2 },
  { id: 'tez', n: 'Tez El', ic: 'zaman', t: 'Ağır saldırıların %40 daha çabuk dolar.', et: { dolum: .4 }, en: 2 },
  { id: 'fitil', n: 'Kısa Fitil', ic: 'patla', t: 'Dodge ettiğin yerde kalan fitil patlar: 16 hasar.', et: { iz: 16 }, en: 2 },
  { id: 'kabuk', n: 'Kalın Deri', ic: 'zirhk', t: 'Aldığın hasar %12 azalır.', et: { zirh: .12 }, en: 3 },
  { id: 'can', n: 'Koca Yürek', ic: 'can', t: 'En yüksek canın 25 artar, 25 can da dolar.', et: { can: 25 }, en: 3 },
  { id: 'diken', n: 'Dikenli Zırh', ic: 'diken', t: 'Sana yakından vuran 12 hasar yer.', et: { diken: 12 }, en: 2 },
  { id: 'yagma', n: 'Yağmacı Cebi', ic: 'cuval', t: 'Bu macerada %40 daha fazla malzeme düşer.', et: { yagma: .4 }, en: 2 },
  { id: 'sonnefes', n: 'Son Nefes', ic: 'guc', nadir: 1, t: 'Son anda dodge edersen sıradaki saldırın güçlü vurur.', et: { sonan: 1 }, en: 1 },
  { id: 'emme', n: 'Kan Bedeli', ic: 'kan', nadir: 1, t: 'Öldürdüğün her düşman 2 can verir.', et: { emme: 2 }, en: 2 },
  { id: 'anka', n: 'Anka Tüyü', ic: 'anka', nadir: 1, t: 'Bir kez ölürsen %35 canla küllerinden doğarsın.', et: { anka: 1 }, en: 1 },
  { id: 'dev', n: 'Dev Pençesi', ic: 'agir', nadir: 1, t: 'Bütün saldırıların %15 daha geniş ve %10 daha sert.', et: { menzil: .15, hasar: .1 }, en: 2 }
];

/* ---------- SİLAHLAR VE FORMLARI ----------
   ACILIS: silahın demircide belirdiği macera sayısı. Yalın form da demircide yapılır, öteki formlar ondan sonra açılır.
   FORMS: w: hangi silah, art: çizimi (cizim.js, SKINS), t: stat farkının yazısı, et: stat farkı (kartlardaki etki adları),
          key: değişen kombo, d: ne değiştiği, cost: malzemesi, mv: değişen hareket (yalnızca yazılan değerler değişir) */
const ACILIS = { sword: 0, shield: 2, rapier: 4, bow: 6, wand: 8 };
const FORMS = {
  uzun: { w: 'sword', n: 'Long Sword', art: '', t: 'Hafif ve dengeli.', d: 'Hareketleri olduğu gibi.', et: {} },
  dev: {
    w: 'sword', n: 'Dev Kılıç', art: 'dev', t: 'Menzil +%12, yürüyüş -%5.', key: 'H*', d: 'İki elle biçme yeri yarar: önüne giden bir dalga çıkar.', et: { menzil: .12, hiz: -.05 }, cost: { demir: 14, zirh: 4 },
    mv: { lsH: { n: 'Yer yaran', f: [17, 5, 23], d: 34, box: [-.5, 2.5, 1.5], dalga: { d: 16, len: 5.5, col: '#e6cfa0' }, full: { d: 48, box: [-.7, 2.9, 1.8], kb: 2, dalga: { d: 26, len: 8, col: '#ffd98a' } } } }
  },
  testere: {
    w: 'sword', n: 'Testere Kılıç', art: 'testere', t: 'Hafif saldırı +%8.', key: 'L L L', d: 'Üçüncü kesik testere gibi üç kez keser ve kanatır.', et: { hafif: .08 }, cost: { demir: 10, deri: 9 },
    mv: { ls3: { n: 'Testere çekişi', f: [7, 12, 11], d: 6, kan: 3, multi: { n: 3, every: 4 }, box: [0, 2.2, .8], stun: 26 } }
  },
  koz: {
    w: 'sword', n: 'Köz Kılıç', art: 'koz', t: 'Ağır saldırı +%8.', key: 'L L H*', d: 'Yarım kılıç saplaması yerde yanan bir iz bırakır.', et: { agir: .08 }, cost: { demir: 8, deri: 4, koz: 3 },
    mv: { lsY: { n: 'Köz saplaması', d: 22, iz: { n: 3, d: 5, t: 170 }, full: { d: 34, box: [0, 3.7, .7] } } }
  },
  boynuz: {
    w: 'sword', n: 'Boynuz Kılıç', art: 'boynuz', t: 'Hasar +%6, can +15.', key: 'D > L', d: 'Omuz atma boynuz hücumuna döner: önündekini sürükler, önden gelen darbeyi durdurur.', et: { hasar: .06, can: 15 }, cost: { boynuz: 1, zirh: 5, koz: 2 },
    mv: { lsO: { n: 'Boynuz hücumu', f: [6, 13, 11], d: 18, step: 4.6, carry: true, stopOnHit: false, box: [0, 1.4, .95], kb: .6 } }
  },

  kalkan: { w: 'shield', n: 'Shield', art: '', t: 'Karşılar, fırlatır, yakalar.', d: 'Hareketleri olduğu gibi.', et: {}, cost: { demir: 6, deri: 3 } },
  k_diken: {
    w: 'shield', n: 'Dikenli Kalkan', art: 'diken', t: 'Sana yakından vuran 5 hasar yer.', key: 'L L L', d: 'Seken kalkan iki kez daha seker ve kanatır.', et: { diken: 5 }, cost: { demir: 10, deri: 7 },
    mv: { sh3: { n: 'Dikenli sekme', kan: 2, toss: { hits: 5, per: 2, v: 15, range: 7 } } }
  },
  k_kale: {
    w: 'shield', n: 'Kale Kalkanı', art: 'kale', t: 'Alınan hasar -%8, yürüyüş -%4.', key: 'L L H*', d: 'Yere çakma çok daha geniş bir alanı sarsar.', et: { zirh: .08, hiz: -.04 }, cost: { demir: 12, zirh: 4 },
    mv: { shG: { n: 'Kale sarsıntısı', d: 20, r: 2.6, stun: 50, full: { d: 32, r: 3.9 } } }
  },
  k_koz: {
    w: 'shield', n: 'Köz Kalkan', art: 'koz', t: 'Ağır saldırı +%8.', key: 'D > L', d: 'Hücum, koştuğun yolu ateşe verir.', et: { agir: .08 }, cost: { demir: 8, deri: 4, koz: 3 },
    mv: { shR: { n: 'Köz hücumu', iz: { n: 4, d: 5, t: 170 } } }
  },
  k_boynuz: {
    w: 'shield', n: 'Boynuz Kalkan', art: 'boynuz', t: 'Hasar +%6, can +15.', key: 'S', d: 'Fırlatılan kalkan daha uzağa gider, yolundakileri savurur.', et: { hasar: .06, can: 15 }, cost: { boynuz: 1, zirh: 5, koz: 2 },
    mv: { shK: { n: 'Boynuz fırlatışı', d: 17, toss: { line: true, v: 19, range: 12, kb: 1.4, stun: 40 } } }
  },

  rapier: { w: 'rapier', n: 'Rapier', art: '', t: 'Hızlı ve ince.', d: 'Hareketleri olduğu gibi.', et: {}, cost: { demir: 6, deri: 4 } },
  r_diken: {
    w: 'rapier', n: 'Dikenli Rapier', art: 'diken', t: 'Hafif saldırı +%6.', key: 'L L L L', d: 'Dördüncü saplama iki kez batar ve kanatır.', et: { hafif: .06 }, cost: { demir: 9, deri: 8 },
    mv: { ra4: { n: 'Diken saplaması', f: [4, 6, 9], d: 7, kan: 3, multi: { n: 2, every: 3 }, stun: 22 } }
  },
  r_ruzgar: {
    w: 'rapier', n: 'Rüzgâr Rapier', art: 'ruzgar', t: 'Yürüyüş +%5, dodge uzaklığı +%10.', key: 'D > L', d: 'Adım saplaması daha uzağa kayar ve üç kez batar.', et: { hiz: .05, atil: .1 }, cost: { demir: 8, deri: 10 },
    mv: { raD: { n: 'Rüzgâr adımı', f: [4, 6, 8], step: 2.2, multi: { n: 3, every: 2 } } }
  },
  r_koz: {
    w: 'rapier', n: 'Köz Rapier', art: 'koz', t: 'Ağır saldırı +%8.', key: 'L L L H*', d: 'Uzun hamle geçtiği yerde yanan bir iz bırakır.', et: { agir: .08 }, cost: { demir: 8, deri: 4, koz: 3 },
    mv: { raL: { n: 'Köz hamlesi', d: 18, iz: { n: 3, d: 5, t: 170 }, full: { d: 29, dash: 5.8 } } }
  },
  r_boynuz: {
    w: 'rapier', n: 'Boynuz Rapier', art: 'boynuz', t: 'Hasar +%6, güçlü vuruş +%10.', key: 'H*', d: 'Parladığı anda bırakılan hamle önüne giden bir dalga fırlatır.', et: { hasar: .06, guclu: .1 }, cost: { boynuz: 1, deri: 6, koz: 2 },
    mv: { raP: { n: 'Boynuz hamlesi', d: 32, dalga: { d: 22, len: 7, col: '#ffd98a' } } }
  },

  arbalet: { w: 'bow', n: 'Arbalet', art: '', t: 'Uzaktan sert vurur.', d: 'Hareketleri olduğu gibi.', et: {}, cost: { demir: 6, deri: 5 } },
  a_uclu: {
    w: 'bow', n: 'Üçlü Arbalet', art: 'uclu', t: 'Hafif saldırı +%6.', key: 'L L H*', d: 'Yelpaze beş ok birden atar, tutunca sekiz.', et: { hafif: .06 }, cost: { demir: 10, deri: 8 },
    mv: { arF: { n: 'Geniş yelpaze', bolt: { v: 24, range: 8, fan: 5, aci: .11 }, full: { bolt: { v: 24, range: 9, fan: 8, aci: .1 } } } }
  },
  a_agir: {
    w: 'bow', n: 'Kuşatma Arbaleti', art: 'agir', t: 'Ağır saldırı +%12, yürüyüş -%5.', key: 'H*', d: 'Nişanlı atış iki ok harcar, çok daha sert vurur ve uzağa savurur.', et: { agir: .12, hiz: -.05 }, cost: { demir: 12, zirh: 4 },
    mv: { arN: { n: 'Kuşatma atışı', d: 34, am: 2, kb: 1.8, stun: 45, beam: 16 } }
  },
  a_koz: {
    w: 'bow', n: 'Köz Arbalet', art: 'koz', t: 'Ağır saldırı +%8.', key: 'L L L H*', d: 'Patlayan ok düştüğü yerde ateş bırakır.', et: { agir: .08 }, cost: { demir: 8, deri: 4, koz: 3 },
    mv: { arX: { n: 'Köz oku', yak: { d: 5, t: 170 } } }
  },
  a_boynuz: {
    w: 'bow', n: 'Boynuz Arbalet', art: 'boynuz', t: 'Hasar +%6, can +15.', key: 'D < H*', d: 'Geri tepmeli atış önüne uzun bir dalga yollar.', et: { hasar: .06, can: 15 }, cost: { boynuz: 1, zirh: 5, koz: 2 },
    mv: { arG: { n: 'Boynuz tepmesi', d: 22, dalga: { d: 18, len: 7, col: '#ffd98a' } } }
  },

  asa: { w: 'wand', n: 'Wand', art: '', t: 'Yavaş dolar, alanı süpürür.', d: 'Hareketleri olduğu gibi.', et: {}, cost: { demir: 4, deri: 6, koz: 1 } },
  w_ayaz: {
    w: 'wand', n: 'Ayaz Asası', art: 'ayaz', t: 'Alınan hasar -%5.', key: 'L L H*', d: 'Buz halkası büyür, donanlar daha uzun yavaşlar.', et: { zirh: .05 }, cost: { deri: 9, zirh: 3 },
    mv: { wS2: { n: 'Ayaz çemberi', d: 34, r: 3.9, slow: 210 } }
  },
  w_koz: {
    w: 'wand', n: 'Köz Asası', art: 'koz', t: 'Ağır saldırı +%8.', key: 'L H*', d: 'Alev mızrağı geçtiği çizgiyi yakar.', et: { agir: .08 }, cost: { demir: 6, deri: 5, koz: 3 },
    mv: { wS1: { n: 'Köz mızrağı', iz: { n: 5, d: 5, t: 170 } } }
  },
  w_firtina: {
    w: 'wand', n: 'Fırtına Asası', art: 'firtina', t: 'Yürüyüş +%4.', key: 'D < L H*', d: 'Yıldırım daha çabuk dolar ve sekiz kez sıçrar.', et: { hiz: .04 }, cost: { demir: 6, deri: 8, zirh: 2 },
    mv: { wS5: { n: 'Fırtına zinciri', chain: 8, cast: 48 } }
  },
  w_boynuz: {
    w: 'wand', n: 'Boynuz Asa', art: 'boynuz', t: 'Hasar +%6, can +15.', key: 'L L L H*', d: 'Göktaşı üçe bölünür, art arda düşer.', et: { hasar: .06, can: 15 }, cost: { boynuz: 1, zirh: 5, koz: 2 },
    mv: { wS3: { n: 'Göktaşı yağmuru', d: 26, r: 2.4, adet: 3 } }
  }
};
const baseForm = w => Object.keys(FORMS).find(k => FORMS[k].w === w);
/* Bileme: demircide yükselir, bütün silahlara işler */
const EDGE = { max: 6, per: .08, cost: n => ({ demir: 4 + n * 3, deri: 2 + n * 2, ...(n >= 2 ? { zirh: (n - 1) * 2 } : {}), ...(n >= 4 ? { koz: n - 2 } : {}) }) };

/* ---------- kombolar o silahla kazanılan tecrübeyle açılır ----------
   BASIC: baştan açık olanlar. UNLOCKS: [ustalık seviyesi, ağaçtaki düğümler, paneldeki satırlar, adı] */
const BASIC = {
  sword: ['L', 'LL', 'LLL', 'H', 'LH', 'LHH'],
  shield: ['L', 'LL', 'LLL', 'H', 'LH', 'LHL', 'geri', 'tut', '!LLH'],
  rapier: ['L', 'LL', 'LLL', 'LLLL', 'H', 'LH'],
  bow: ['L', 'LL', 'LLL', 'H', 'LH', 'S'],
  wand: ['L', 'LL', 'LLL', 'H', 'LH']
};
const UNLOCKS = {
  sword: [
    [2, ['LLH', 'fH'], ['LLH'], 'Yarım kılıç'],
    [3, ['S'], ['S'], 'Kap ve fırlat'],
    [4, ['fL', 'fLL'], ['fL'], 'Omuz atma'],
    [5, ['LLLH'], ['LLLH'], 'Pervane'],
    [6, ['lkb', 'bL', 'bLL'], ['lkb'], 'Arkaya kabza'],
    [7, ['fLH'], ['fLH'], 'Yükselen biçme'],
    [8, ['LHL', 'LHLH'], ['LHLH'], 'Dirsek ve dev biçme'],
    [9, ['bH'], ['bH'], 'Dönen dev biçme'],
    [10, ['bLH', 'bLHH'], ['bLH'], 'Kabza yağmuru']
  ],
  shield: [
    [2, ['S'], ['S'], 'Kalkan fırlatma'],
    [3, ['LLH'], ['LLH'], 'Yere çakma'],
    [4, ['fL', 'fLL'], ['fL'], 'Hücum'],
    [5, ['fLH', 'fLHL'], ['fLH'], 'Aparkat'],
    [6, ['fH'], ['fH'], 'Sıçrayıp çakılma'],
    [7, ['bL', 'bLL', 'bLH'], ['bLH'], 'Kalkan kasırgası'],
    [8, ['bH'], ['bH'], 'Yörünge']
  ],
  rapier: [
    [2, ['LHL', 'LHH'], ['LHL'], 'Açık dansı'],
    [3, ['S', 'raQ'], ['S'], 'Karşılama'],
    [4, ['LLH'], ['LLH'], 'Saplama yağmuru'],
    [5, ['fL', 'fLL', 'fLH'], ['fLH'], 'Sıçrayıp dalış'],
    [6, ['fH'], ['fH'], 'Geri sıçrama'],
    [7, ['LLLH'], ['LLLH'], 'Uzun hamle'],
    [8, ['bL', 'bLL', 'bLH'], ['bLH'], 'Çember kesiği'],
    [9, ['bH'], ['bH'], 'Karşı hamle']
  ],
  bow: [
    [2, ['LLH'], ['LLH'], 'Yelpaze'],
    [3, ['bH', 'fH'], ['bH'], 'Geri tepmeli atış'],
    [4, ['LLLH'], ['LLLH'], 'Patlayan ok'],
    [5, ['fL', 'fLL', 'fLH'], ['fLH'], 'Sıçrayıp seri atış'],
    [6, ['bL', 'bLL', 'bLH'], ['bLH'], 'Ok yağmuru']
  ],
  wand: [
    [2, ['LLH'], ['LLH'], 'Buz halkası'],
    [3, ['S', 'SS'], ['S'], 'Işınlanma'],
    [4, ['fL', 'fLL'], ['fL'], 'Kıvılcım yelpazesi'],
    [5, ['LLLH'], ['LLLH'], 'Göktaşı'],
    [6, ['bH'], ['bH'], 'Rün tuzağı'],
    [7, ['fLH', 'fH'], ['fLH'], 'Kara delik'],
    [8, ['bL', 'bLL'], ['bL'], 'İten dalga'],
    [9, ['bLH'], ['bLH'], 'Yıldırım zinciri']
  ]
};
const MASTERY = [0, 0, 60, 170, 330, 540, 800, 1110, 1480, 1910, 2400]; // ustalık seviyesi için o silahla toplanan tecrübe
const levelNeed = lv => 70 + (lv - 1) * 40;                           // bir sonraki karakter seviyesi

/* ---------- statlar: köyde seviye puanıyla artar ---------- */
const STATS = {
  can: { n: 'Can', ic: 'can', t: 'En yüksek can +12', et: v => ({ can: 12 * v }) },
  guc: { n: 'Güç', ic: 'agir', t: 'Bütün hasar +%6', et: v => ({ hasar: .06 * v }) },
  day: { n: 'Dayanıklılık', ic: 'zirhk', t: 'Alınan hasar -%4', et: v => ({ zirh: 1 - Math.pow(.96, v) }) },
  cev: { n: 'Çeviklik', ic: 'tuy', t: 'Yürüyüş +%2, dodge uzaklığı +%4', et: v => ({ hiz: .02 * v, atil: .04 * v }) }
};

/* ---------- odalar ---------- */
/* odaların zorluğu: düşman bütçesi (bir Yağmacı 1, Okçu 1,4, Muhafız 3), düşman canı ve hasarı; art: her odada artışı.
   kisi...: birlikte oynarken her ek oyuncunun düşman sayısına, düşman canına ve Reis'in canına eklediği */
const HARD = { sayi: 9, sayiArt: 1.7, can: .72, canArt: .16, hasar: .85, hasarArt: .1, kisiSayi: .4, kisiCan: .25, kisiReis: .8 };
const ROOMS = {
  kart: { n: 'Kart', t: 'Temizle, üç karttan birini seç', ic: 'kart' },
  ganimet: { n: 'Malzeme', t: 'Temizle, sandığı aç', ic: 'ganimet' },
  can: { n: 'Can', t: 'Düşman yok, çeşme canının %40 kadarını doldurur', ic: 'can' },
  elit: { n: 'Zorlu', t: 'Güçlü bir düşman, nadir kart ve köz kristali', ic: 'elit' },
  reis: { n: 'Yağmacı Reisi', t: 'Maceranın sonu', ic: 'reis' }
};
/* maceralar: oda sayısı, düşmanların güç çarpanı, ışık rengi (üstüne düşen renk) */
const ADVENTURES = [
  { n: 'Yıkık Kale', t: 'Yağmacıların ele geçirdiği eski kale avlusu.', oda: 8, guc: 1, hasar: 1, isik: [''] },
  { n: 'Gece Baskını', t: 'Aynı kale, gece. Yağmacılar kalabalık, sert ve intikam peşinde.', oda: 9, guc: 1.75, hasar: 1.5, isik: ['rgba(34,14,62,.3)'] }
];
/* düşmanların tecrübesi ve düşürdükleri: [malzeme, olasılık, en az, en çok]. Tek tek az düşer, asıl kaynak Malzeme odasının sandığıdır */
const DROPS = {
  raider: { xp: 5, l: [['demir', .09, 1, 1], ['deri', .03, 1, 1]] },
  archer: { xp: 7, l: [['deri', .12, 1, 1], ['demir', .03, 1, 1]] },
  guard: { xp: 18, l: [['zirh', .35, 1, 1], ['demir', .15, 1, 1]] },
  reis: { xp: 400, l: [['boynuz', 1, 1, 1], ['koz', 1, 1, 2], ['zirh', 1, 2, 3], ['demir', 1, 3, 4]] }
};

/* Yağmacı Reisi. ozel: updBoss içindeki kendi saldırıları. kn: kaç kabza sersemletir */
FOES.reis = {
  n: 'Yağmacı Reisi', hp: 2300, sp: 2.7, r: 1, size: 1.88, armor: .9, poise: true, boss: true, kn: 6,
  atk: {
    pala: { f: [34, 5, 6], d: 16, box: [0, 3.1, 1.3], lock: 25, step: .9, next: 'pala2' },
    pala2: { f: [15, 5, 8], d: 16, box: [-.3, 3.1, 1.3], lock: 9, step: .9, next: 'pala3' },
    pala3: { f: [26, 5, 50], d: 25, box: [0, 3.3, 1.2], lock: 18, step: 1 },
    cak: { ozel: 1, f: [40, 4, 46], d: 24, r: 2.5, sok: 5, lock: 30 },
    atla: { ozel: 1, leap: 1, f: [66, 4, 48], d: 26, r: 2.4, sok: 4.6, lock: 26 },
    boga: { f: [38, 34, 44], d: 22, box: [-.2, 1.7, 1.15], lock: 30, dash: 15 },
    firtina: { ozel: 1, f: [34, 78, 62], d: 13, r: 2.5, spin: 3.1, every: 19, lock: 30 },
    cagir: { ozel: 1, cagir: 1, f: [36, 6, 40], d: 0, lock: 36 },
    kukre: { ozel: 1, kukre: 1, f: [30, 10, 30], d: 0, lock: 30 }
  }
};
