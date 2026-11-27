# Phase 10 — 24 soatlik streak va freeze

## Mahsulot qoidalari

- Foydalanuvchi kunlik vazifani boshlaganda 24 soatlik oyna ochiladi. Sahifadan chiqish vazifani to'xtatmaydi; shu muddat ichida qaytib davom ettirishi mumkin.
- Vazifa 5 ta maxsus savoldan iborat. Savollar har foydalanuvchi uchun tasodifiy tanlanadi; avval ishlatilmagan savollar va so'nggi 24 soatda boshqa foydalanuvchilarga berilmagan savollar ustuvor. Bankda yetarli savol bo'lmasa fallback takrorlashga ruxsat beradi.
- 5 savolning barchasiga bir martadan javob yuborilganda vazifa bajarilgan hisoblanadi va streak +1 bo'ladi. Bu task completion; javoblarning to'g'riligi streak increment sharti emas. Har bir javobning to'g'riligi alohida ko'rsatiladi.
- Keyingi vazifa oldingi 24 soatlik oyna tugagandan keyin boshlanadi. Foydalanuvchi keyingi vazifani boshlashni kechiktirsa, o'tkazib yuborilgan 24 soatlik oynalar keyingi so'rovda lazy tarzda hisoblanadi.
- Birinchi streak vazifasi boshlangan payt 15 kunlik freeze davrining anchor'i bo'ladi. Streak uzilishi anchorni reset qilmaydi.
- Har 15 kunlik davrda 2 freeze. Manual va automatic freeze bir xil kvotani ishlatadi; foydalanilmagan kvota keyingi davrga ko'chmaydi.
- Manual freeze faqat faol vazifa va mavjud non-zero streak uchun ishlaydi. Freeze qilingan kun streak soniga qo'shilmaydi, lekin joriy streak saqlanadi.
- 24 soatlik vazifa tugallanmasa, available freeze avtomatik ishlatiladi. Freeze qolmasa streak 0 ga tushadi. Bir necha oynani o'tkazib yuborish keyingi so'rovda har bir 24 soatlik oynaga nisbatan hisoblanadi.
- Freeze hodisalari in-app notification bilan bildiriladi; freeze uchun email yuborilmaydi.
- Email reminder'lar 5, 10, 15 va 20-soatlarda (maksimum 4) yuboriladi. 5 savol tugashi yoki 24 soat tugashi bilan qolgan pending reminder'lar bekor qilinadi.

## API

- Background expiry worker har 30 soniyada muddati o'tgan faoliyatlarni tekshiradi; freeze/reset foydalanuvchi keyingi sahifaga kirishini kutmaydi.
- `GET /api/v1/streak/current`
- `POST /api/v1/streak/start`
- `POST /api/v1/streak/questions/:id/answer` — `{ "text": "..." }`
- `POST /api/v1/streak/freeze`
- `GET /api/v1/notifications`
- `POST /api/v1/notifications/:id/read`

Barcha endpointlar `FullAccessGuard` bilan himoyalangan. Yozuvchi endpointlar 01:00–11:00 Asia/Tashkent oralig'ida read-only rejimga bo'ysunadi.

## Ma'lumotlar bazasi

`011_streak.sql` streak profili, 24 soatlik activity, snapshot savollar, freeze ledger, append-only freeze ishlatishlari va unique faol activity cheklovini qo'shadi.

## Tekshiruv

- Backend production TypeScript build: PASS.
- Backend to'liq TypeScript check (test fayllari bilan): PASS.
- Frontend TypeScript: PASS.
- Frontend ESLint: PASS.
- Email template smoke checks: 6/6 PASS.
- Jest: ishga tushmadi — arxivdagi `unrs-resolver` uchun Linux native binding yo'q; npm fallback registryga ulanishda timeout bo'ldi.
- PostgreSQL migratsiya va DB integration: bajarilmadi — ushbu ish muhitida PostgreSQL server/`psql` mavjud emas.
- Next.js production build: bajarilmadi; platformaga mos SWC binary mavjudligi tasdiqlanmagan.

Shuning uchun ushbu bosqich source-level va TypeScript tekshiruvlaridan o'tgan, lekin real PostgreSQL/Jest/production build bilan hali to'liq tasdiqlanmagan.
