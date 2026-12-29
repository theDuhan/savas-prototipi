# Savaş prototipi

Tarayıcıda oynanan 2.5D dövüş oyunu. Köyden maceraya çıkılır, oda oda dövüşülür, kapılardan yol ve kart seçilir, sonda Yağmacı Reisi beklenir. Tek başına ya da dört kişiye kadar online oynanır. Kurulum, derleme ya da kendi sunucunuz gerekmez.

**Oyna:** https://theduhan.github.io/savas-prototipi/

## Birlikte oynama

1. Bir kişi **Birlikte oyna > Oda kur** der, çıkan 4 harfli kodu ya da bağlantıyı paylaşır.
2. Ötekiler bağlantıya tıklar ya da kodu yazıp **Katıl** der. Hesap ya da davet gerekmez.
3. Odayı kuran sefer kapısından yola çıkınca herkes onunla gelir. Kart, malzeme ve tecrübe herkese ayrıdır.
4. Kurucu çıkarsa oyun ötekilerde sürer, oda kodu aynı kalır.

Bağlantı WebRTC ile doğrudan oyuncular arasındadır. Tarafları tanıştırmak için PeerJS'in ücretsiz sunucusu kullanılır. Düşmanları odayı kuranın tarayıcısı yürütür, bu yüzden odayı interneti en iyi olan kursun. İki oyuncu birbirine doğrudan bağlanamazsa aralarını kurucu taşır.

- `?oda=KOD` doğrudan o odaya götürür.
- `?gecikme=100` yapay gecikme ekler, kötü interneti denemek içindir.
- `?sunucu=adres:port` kendi PeerJS sunucunuzu kullanır.

## Kayıt

Seviye, malzeme ve silahlar oyuncunun kendi tarayıcısında, bu adrese bağlı durur. Tarayıcı verisi silinirse kayıt da gider.

## Güncelleme yaparken

Bir dosyayı değiştirince `index.html` içindeki `?v=1` sayılarını artırın. Yoksa tarayıcılar 10 dakikaya kadar eski dosyayı kullanabilir ve oyuncular farklı sürümlerle oynar.

## Dosyalar

| Dosya | İçerik |
| --- | --- |
| `js/data.js` | **Dövüş ayarları.** Silahlar, hareketler, kombolar, düşmanlar |
| `js/dongu.js` | **Macera ayarları.** Silah formları ve bedelleri, açılma sırası, kartlar, odalar, seviye |
| `js/game.js` | Dövüş kuralları: vuruş, dodge, düşman davranışı |
| `js/macera.js` | Odalar, kapılar, ganimet, kayıt |
| `js/koy.js` | Köy ve oradaki ekranlar, birlikte oyna ekranı |
| `js/coop.js` | Birlikte oyun: oyuncu ve düşman eşitleme |
| `js/ag.js` | Oda kurma ve katılma |
| `js/cizim.js`, `js/draw.js` | Karakter çizimleri ve sahne |
| `js/ses.js`, `js/ui.js` | Sesler, menüler, klavye |
| `img/` | Arka planlar ve köy eşyaları |
| `kapak.jpg` | Bağlantı Discord, WhatsApp gibi yerlerde paylaşılınca çıkan görsel |

PeerJS (MIT) ve Alegreya yazı tipleri (SIL OFL) kullanılmıştır.
