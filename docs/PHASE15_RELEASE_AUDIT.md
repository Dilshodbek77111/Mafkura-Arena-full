# PHASE 15 — Final release audit

Sana: 2026-11-27

## Tekshirildi

- 011 gacha bo'lgan SQL migratsiyalar ketma-ketligi.
- API controller -> service -> repository/DB qatlamlari.
- Auth/session/CSRF/RBAC.
- 01:00–11:00 read-only qoidasi.
- MAIN/REPLAY/VERIFICATION ajratilishi.
- Anti-cheat va 40% penalty.
- 10 kunlik cycle va 300 savolli maxraj.
- PERFECT_TEN achievement.
- Complaints va admin review.
- 24 soatlik streak/freeze.
- Certificate public verification.
- Admin verification/document access.
- Frontend route'lari.
- Relative source importlari.

## Static audit natijasi

- Source-relative importlar: missing source import aniqlanmadi. `next-env.d.ts` ichidagi `.next` generated type importlari build vaqtida Next.js tomonidan yaratiladi.
- Migrationlar: 001–011 ketma-ket mavjud.
- Frontend asosiy route'lari mavjud: home, login, register, verify-email, verification, dashboard, quiz, profile, streak, admin, certificate.
- SMTP outbox worker NestJS lifecycle orqali ishga tushadi.
- Admin verification hujjati signed URL orqali beriladi; URL 60 soniya amal qiladi.

## Production release blockerlari

Quyidagilar ushbu sandboxda haqiqiy PASS sifatida tasdiqlanmadi:

1. `npm ci` — registry DNS/network timeout sabab dependency'lar o'rnatilmadi.
2. API `npm run build` — dependency'lar yo'qligi sabab sandboxda qayta bajarilmadi.
3. Jest unit/E2E — dependency'lar yo'qligi sabab bajarilmadi.
4. PostgreSQL migration smoke test — real PostgreSQL server mavjud emas.
5. PostgreSQL E2E — real test database mavjud emas.
6. Next.js production build — local dependency tree yo'qligi sabab bajarilmadi.
7. Docker Compose smoke test — Docker daemon mavjud emas.

Shuning uchun ushbu bosqichda `PRODUCTION READY` degan hukm chiqarilmaydi.

## Mahsulot qoidalari bo'yicha muhim qarorlar

- SMS verification ataylab keyinga qoldirilgan va phone verification ACTIVE sharti sifatida ishlatilmaydi.
- 4 soatlik verification SLA faqat overdue flag sifatida ishlaydi; avtomatik approve/reject yo'q.
- 10 kunlik cycle: 10 ta turli sanali MAIN pack, har biri 30 savol, maxraj 300.
- Streak: 24 soat, 5 maxsus savol, 15 kunlik davrda jami 2 freeze; freeze kuniga streak +1 bermaydi.
- PERFECT_TEN: MAIN attempt ichida Asia/Tashkent kalendar kunida ketma-ket 10 CORRECT.

## Release tavsiyasi

Target machine'da quyidagi ketma-ketlik bajarilmaguncha production deploy qilinmasin:

```bash
cd apps/api
npm ci
npm run build
TEST_DATABASE_URL=postgresql://.../mafkura_arena_test npm test
DATABASE_URL=postgresql://.../mafkura_arena npm run migrate
cd ../web
npm ci
npm run build
```

Keyin real PostgreSQL bilan smoke test, admin login, registration -> email verification -> document verification -> MAIN quiz -> replay -> complaint -> certificate -> streak oqimi tekshiriladi.
