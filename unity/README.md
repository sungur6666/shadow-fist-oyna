# Shadow Fist: Unity sürümü (1. aşama)

Web oyununun (`../index.html`) Unity'ye taşınan ilk oynanabilir dilimi. Web oyunu bu klasörden etkilenmez.

## Açmak

1. Unity Hub'da **Add > Add project from disk** ile bu `unity` klasörünü seç.
2. Unity **2022.3 LTS** ile aç (daha yeni sürüm istersen Hub projeyi yükseltmeyi önerir).
3. İlk açılışta `Assets/Scenes/Main.unity` kendiliğinden oluşur. **Play**'e bas.
4. Unity'nin oluşturduğu `.meta` dosyalarını, `Assets/Scenes`, `ProjectSettings` ve `Packages` içindekileri depoya ekle.

| Tuş | İş | Tuş | İş |
|---|---|---|---|
| A / D | yürü | J | yumruk |
| F | koş | K | ağır (basılı tut: yükle) |
| Boşluk | zıpla | L | tekme (basılı tut: yükle) |
| W / S | tırman, eğil | I | iç enerji |
| Shift | blok, tam zamanında savuş | Q | kaçış |
| H | iyileş | E | kullan |
| P | duraklat | | |

## İçerik

Var: açılış bölgesinin 15 odası, Kai'nin hareketi, Temel Duruş dövüşü, 6 düşman türü ve 2 ara boss, arenalar, dinlenme ve kayıt, toplanan eşyalar, gizli geçitler, ses efektleri.

Henüz yok: diğer bölgeler, ustalar ve diyaloglar, öğrenilen stiller, yetenek ağacı, harita, bitiriş sahneleri, müzik, büyük boss'lar, dokunmatik kontroller, İngilizce.

## Yapı

- `Assets/Scripts/Core`: oyun mantığı ve çizim listesi. Unity'ye bağlı değildir.
- `Assets/Scripts/Game`: Unity'ye bağlayan tek dosya (ekran, tuş, ses, arayüz).
- `Assets/Resources`: `Tools/export.js` ile web oyunundan üretilir. Elle düzenleme; web oyunu değişince yeniden üret.
- `Tests`: Unity açmadan çalışan denetimler.

## Denetim (bu klasörden)

```sh
node Tools/export.js                                   # veriyi web oyunundan yeniden üretir
node Tests/Parity/record.js iz.json                    # web oyununu oynatıp kaydeder
dotnet run --project Tests/Parity -- iz.json           # aynı tuşları C#'ta oynatır, kare kare karşılaştırır
dotnet build Tests/UnityApi                            # Unity API'sine karşı derler
dotnet run --project Tests/Parity -- onizle liste.json && node Tests/Parity/preview.js liste.json onizleme
```
