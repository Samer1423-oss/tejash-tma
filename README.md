# Tejash — o‘zgaruvchan daromad uchun Telegram Mini App

## 0.1 Yangi imkoniyatlar
- **4 til:** o‘zbek (lotin), o‘zbek (kirill, avtomatik transliteratsiya), rus, ingliz. Botda `/lang`, ilovada Sozlama. Tanlov qurilmada (localStorage) va serverda (`profiles` jadvali) saqlanadi. Yangi til uchun `src/shared/i18n.ts`.
- **Mavzular:** Telegram (avto), Yorug‘, Qorong‘i, Yashil moliya, Tungi tilla. Botda `/theme`, ilovada Sozlama. Ranglar `src/web/index.css` dagi CSS o‘zgaruvchilari.
- **Bot buyruqlari:** `/start /pay /code /status /lang /theme /share /help`. Admin uchun `/revoke KOD|ID`, `/grant ID`.
- **To‘lov va kirish kodi (ixtiyoriy):** `CARD_NUMBER`, `PRICE_UZS` va admin (`ADMIN_USERNAME` yoki `ADMIN_TG_ID`) berilsa yoqiladi; `CARD_HOLDER` ixtiyoriy. `ADMIN_USERNAME` berilsa, admin botga birinchi `/start` bosganda ID avtomatik bog‘lanadi va bazada saqlanadi.
  1. Foydalanuvchi `/pay` orqali karta va narxni ko‘radi, chekni (rasm yoki PDF) botga yuboradi.
  2. Bot chekni adminga “Kod berish (Tasdiqlash)” va “Rad etish” tugmalari bilan yuboradi. Admin avval botga `/start` bosgan bo‘lishi kerak (yuqoridagi `ADMIN_USERNAME` holatida shu bilan bog‘lanadi).
  3. Tasdiqlansa 8 belgili kod yaratiladi va foydalanuvchiga yuboriladi. Kod faqat shu foydalanuvchining Telegram ID’siga bog‘langan, bir marta ishlaydi, `CODE_TTL_DAYS` kundan keyin eskiradi. Holatlari: unused, used, expired, revoked.
  4. Foydalanuvchi kodni `/code KOD` yoki ilovadagi “To‘lov va kod kiritish” ekranida kiritadi. Ruxsatsiz foydalanuvchining ma’lumot API’lari 403 qaytaradi.
  Eslatmalar faqat ruxsati borlarga yuboriladi. Ruxsatni olish: `/revoke KOD` yoki `/revoke ID`.
- GitHub Pages (serversiz) versiyasida to‘lov tizimi ishlamaydi: u faqat server bilan ishlaydi.

## 0. Cloudflare Workers'ga joylash (bepul, kartasiz) — admin/to‘lov bilan

1. Cloudflare → **Workers & Pages → Create → Import a repository** → shu GitHub repo.
2. Build command: `npm ci && npm run build`, Deploy command: `npx wrangler deploy`.
3. Worker → **Settings → Variables and Secrets** (tur: *Secret*): `BOT_TOKEN`, `DATA_KEY` (o‘zingiz o‘ylab topgan uzun tasodifiy qator; yo‘qotmang, o‘zgartirmang), `CARD_NUMBER`, `CARD_HOLDER`, `ADMIN_USERNAME`. Narx `wrangler.jsonc` da (`PRICE_UZS`).
4. Brauzerda bir marta oching: `https://<worker-manzil>/setup` (webhook, menyu, buyruqlar o‘rnatiladi).
5. Admin botga `/start` yozadi — admin ID avtomatik bog‘lanadi. Chek → admin tugmasi → kod.

Ma’lumotlar bitta SQLite-li Durable Object'da saqlanadi (`worker/`), kunlik eslatma Cron Trigger orqali (19:00 Toshkent).

## 0b. Renderga joylash (pullik, eski yo‘l)
1. Bu papkani GitHub'ga yuklang (yangi bo‘sh repo).
2. Brauzerda oching: `https://render.com/deploy?repo=https://github.com/<login>/<repo>`
3. `BOT_TOKEN` ga @BotFather tokenini kiriting, Deploy bosing. `DATA_KEY` va manzil avtomatik.
4. Tayyor bo‘lgach botga /start yozing. Menyu tugmasi va buyruqlarni bot o‘zi sozlaydi.
5. Do‘stlarga botdagi /share havolasini yuboring: har kimning ma’lumoti alohida.

