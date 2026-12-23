---
name: game-dev
description: Shadow Fist oyununu geliştirme rehberi. Bu depoda oyunla ilgili her işte kullan - hata düzeltme, yeni bölge/oda, düşman, boss, usta, yetenek, animasyon, görsel, ışık, arayüz, ses, denge, çeviri, performans, sürüm çıkarma veya oyunu tarayıcıda deneyip ekran görüntüsü alma.
---

# Shadow Fist geliştirme rehberi

Tarayıcıda çalışan 2B dövüş/keşif oyunu. Derleme adımı ve bağımlılık yok: oyunun tamamı
`index.html` içinde (kod + base64 görseller). Kullanıcıyla Türkçe konuş.
Satır numaraları sürümle değişir; buradaki adları `grep` ile bul.

## Dosyayla güvenli çalışma
- `index.html` ~11 MB ve bazı satırlar megabaytlarca base64. Tamamını okuma; çıktıyı hep kırp:
  `grep -n "aranan" index.html | cut -c1-200`, `sed -n '100,140p' index.html | cut -c1-400`.
- Düzenlemeyi kısa ve tek geçen bir metin parçası üzerinden yap; dosyayı yeniden biçimlendirme.
- Sonra `git diff --stat` ile yalnızca beklenen satırların değiştiğini doğrula.

## Mimari
- Çoğu dosyanın sonuna eklenen **katmanlar** eskisini sarar: `const eski=X.f; X.f=function(){...eski...}`.
  Bir fonksiyonu değiştirmeden önce tüm atamalarını ara; ekranda görünen, en son tanımdır.
- Yeni özellik: son `<script>` bloğundan sonra, `/* ===== vX.YZ BAŞLIK ===== */` başlıklı ve
  `try{(()=>{ ... })()}catch(err){console.error("ad",err)}` ile sarılı yeni bir blok.
  Mevcut bir hatada ise yama katmanı ekleme, kaynağı düzelt.

| Ad | Görev |
|---|---|
| `G`, `P`, `E`, `B`, `cam` | oyun durumu, oyuncu, düşmanlar, boss, kamera |
| `step()` / `render()` / `frame()` | 60 Hz sabit mantık adımı / çizim / ana döngü |
| `W`,`H`,`S`,`fit()` | mantıksal görüş (640x360 veya 480x270), piksel ölçeği, ekrana sığdırma |
| `ROOMS`, `CH2` | Bölüm 1 odaları; Bölüm 2 odaları (`ROOMS`'a eklenir) |
| `ROOM`, `ROOMID`, `World` | etkin oda, kimliği, giriş/çarpışma |
| `PIMG_URL`, `PIMG_SET`, `PARA_DEF` | parallax görselleri, setleri, tanımları |
| `FX3` | `frost` teması: kar, buz, dekor (Bölüm 2'nin tüm odaları bu temada) |
| `drawFighter`, `PAL` | karakter çizimi ve paletler |
| `Snd` | WebAudio ses ve müzik |
| `R()`, `T()` | dikdörtgen ve metin; `T` her zaman siyah gölge ekler |

## Kurallar
- **Mantık ve çizim ayrı:** oyun durumunu `render()` içinde değiştirme. Zamanlama kare (1/60 sn) cinsinden.
- **Piksel görünümü:** koordinatları yuvarla, `imageSmoothingEnabled=false` bırak.
- **Dil:** varsayılan dil İngilizce. Her yeni Türkçe metnin karşılığını `DİL / LANGUAGE` bloğundaki sözlüğe ekle.
- **Kayıtlar:** hikâye kaydı `shadowfist2`, geliştirici kaydı `shadowfist_test`. Yeni alanlara
  varsayılan değer ver; eski kayıtlar açılmaya devam etmeli.
- **Performans:** `frame()` ortalama 21 ms'yi aşınca çözünürlüğü düşürür. Her karede canvas/gradient
  üretmekten kaçın; durağan çizimleri önbelleğe al ve ekran dışını çizme.
- **Dokunmatik:** 480x270 görüşte de okunur ve oynanır olmalı.

## İşe göre kontrol
- **Oda:** satırların uzunluğu eşit; `links` iki yönde de tanımlı; harita konumu var; parallax'ın görsel
  seti var (yoksa arka plan boş kalır); yüksek odada görselin üst kenarı görünmüyor; kapalı odada kar yok.
- **Düşman/boss:** saldırı öncesi okunur uyarı, vuruş ve toparlanma süresi; ölüm, oyuncu ölümü ve
  odaya yeniden giriş sonrası temiz durum. Düşmanlar yalnızca Ki Taşı'nda dinlenince geri gelir.
- **Görsel:** karakter arka plandan ayrılıyor; ışık ve piksel boyu bölgeyle uyumlu. Ücretli üretim
  araçlarını (PixelLab, SpriteCook, Sprite Fusion, ElevenLabs) kullanmadan önce kullanıcıya sor.
- **Arayüz:** iki dilde ve iki görüşte metin taşmıyor; koyu yazı açık zeminde gölgesiz.

## Uzman skill'ler
Önce bu rehberi, sonra işe uyanı kullan: `game-feel` (vuruş hissi), `game-visuals` (ışık, atmosfer),
`game-ui-ux` (HUD, menü), `level-design`, `platformer` (zıplama, geçiş), `game-ai`, `camera-systems`,
`audio-design`, `input-systems`, `save-systems`, `performance-optimization`, `web-game-playtest`.
Çelişirse bu rehber geçerlidir. Örnekleri çoğunlukla Godot/Unity kodudur: fikri al, bu oyunun
düz JavaScript'ine uyarla, motor veya kütüphane ekleme. `web-game-playtest` betiği durum kontrolü için
`window.render_game_to_text` ister; oyunda bu yok, görüntü almak için aşağıdaki `shots.js`'i kullan.

## Deneme
`index.html?dev=1` ışınlanma panelini açar (F2); `&view=480` / `&view=640` görüşü seçer.

Ekran görüntüsü ve hata kontrolü:

```
node .claude/skills/game-dev/scripts/shots.js <cikti-klasoru> [oda ...] [--view=480]
```

Oda verilmezse hepsini gezer. Görüntüleri açıp bak; "hatasız çalıştı" güzel göründüğünü kanıtlamaz.
Görüntülerde Kai saydamsa ışınlanma sonrası dokunulmazlıktandır, hata değildir.
Hareket, dövüş ve animasyon değişikliklerini tuş basarak ve art arda karelerle ayrıca dene.

## Sürüm çıkarma
1. `sw.js` içindeki önbellek adını artır (`shadowfist-v10.6` -> `v10.7`).
2. Etkilenen odaları iki görüşte dene; hata çıktısı boş olmalı.
3. Commit başlığı: `vX.YZ: kısa Türkçe açıklama` (son numara: `git log --oneline -5`).
4. `main`'e giden her push oyunu GitHub Pages'te yayınlar. Kullanıcı istemeden `main`'e gönderme.
