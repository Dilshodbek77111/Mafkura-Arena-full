# Phase 8 — Javobga e'tiroz bildirish

## Foydalanuvchi oqimi

1. Foydalanuvchi faqat o'zining `MAIN` urinishidagi `WRONG` javob bo'yicha e'tiroz yuboradi.
2. Har bir javob uchun bitta e'tiroz ruxsat etiladi.
3. Sabablar: `ANSWER_VARIANT`, `QUESTION_AMBIGUOUS`, `ANSWER_KEY_ERROR`, `OTHER`.
4. Izoh 10–1500 belgi bo'lishi kerak.
5. Foydalanuvchi `GET /complaints` orqali o'z e'tirozlari holatini ko'radi.

## Admin oqimi

1. `complaint.review` ruxsatiga ega admin `GET /admin/complaints/pending` orqali navbatni ko'radi.
2. Admin savol matni, foydalanuvchi javobi, saqlangan to'g'ri javob va qabul qilingan variantlarni ko'radi.
3. Tasdiqlash yoki rad etish `POST /admin/complaints/:id/review` orqali bajariladi.
4. Rad etishda sabab majburiy.
5. Tasdiqlansa, asl savol snapshotidagi ball `COMPLAINT_APPROVED` manbasi bilan append-only score ledger'ga bir marta qo'shiladi.
6. Agar shu urinishda anti-cheat jarimasi qo'llangan bo'lsa, jarima summasi `CHEAT_PENALTY_REFUND` yozuvi bilan o'sha urinish uchun faqat bir marta qaytariladi.
7. Umumiy ball 3000 yoki 7500 marrasidan o'tsa, sertifikat o'sha tranzaksiyada idempotent yaratiladi.
7. Har bir qaror admin audit log'ga yoziladi va foydalanuvchiga ichki notification yuboriladi.

## Muhim chegaralar

- Javob snapshoti va dastlabki javob yozuvi o'zgarmaydi.
- Tasdiqlash ball kompensatsiyasi beradi; tarixiy `WRONG` holatini `CORRECT`ga aylantirmaydi.
- Shu sababli bu birinchi versiya 10 kunlik sertifikat foizini yoki PERFECT_TEN yutug'ini qayta hisoblamaydi.
- REPLAY, VERIFICATION, `CORRECT` va `UNANSWERED` javoblar uchun e'tiroz qabul qilinmaydi.
- Foydalanuvchi e'tiroz yuborish va admin qaror chiqarish faqat faol vaqt oynasida mumkin.

## Migratsiya

`010_complaints.sql` — e'tiroz jadvali, bir javobga bitta e'tiroz cheklovi va urinish/javob bog'lanishining qo'shimcha referensial yaxlitligi.