`render.yaml` diskli (starter) tarifda. Bepul tarif uchun `plan: free`, diskni olib tashlang va
`KEEP_ALIVE=1` qo‘shing, lekin har deploy/qayta ishga tushganda ma’lumot o‘chadi.

## 1. Kompyuterda sinash (demo rejim, bot shart emas)
Node.js 22 kerak.

    npm install
    npm run dev          # http://localhost:5173

Sozlama → "Namuna ma’lumot yuklash".

## 2. Telegramga ulash
1. @BotFather → /newbot → tokenni oling.
2. `cp .env.example .env`, so‘ng BOT_TOKEN, DATA_KEY (`openssl rand -hex 32`) va WEBAPP_URL ni yozing.
3. `npm run build && npm start` (port 3000).
4. HTTPS manzil kerak. Sinov uchun: `cloudflared tunnel --url http://localhost:3000`
   (chiqqan manzilni WEBAPP_URL ga yozib, serverni qayta ishga tushiring).
5. @BotFather → /mybots → bot → Bot Settings → Menu Button → shu manzilni kiriting.
6. Botga /start bosing va menyu tugmasi orqali ilovani oching.

Doimiy ishlashi uchun: diski saqlanib qoladigan VPS + Caddy/Nginx (HTTPS) + pm2 yoki systemd.
Bepul "serverless" hostinglarda SQLite fayli o‘chib ketishi mumkin.

## 3. API
Har bir so‘rovda `Authorization: tma <initData>`. initData 24 soatgacha amal qiladi.

| So‘rov | Vazifa |
|---|---|
| GET /api/state | `{ state, rev }` |
| PUT /api/state `{ state, rev }` | saqlash; rev eskirgan bo‘lsa 409 va yangi holat |
| DELETE /api/state | serverdagi ma’lumotni o‘chirish |
| POST /api/export `{ format: "csv" \| "json" }` | faylni bot chatiga yuborish |

Baza: `users(id, data BLOB shifrlangan State, rev, reminded)`. State sxemasi: `src/shared/schema.ts`.

## 4. Hisob-kitob qoidalari (`src/shared/logic.ts`)
- Sof qoldiq = daromad − chiqim − tejash (shu oy).
- Bazaviy oy = oxirgi 6 tagacha tugagan oyning o‘rtachasi yoki minimumi (yoki qo‘lda).
- Avto-tejash = kirimning P% + bazadan ortgan qismning B% (kirimdan oshmaydi).
- Taqsimot: avval yostiqcha, to‘lgach keyingi maqsadlar.

## 5. Xavfsizlik va cheklovlar
- Bazadagi ma’lumot AES-256-GCM bilan shifrlangan. Kalit serverda, ya’ni server egasi o‘qiy oladi.
- DATA_KEY va bazaning zaxira nusxasini alohida saqlang. Kalit yo‘qolsa, ma’lumot tiklanmaydi.
- USD kursi qo‘lda kiritiladi. Yozuvni tahrirlash yo‘q: o‘chirib, qayta kiritiladi.

Testlar: `npm test`.

## Modullar katalogi (storefront)

Mini App do‘kon ko‘rinishida ochiladi: qidiruv, kategoriya tablari, modul kartochkalari va ularning sahifasi (bottom sheet).
Ruxsati yo‘q foydalanuvchi katalogni ko‘radi, modulni ochmoqchi bo‘lsa to‘lov/kod oynasi chiqadi (botdagi `/pay`, `/code` oqimi).

- Modullar ro‘yxati: `src/shared/appsCatalog.ts`. **Yangi modul** qo‘shish uchun `CATALOG` ga obyekt yozing (matnlar uz/ru/en, kirill o‘zbekchadan avtomatik), so‘ng `src/web/ModuleHost.tsx` dagi `MODULE_SCREENS` ga ekranni ulang.
- Faollashtirilgan modullar `State.modules` da saqlanadi (asosiy modul doim faol).
- **Deep link:** Mini App manzili oxiriga `?m=<modul>` (`core`, `reserve`, `recurring`, `goals`, `export`) yoki Telegram `startapp=<modul>`. Botda `/apps` barcha modullarga tugma beradi, `/open goals` bittasiga.
- Barcha modullar bitta to‘lov bilan ochiladi. Reyting va yuklab olish sonlari ko‘rsatilmaydi (soxta raqam yo‘q), faqat badge: Asosiy, Yangi, Tavsiya.
