# Okey 101

Tek kişilik Okey 101 — üç AI rakibe karşı. Web’de oynanır; Capacitor ile Android APK / AAB (Play Store) üretilir.

## Geliştirme

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:5173` açılır.

## Play Store (Android)

Gereksinimler: [Android Studio](https://developer.android.com/studio), JDK 17 önerilir.

```bash
npm install
npm run build
npx cap add android
npm run android
```

Android Studio açılınca:

1. **Build → Generate Signed Bundle / APK**
2. Play Console için **Android App Bundle (.aab)** seç
3. Keystore oluştur / kullan
4. `release` derlemesini Play Console’a yükle

Uygulama kimliği: `com.masa13.okey101`

## Oyun özeti

- 4 oyuncu (sen + 3 AI), 106 taş
- Gösterge okeyi belirler; joker taşlar okey gibi oynar
- Açılış eşiği: **101** puan
- Turu bitiren rakip ceza puanı yazdırır; **505**’e ulaşan elenir
- En düşük ceza puanı kazanır
