# Tejash — o‘zgaruvchan daromad uchun Telegram Mini App

## 0. Renderga joylash (tavsiya, do‘stlar bilan ulashish uchun)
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
