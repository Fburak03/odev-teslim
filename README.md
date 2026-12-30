# Ödev Kutusu

Öğrencilerin fotoğraf, PDF ve bağlantı ile ödev teslim ettiği, öğretmenin PIN ile yönettiği Next.js + Vercel Blob uygulaması.

## Özellikler

- **Öğrenci teslim formu (`/`)**: Ad soyad, ödev/konu adı, sınıf seçimi (`5-A`, `5-B`, `6-A`, `6-B`, `7-A`, `9-A`, `9-B`, `10-A`, `10-B`), en fazla 6 dosya (dosya başı 20 MB, toplam 60 MB), isteğe bağlı `http://` veya `https://` bağlantı, öğretmen notu ve teslim numarası (`ODV-YYYYAAGG-XXXXXX`).
- **Doğrudan istemci yüklemesi**: Dosyalar `/api/upload` üzerinden kısa ömürlü token alınarak özel (private) Vercel Blob deposuna yüklenir; teslim metadata'sı `/api/submissions` içinde doğrulanarak kaydedilir.
- **Öğretmen paneli (`/ogretmen`)**: PIN ile giriş, oturum çerezi (`HttpOnly`, `SameSite=Strict`, HTTPS'te `Secure`), sınıf/durum/içerik türü filtresi, arama, fotoğraf önizleme, PDF açma ve indirme, incelendi/yeni işaretleme, teslim ve ekli dosyalarını silme, panelden PIN değiştirme.

## Ortam Değişkenleri

`.env.example` dosyasını `.env.local` olarak kopyalayıp doldurun:

```env
TEACHER_PIN=123456
SESSION_SECRET=en-az-32-karakterlik-rastgele-anahtar
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_...
```

`SESSION_SECRET` üretmek için:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> **Not:** Vercel Blob deposu **private** olarak oluşturulmalıdır. İstemci yükleme uç noktası (`/api/upload`) `handleUpload` kullandığından `BLOB_READ_WRITE_TOKEN` ortam değişkeninin tanımlı olması gerekir.

## Yerel Geliştirme ve Doğrulama

```bash
npm install
npm test
npm run build
npm run dev
```

Yerel geliştirmede Vercel'e bağlı projenin değişkenlerini çekmek için:

```bash
vercel env pull .env.local
```

## Vercel Dağıtımı

1. Projeyi Vercel'e bağlayın veya dağıtın.
2. Vercel Storage üzerinden **private** bir Blob deposu oluşturup projeye bağlayın ve `BLOB_READ_WRITE_TOKEN` değişkeninin tanımlı olduğundan emin olun.
3. Proje ayarlarında `TEACHER_PIN` (6-12 rakam) ve `SESSION_SECRET` (en az 32 karakter) ortam değişkenlerini ekleyin.
4. Yeniden dağıtım (redeploy) yapın. İlk girişten sonra öğretmen panelinden giriş kodunu değiştirebilirsiniz.
