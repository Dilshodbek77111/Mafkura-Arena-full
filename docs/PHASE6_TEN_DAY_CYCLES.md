# Phase 6 — 10 kunlik davr

Sana: 2026-11-26

## Amalga oshirildi

- `008_ten_day_cycles.sql`: davrlar, 10 ta to'plam tanlovi, urinishga `cycle_id`, davr sertifikati jadvallari.
- Davr ochishda foydalanuvchi 10 ta unikal `pack_date` bo'yicha e'lon qilingan MAIN to'plamni tanlaydi; har birida aynan 30 savol bo'lishi kerak.
- Tanlangan to'plamlar va davr ta'rifi DB triggerlari bilan o'zgarmas.
- Davr 10×24 soat faol va 2×24 soat tanaffus. Keyingi davr tanaffus tugagach ochiladi.
- Tanlangan to'plamlarning MAIN urinishlari `cycle_id` bilan bog'lanadi; REPLAY davr foiziga kirmaydi.
- 10 kun tugagach tugallanmagan savollar `UNANSWERED` qilinadi; keyin javob yuborish mumkin emas.
- Foiz maxraji doim 300; GOLD ≥95%, SILVER ≥80%, BRONZE ≥60%; past bo'lsa sertifikat berilmaydi.
- Davr sertifikatlari append-only va bitta davrga bittadan.
- Dashboardda 10 ta to'plam tanlash, davr progressi va sertifikat holati ko'rsatiladi.

## API

- `POST /api/v1/quiz/cycles` — `{ "packIds": [10 ta ID] }`
- `GET /api/v1/quiz/cycles/current`
- `GET /api/v1/quiz/cycles/:id`

## Tekshiruv

- O'zgartirilgan TypeScript/TSX fayllari `transpileModule` bilan sintaksis tekshiruvidan o'tdi: PASS.
- `npm ci --offline` dependency cache'da `yocto-queue` paketi yo'qligi sababli bajarilmadi.
- Shu sababli to'liq TypeScript type-check, Jest, Next.js build va PostgreSQL migration/integration testlari bajarilmadi. Ular PASS deb belgilanmagan.

## Qolgan cheklovlar

- Davr sertifikati PDF va public verification sahifasi hali yo'q.
- Davr sertifikati 10 kun tugagach foydalanuvchi cycle holatini so'raganda lazy tarzda chiqariladi; alohida scheduler yo'q.
- 10 kun + 2 kunlik vaqt qoidasi D-052/D-053 sifatida vaqtinchalik qaror qilib qayd etilgan.
