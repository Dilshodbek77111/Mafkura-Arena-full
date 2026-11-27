# Phase 5 — umumiy ball sertifikatlari

Sana: 2026-11-26

## Amalga oshirildi

- `007_point_milestone_certificates.sql` migratsiyasi `user_certificates` reyestrini yaratadi.
- 3000 va 7500 ball marralari uchun bitta foydalanuvchiga bittadan sertifikat beriladi.
- Sertifikat yozuvi quiz urinishini yakunlash tranzaksiyasida yaratiladi; anti-cheat jarimasi avval hisoblanadi.
- `(user_id, milestone_points)` unique constraint takroriy sertifikat chiqarishni bloklaydi.
- Sertifikatlar append-only: UPDATE, DELETE va TRUNCATE trigger orqali rad etiladi.
- `GET /api/v1/quiz/certificates` foydalanuvchining sertifikat reyestrini qaytaradi.
- Dashboardda sertifikatlar, ball marrasi, berilgan paytdagi jami ball, sana va public kod ko'rsatiladi.

## Tekshiruv

- Backend `npm run build`: PASS.
- Frontend `tsc --noEmit`: PASS.
- O'zgartirilgan dashboard fayli ESLint: PASS.
- Jest: to'liq ishga tushmadi. Dastlab `jest` binari permission denied berdi; `node node_modules/jest/bin/jest.js --runInBand` urinishida `@unrs/resolver-binding-linux-x64-gnu` native modul yo'qligi sababli npm install urinishiga o'tdi va vaqt chegarasida tugamadi.
- PostgreSQL 16 da yangi migratsiya hali bajarilmadi; shu sabab DB integratsiyasi tasdiqlanmagan.

## Hali yo'q

- Sertifikatni PDF ko'rinishida chiqarish.
- Public code orqali ommaviy tekshiruv sahifasi.
- 10 kunlik davr sertifikatlari (alohida mahsulot qoidasi va DB oqimi).
