# Phase 3 — texnik audit va tuzatishlar

Sana: 2026-11-23

## Ushbu tekshiruvda bajarilgan ishlar

1. Docker API image build bosqichidagi `npm ci` lockfile talabini bartaraf etish uchun `npm install --legacy-peer-deps` ishlatilishi tekshirildi. Bu vaqtinchalik yechim; lockfile hali yaratilmagan.
2. Compose ichidagi PostgreSQL manzili `db:5432` ekanligi tekshirildi; `.env.example` esa hostdan ishga tushirish uchun `localhost` ishlatadi.
3. Admin savol/to'plam amallari va audit yozuvlari bir tranzaksiyada bajarilishini tekshirildi.
4. Viktorina javobida vaqt `quiz_attempts` qatori bloklangandan keyin olinishi tekshirildi.
5. Deadline tengligida (`now === deadline_at`) savol muddati tugagan deb hisoblanadigan qilindi.
6. Muddati o'tgan javobni yuborish jarayonida `NO_OPEN_QUESTION` xatosi sabab tranzaksiya rollback bo'lib, `UNANSWERED` holati saqlanmay qolishi tuzatildi: timeout yakuni commit qilinadi, so'ng xato qaytariladi.
7. `cycleAccuracyPercent()` uchun `total > 0` va `correct <= total` validatsiyasi qo'shildi.
8. Yakunlangan quiz javobining ID, pozitsiya, vaqt, javob va ball maydonlarini DB darajasida o'zgartirishni bloklaydigan `004_strict_quiz_answer_immutability.sql` migratsiyasi qo'shildi.
9. `.env.example` ichidagi shaxsiy email o'rniga namuna manzil qo'yildi.
10. Eskirgan `dist` build artefakti arxivdan olib tashlandi.

## Tekshiruv natijalari

- 51 ta TypeScript fayli `transpileModule` orqali sintaksis tekshiruvidan o'tdi: 0 ta sintaksis diagnostikasi.
- Sof domain modullari (`time`, `scoring`, `normalize`) strict TypeScript bilan kompilyatsiya qilindi.
- 9 ta mustaqil runtime assertion muvaffaqiyatli o'tdi.
- Yangi E2E testlar qo'shildi: deadline'ning aynan 60-soniyasida javob rad etilishi; yakunlangan javobning `answered_at` va `deadline_at` maydonlari o'zgarmasligi.

## Hali bajarilmagan / tasdiqlanmagan

- Jest unit va E2E suite to'liq ishga tushirilmadi.
- PostgreSQL migratsiyalari real PostgreSQL 16 serverida bajarilmadi.
- Docker image va `docker compose up` tekshiruvi bajarilmadi.
- To'liq TypeScript type-check va production build bajarilmadi.

Sabab: dependency o'rnatish ikki marta urinildi; oxirgi urinish 300 soniya kutgandan keyin ham npm registry DNS so'rovidagi `EAI_AGAIN` sabab tugamadi. Logda `registry.npmjs.org` ga ulanish qayta-qayta muvaffaqiyatsiz bo'lgan. Muhitda PostgreSQL va Docker executable ham mavjud emas. Shu sabab build/Jest/PostgreSQL/Docker natijalarini PASS deb ko'rsatish mumkin emas. `TEST_DATABASE_URL` berilmasa, DB integratsiya suite'lari `describe.skip` orqali o'tkazib yuboriladi — bu haqiqiy DB test bajarildi degani emas.

## Muhim mahsulot darajasidagi bo'shliqlar

Quyidagi funksiyalar sof hisoblash yordamchilari yoki DB enum/ustunlari darajasida ko'rinadi, lekin Phase 3 API/service oqimiga ulanmagan:

- Replay urinishlari va 10% reyting balli.
- Anti-cheat hodisalarini qayd etish, ikkinchi hodisada 40% jarima qo'llash.
- 10 kunlik davr natijalari, reyting va sertifikatlarni ishlab chiqarish.
- Email outbox'ni jo'natuvchi worker.
- Frontend va bildirishnomalar interfeysi.

Bu holat README'dagi Phase 3 doirasi bilan mos: reyting, sertifikat, streak, anti-cheat, email va sayt sahifalari hali yo'q. Ularni tayyor deb ko'rsatmaslik kerak.

## Keyingi majburiy tekshiruv

1. Internetga chiqish mavjud muhitda `npm install --package-lock-only --legacy-peer-deps` va `npm ci` bilan lockfile yaratish/tekshirish.
2. `npm run build` va `npm test`.
3. Alohida, faqat test uchun mo'ljallangan PostgreSQL bazasida `TEST_DATABASE_URL=... npm test`.
4. PostgreSQL 16 bilan barcha migratsiyalar, shu jumladan 004 migratsiyani upgrade yo'li orqali tekshirish.
5. Docker build va Compose smoke test.
