# NOKTA — Valorant Maç Analiz Platformu (statik site + ayrı backend)

Bu proje iki ayrı parçadan oluşur:

```
frontend/   → Düz HTML, CSS, JS. GitHub Pages ile yayınlanır.
backend/    → Supabase Edge Functions (Deno/TypeScript). Supabase'e deploy edilir.
```

Frontend'in kendisi sadece statik dosyalardır (hiç derleme/build adımı yok).
Gemini API key'i ve admin yetki kontrolü gibi **gizli kalması gereken her şey**
`backend/` klasöründeki edge function'larda çalışır — tarayıcıya hiçbir zaman
gönderilmez. Frontend bu fonksiyonları sadece `fetch()` ile çağırır.

---

## 0) Gerekli hesaplar / araçlar

- [GitHub](https://github.com) hesabı
- [Supabase](https://supabase.com) hesabı
- [Google AI Studio](https://aistudio.google.com/app/apikey) hesabı (Gemini API key)
- [Supabase CLI](https://supabase.com/docs/guides/cli) — edge function'ları deploy etmek için gerekli, kurulumu adım 3'te.

---

## 1) Supabase projesini kur

1. supabase.com → **New project**. Proje adı, güçlü bir database şifresi,
   bölge (Europe) seç.
2. Sol menüden **SQL Editor** → **New query**. `backend/supabase/schema.sql`
   dosyasının tüm içeriğini kopyala, yapıştır, **Run** de.
   - Bu, `profiles`, `videos`, `chat_messages` tablolarını, RLS kurallarını
     ve `match-videos` storage bucket'ını otomatik kurar.
3. **Project Settings → API** sayfasından şunları not et:
   - `Project URL` (örn. `https://abcdefgh.supabase.co`)
   - `anon public` key
   - `service_role` key (**kimseyle paylaşma**)
   - Proje referansın (`Project URL`'deki `abcdefgh` kısmı) — buna **PROJE_REF** diyeceğiz.

### Kendini admin yap

Kayıt olduktan sonra, SQL Editor'de:

```sql
update public.profiles set is_admin = true where email = 'senin-mailin@ornek.com';
```

---

## 2) Gemini API key al

aistudio.google.com/app/apikey → **Create API key** → anahtarı not et.

---

## 3) Backend'i (edge functions) Supabase'e deploy et

1. Supabase CLI'yi kur (bilgisayarına göre):

```bash
# macOS
brew install supabase/tap/supabase

# Windows (PowerShell, Scoop ile)
scoop install supabase

# veya npm ile (her platformda)
npm install -g supabase
```

2. Terminalde bu projenin **`backend/`** klasörüne gir:

```bash
cd backend
supabase login
supabase link --project-ref PROJE_REF
```

(`PROJE_REF`'i adım 1'de not ettiğin değerle değiştir. `supabase login`
tarayıcıda Supabase hesabınla giriş yapmanı isteyecek.)

3. Gizli anahtarları Supabase'e tanıt (bunlar koda hiç yazılmaz, Supabase'in
   kendi güvenli ortam değişkeni deposuna yazılır):

```bash
supabase secrets set GEMINI_API_KEY=senin_gemini_keyin
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=senin_service_role_keyin
supabase secrets set SUPABASE_URL=https://PROJE_REF.supabase.co
```

4. Fonksiyonları deploy et:

```bash
supabase functions deploy analyze-video
supabase functions deploy chat
supabase functions deploy check-admin
supabase functions deploy admin-data
supabase functions deploy toggle-admin
```

Her biri başarıyla bittiğinde sana bir URL gösterir, şuna benzer:
`https://PROJE_REF.functions.supabase.co/analyze-video`

---

## 4) Frontend'i yapılandır

`frontend/js/config.js` dosyasını aç, üç değeri doldur:

```js
export const SUPABASE_URL = "https://PROJE_REF.supabase.co";
export const SUPABASE_ANON_KEY = "adım 1'den aldığın anon public key";
export const FUNCTIONS_URL = "https://PROJE_REF.functions.supabase.co";
```

> Bu dosyadaki değerler **gizli değildir**, tarayıcıda herkes görebilir —
> bu normaldir ve güvenlidir. Gerçek güvenlik RLS kurallarından ve edge
> function'ların kendi içindeki admin/sahiplik kontrollerinden gelir.

---

## 5) Yerelde dene (opsiyonel)

`frontend/` klasörüne gir ve basit bir statik sunucu başlat (tarayıcıda
doğrudan `file://` ile açarsan ES module import'ları çalışmaz, bir sunucu
gerekir):

```bash
cd frontend
npx serve .
```

Tarayıcıda gösterilen adresi aç, kayıt ol, bir video yükleyip dene.

---

## 6) GitHub'a yükle

Repo kökünde (hem `frontend/` hem `backend/` aynı repo içinde):

```bash
git init
git add .
git commit -m "ilk commit"
git branch -M main
```

github.com'da **New repository** ile boş bir repo oluştur, sonra:

```bash
git remote add origin https://github.com/KULLANICI_ADIN/REPO_ADIN.git
git push -u origin main
```

---

## 7) GitHub Pages ile yayınla

1. GitHub'da reponun **Settings → Pages** sayfasına git.
2. **Source**: "Deploy from a branch" seç.
3. **Branch**: `main`, klasör olarak **`/frontend`** seç (dropdown'da
   `/frontend` seçeneği yoksa, bkz. aşağıdaki not).
4. **Save** de. 1-2 dakika içinde siten şu adreste yayında olacak:
   `https://KULLANICI_ADIN.github.io/REPO_ADIN/`

> **Not:** GitHub Pages'in klasör seçimi sadece `/ (root)` veya `/docs`
> seçeneklerini sunar, `/frontend` seçeneği yoktur. Bu durumda iki seçeneğin var:
> - **Kolay yol:** `frontend` klasörünün adını `docs` yap (`git mv frontend docs`),
>   Pages ayarında **Branch: main, Folder: /docs** seç.
> - **Alternatif:** Bir GitHub Actions workflow'u ile sadece `frontend/`
>   içeriğini `gh-pages` branch'ine kopyalayıp yayınlamak (istersen bunu da
>   senin için ayarlayabilirim).

Admin değişikliklerini veya yeni dosyaları her `git push` yaptığında, GitHub
Pages (ve gerekirse `supabase functions deploy ...`) ile güncellemen yeterli.

---

## Proje yapısı

```
frontend/
  index.html, login.html, signup.html, dashboard.html, analysis.html, admin.html
  css/style.css          saf CSS, koyu HUD tarzı tasarım
  js/config.js           Supabase URL / anon key / functions URL (public)
  js/supabaseClient.js   Supabase client + edge function çağırma yardımcıları
  js/nav.js              navbar + oturum kontrolü
  js/auth.js             login/signup form mantığı
  js/dashboard.js        video listesi
  js/upload.js           video yükleme + analiz tetikleme
  js/analysis.js         analiz sonucu gösterme + polling
  js/chat.js             AI sohbet paneli
  js/admin.js            admin panel mantığı

backend/
  supabase/schema.sql              veritabanı şeması + RLS
  supabase/config.toml             Supabase CLI proje ayarları
  supabase/functions/
    _shared/cors.ts, gemini.ts, supabase.ts    ortak yardımcılar
    analyze-video/        Gemini'ye video gönderir, sonucu kaydeder
    chat/                 analiz hakkında sohbet, geçmişi kaydeder
    check-admin/          admin.html'in ilk yetki kontrolü (hafif kontrol)
    admin-data/           GERÇEK admin verisi - her çağrıda admin kontrolü yapar
    toggle-admin/         admin yetkisi verme/alma - her çağrıda admin kontrolü yapar
```

## Güvenlik notları

- **Admin koruması iki katmanlı:** `admin.html` açılır açılmaz `check-admin`
  fonksiyonunu çağırır (hafif kontrol, sayfayı gizlemek/göstermek için).
  Ama gerçek veri (`admin-data`) ve gerçek yetki değişimi (`toggle-admin`)
  fonksiyonları **kendi içlerinde ayrıca** admin kontrolü yapar. Yani
  tarayıcı tarafındaki JS kontrolü tamamen atlatılsa/devre dışı bırakılsa
  bile, admin olmayan biri hiçbir gerçek veriye ulaşamaz veya hiçbir şeyi
  değiştiremez — çünkü sunucu (edge function) her istekte kimliği
  kullanıcının gerçek access token'ından doğrulayıp veritabanındaki
  `is_admin` bayrağına bakıyor.
- `SUPABASE_SERVICE_ROLE_KEY` ve `GEMINI_API_KEY` sadece Supabase'in
  "secrets" deposunda durur, hiçbir zaman `frontend/` klasörüne veya
  GitHub'a yazılmaz.
- Her kullanıcı, Supabase RLS politikaları sayesinde veritabanında sadece
  kendi videosunu/sohbetini görebilir.

## Sırada ne var?

Bana istediğin değişiklikleri söyle, kodu güncelleyip sana tekrar tüm
dosyaları vereceğim.
