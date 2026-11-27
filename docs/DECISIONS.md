# DECISIONS (2026-11-22)

Belgilar: [TEMP] — vaqtinchalik xavfsiz yechim, tasdiq kerak. [OPEN] — hal qilinmagan.

- D-001 Ikkinchi master prompt (v2) birinchisidan (v1) ustun. Ular zid joyda v2 olinadi.
- D-002 Prisma CLI 7.10.1 (@prisma/client bilan bir xil), TypeScript 5.9 (ts-jest mosligi). Sandboxda binaries.prisma.sh yopiq: `prisma generate/migrate` YURGIZILMAGAN; sxema Prisma WASM validatori bilan tekshirilgan (VALID).
- D-003 Vaqt: Asia/Tashkent = UTC+5 qat'iy offset (1991-yildan DST yo'q). Bazada UTC.
- D-004 Asosiy urinish unikalligi: QuizAttempt.mainLockPackId (MAIN uchun = packId, boshqasi NULL) + @@unique([userId, mainLockPackId]).
- D-005 [TEMP] Replay ball faqat bir marta har (user, savol) uchun (idempotencyKey `replay:{user}:{question}`) — ball "fermasi"ning oldini oladi. v2 buni aniq aytmagan.
- D-006 [TEMP] Foydalanuvchi hech qachon ishlamagan eski to'plam = MAIN urinish (to'liq ball, davr foiziga kiradi). Avval ishlangan to'plam = REPLAY (10%, sertifikatga kirmaydi).
- D-007 [TEMP] 01:00 da ochiq savol: v2 ham "javobsiz" ham "yangi 60 soniya" deydi (ziddiyat). Tanlandi: savol javobsiz BELGILANMAYDI, urinish PAUSED, 11:00 da yangi 60 soniya.
- D-008 Streak muddati texnik tanaffusda ham davom etadi (v2); Freeze avtomatik. Foydalanuvchi 01:00–11:00 da bajara olmaydi — bu adolatsizlik riski sifatida qayd etildi.
- D-009 [TEMP] "Mukammal seriya": to'plam chegarasida va kun oxirida nolga tushadi; PENDING_REVIEW javoblar hal bo'lguncha seriyaga hisoblanmaydi, hal bo'lgach qayta hisoblanadi.
- D-010 [TEMP] Anti-cheat MAIN va REPLAY urinishlarga qo'llanadi; VERIFICATION testiga qo'llanmaydi.
- D-011 Jarima to'plam oxiridagi jami ballga (v2), eng yaqin butun; e'tiroz qabul bo'lsa CHEAT_PENALTY_REFUND yozuvi. Berilgan ball sertifikati avtomatik bekor qilinmaydi.
- D-012 [OPEN] Streak: o'tkazib yuborilgan oynani qachon aniqlash (oyna tugagach keyingi 24 soat ichida boshlanmasa?) — Phase 6 dan oldin javob kerak.
- D-013 [OPEN] 16–17 yoshlilarning to'liq ismi ommaviy ko'rsatilishi (v2 talabi) — huquqiy xavf, yuristdan tekshirish.
- D-014 Ball qiymatlari: EASY 10, MEDIUM 20, HARD 30 (v2; "Juda qiyin"/50 olib tashlangan). SystemSetting da saqlanadi.
- D-015 Hosting tanlanmagan; tariflar va lokalizatsiya talabi tekshirilmaguncha qaror yo'q.
- D-016 Frontend (Next.js) hali boshlanmagan — Phase 2 bilan birga.

## Phase 2 (auth) — 2026-11-22
- D-017 [bekor qilingan, D-033 ga qarang] Auth hozircha PORTLAR (src/auth/ports.ts) ustiga qurilgan; Prisma adapterlari yozilmagan, chunki sandboxda `prisma generate` ishlamaydi (binaries.prisma.sh yopiq). Testlar xotiradagi soxta repolar bilan; ular FAQAT test uchun, mahsulotga ulanmaydi.
- D-018 Sessiya: server tomonidagi opaque token (httpOnly cookie), bazada faqat SHA-256 xesh. JWT ishlatilmaydi. CSRF: SameSite=Lax + mutating so'rovlarda maxsus header (controller bosqichida).
- D-019 Parol xeshi: Argon2id (@node-rs/argon2, m=19 MiB, t=2, p=1).
- D-020 Email kodi: 6 xonali, 15 daqiqa, maks 5 urinish, bazada HMAC xesh. Kod outbox payloadida ochiq turadi (yuborish uchun), yuborilgach tozalanishi kerak.
- D-021 Login bloklash: 5 xato → 15 daqiqa (email va IP bo'yicha alohida kalit). Parol to'g'ri bo'lgandan KEYINGINA holat (email tasdiqlanmagan/bloklangan) oshkor qilinadi.
- D-022 [TEMP] Oddiy foydalanuvchi paroli 8–128 belgi (v2 faqat admin uchun qoida bergan). Telefon faqat O'zbekiston (+998).
- D-023 [TEMP] Auth endpointlari (register, verify, login, logout) read-only vaqtda ham ishlaydi — foydalanuvchi ma'lumotini ko'rishi uchun login kerak. v2 buni taqiqlamagan.
- D-024 [OPEN] Telefon SMS tasdig'i hali yo'q (provayder tanlanmagan, bepul/pullik masalasi). ACTIVE holatga o'tish sharti (hujjat + telefon) shu hal bo'lgach yoziladi.
- D-025 Takroriy email/telefon aniq xato bilan qaytariladi (EMAIL_TAKEN/PHONE_TAKEN) — v2 test ro'yxati shuni talab qiladi; enumeratsiya xavfi qabul qilingan.
- D-026 [TEMP] Hujjat urinishlari: jami 4 (+admin bergan qo'shimcha). Ogohlantirish 2-urinish yuborilganda boshlanadi (v2 "ikkinchi urinishda ogohlantirish" aniq emas). Blok — 4-rad etishda (yoki 4+extra).
- D-027 [TEMP] Hujjat formati: JPG/PNG/WebP/PDF, maks 5 MB; tur magic bytes bo'yicha tekshiriladi, deklaratsiyaga ishonilmaydi. Avatar limiti 2 MB.
- D-028 Hujjat kaliti `documents/{userId}/{48 hex}` (taxmin qilib bo'lmaydi), faqat imzolangan 60 soniyalik URL; har ko'rish audit logga.
- D-029 Saqlash muddati: tasdiqlangan 90, rad etilgan 30 kun (v2). Avtomatik o'chirish `autoPurgeEnabled=false` — qonuniy tekshiruvdan keyingina yoqiladi. Scheduler hali ulanmagan.
- D-030 Hujjat tasdiqlansa ham telefon tasdiqlanmagan bo'lsa foydalanuvchi ACTIVE bo'lmaydi (v2: SMS majburiy). SMS yo'qligi sababli hozircha hech kim ACTIVE bo'la olmaydi — D-024 hal bo'lishi shart.
- D-031 [OPEN] 4 soatlik tekshiruv muddati o'tib ketsa nima bo'lishi (eskalatsiya? avtomatik tasdiq mumkin emas) v2 da yo'q. Hozir faqat `overdue` bayrog'i hisoblanadi.
- D-032 RBAC: Head Admin — hamma huquq; Admin — admin.manage, settings.write, audit.view dan tashqari hammasi.

## Phase 2b — foydalanuvchi qarorlari (2026-11-22)
- D-033 Prisma ISHLATILMAYDI (foydalanuvchi: "Prisma majburiy emas"). Tanlandi: node-postgres (`pg`) + qo'lda yozilgan SQL migratsiyalar (apps/api/migrations) + oddiy repository sinflari. Sabab: sandboxda Prisma binarylari yuklanmaydi, `pg` esa haqiqiy PostgreSQL 16 bilan to'liq sinaldi. Eski sxema docs/archive/ da qoldirildi.
- D-034 Har modul o'z migratsiyasini qo'shadi (001_core.sql: users, tasdiqlash, sessiya, admin, audit, outbox, notifications). Audit log DB triggerlari bilan append-only (UPDATE/DELETE/TRUNCATE rad etiladi, sinalgan).
- D-024 [HAL QILINDI] Telefon SMS tasdig'i KEYINGA QOLDIRILDI (foydalanuvchi). Telefon yig'iladi, lekin tasdiqlanmaydi; `requirePhoneVerified=false` (v2 dan ongli chetlanish). Keyinchalik yoqish uchun config bayrog'i bor.
- D-030 [YANGILANDI] SMS yo'qligi sababli hujjat tasdiqlansa foydalanuvchi ACTIVE bo'ladi.
- D-031 [HAL QILINDI] 4 soatlik tekshiruv muddati o'tib ketsa hech qanday avtomatik harakat yo'q (foydalanuvchi: "hech narsa"); faqat `overdue` bayrog'i hisoblanadi.

## Phase 2d — HTTP qatlami (2026-11-22)
- D-035 NestJS 11 (CommonJS) ga mahkamlandi: 12-versiya ESM-only va Jest bilan ishlamaydi.
- D-036 CSRF: double-submit cookie (`csrf`) + `X-CSRF-Token` sarlavhasi + Origin tekshiruvi (CORS_ORIGIN ro'yxati). Sessiya cookie: httpOnly, SameSite=Lax, productionda Secure.
- D-037 Rate limit DB-asosida (rate_limits jadvali, fixed window) — bir necha server nusxasida ham to'g'ri ishlaydi. Login bloklash alohida (login_throttle).
- D-038 Hujjat fayllari: LocalFsStorage (private papka, 0600) + HMAC imzolangan 60 soniyalik havola. Faqat bitta serverli (VPS) joylashtirish uchun. Bulut/ko'p serverli variant uchun S3-mos adapter keyin (DocStorage porti tayyor).
- D-039 Hujjat yuklash: multipart emas, xom fayl tanasi (Content-Type = fayl turi) — qo'shimcha kutubxonasiz. Tur magic bytes bo'yicha qayta tekshiriladi.
- D-040 Admin kirishi alohida (`/admin/auth/*`, `asid` cookie, 8 soat). Birinchi Head Admin: `npm run admin:create` (parol muhit o'zgaruvchisida, admin parol siyosati tekshiriladi).
- D-041 Maintenance (read-only) guard hozircha hech bir endpointga ulanmagan: auth va hujjat endpointlari v2 ro'yxatida taqiqlanmagan (D-023). Viktorina/streak/shikoyat/profil endpointlariga Phase 3+ da ulanadi.
- D-042 Email yuborish (outbox worker, SMTP) hali yo'q: kodlar outboxga yoziladi, lekin hech kimga yuborilmaydi. Haqiqiy ishga tushirishdan oldin majburiy.
- D-043 Bosh administrator: payzullayevdilshodbek13@gmail.com (foydalanuvchi buyrug'i). Parol repoga yozilmaydi: `ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run admin:create` serverda ishga tushiriladi. Buyruq takror ishlatilsa rol HEAD_ADMIN ga qaytadi va parol yangilanadi.

## Phase 3 — viktorina (2026-11-23)
- D-044 [TEMP] AI baholash ULANMAGAN (provayder va kalit yo'q). Normallashtirilgan javob asosiy yoki muqobil javobga mos kelmasa — WRONG (yakuniy). Noto'g'ri baholangan javob uchun e'tiroz tizimi Phase 4 da. AI/admin navbati (PENDING_REVIEW) sxemada bor, lekin ishlatilmaydi.
- D-045 Savol muddati serverda; tugagan savol alohida cron bilan emas, keyingi so'rovda (lazy) javobsiz deb yakunlanadi (answered_at = muddat vaqti). Shuning uchun viktorina uchun scheduler shart emas.
- D-046 Birinchi yuborilgan javob rasmiy; ikkinchi yuborish NO_OPEN_QUESTION. Parallel yuborishlar urinish qatori bloklanishi (FOR UPDATE) bilan ketma-ketlashtiriladi; ball ledgerga idempotencyKey bilan bir marta yoziladi.
- D-047 Snapshot va yakuniy natija DB triggerlari bilan o'zgarmas; score_ledger append-only (UPDATE/DELETE/TRUNCATE rad etiladi). Shu sababli testlar sxemani qayta yaratadi (TRUNCATE ishlamaydi).
- D-048 01:00 qoidasi (D-007 amalga oshirildi): muddati tanaffusga tushgan ochiq savol javobsiz belgilanmaydi, urinishda `paused=true`; 11:00 dan keyingi birinchi so'rovda yangi 60 soniya beriladi. Tanaffusga tushmagan muddat o'tgan savol read-only vaqtda ham javobsiz bo'ladi.
- D-049 [OPEN] "Izohdan keyin javob matnini o'zgartirish" (ballga ta'sir qilmaydi) serverda saqlanmaydi — faqat interfeys xususiyati bo'lib, natijaga ta'sir qilmaydi; sayt sahifasi yozilganda hal qilinadi.
- D-050 Anti-cheat (hodisalar, 40% jarima), replay, e'tirozlar, reyting va 10 kunlik davrlar Phase 4–5 ga qoldirildi; hozirgi viktorina urinishlari davrga (cycle_id) bog'lanmagan.
- D-051 Savollar to'plam e'lon qilingandan keyin ham tahrirlanishi mumkin (faqat keyingi urinishlarga ta'sir qiladi).


## Email outbox worker — 2026-11-26
- Outbox worker SMTP orqali `verify-email` xatlarini yuboradi; DB claim `FOR UPDATE SKIP LOCKED` semantikasiga ega atomik UPDATE orqali bajariladi.
- Xatlar muvaffaqiyatli yuborilgach payload tozalanadi; 5 urinishdan keyin FAILED, oraliq xatolarda exponential backoff; muddati o'tgan xatlar CANCELLED.
- PROCESSING holatida worker to'xtab qolsa, 2 daqiqadan keyin stale claim qayta tiklanadi. SMTP productionda majburiy, developmentda ixtiyoriy.
- Yetkazib berish semantikasi at-least-once: SMTP qabul qilganidan keyin DB status yozilishidan oldin jarayon uzilsa, takroriy xat yuborilishi mumkin.


## Phase 4 — anti-cheat first implementation — 2026-11-26
- D-052: MAIN va REPLAY urinishlarida brauzer tab `hidden` holatga o'tishi serverga idempotent event sifatida yuboriladi; ikkinchi hodisadan keyin urinish yakunida jami raw ballning 40% i bir marta ayriladi. Jarima `score_ledger` ga manfiy `CHEAT_PENALTY` yozuvi sifatida qo'shiladi; `user_scores` shu tranzaksiyada kamaytiriladi. VERIFICATION urinishlari istisno.
- Client eventlari ishonchli anti-tamper dalili emas: JS o'chirilishi yoki so'rov yuborilmasligi mumkin. Shu sababli bu qatlam hozircha ogohlantiruvchi/deterrent nazorat, to'liq cheat-proof emas.


## Phase 5 — umumiy ball sertifikatlari — 2026-11-26
- D-053: 3000 va 7500 umumiy ball marralari uchun `user_certificates` reyestri qo'shildi. Sertifikatlar ball ledgeri va `user_scores` yangilanadigan tranzaksiyaning ichida, idempotent unique constraint bilan beriladi. Anti-cheat keyinroq umumiy ballni kamaytirsa ham avval berilgan sertifikat bekor qilinmaydi.
- D-054: Hozirgi bosqichda bu PDF fayl emas, serverdagi rasmiy sertifikat yozuvi va `publicCode`; PDF render va ommaviy tekshiruv URL keyingi bosqichga qoldirildi.


## Phase 6 — 10 kunlik davr (2026-11-26)
- D-052 [TEMP] Davr foydalanuvchi tanlagan 10 ta e'lon qilingan MAIN to'plamdan tuziladi; har biri 30 savolli va 10 xil `pack_date` bo'lishi shart. Tanlangan to'plamlar 10 kunlik faol davr davomida o'zgarmaydi.
- D-053 [TEMP] Davr yaratilgan paytdan 10×24 soat faol, undan keyin 2×24 soat tanaffus. Keyingi davr faqat tanaffus tugagach ochiladi.
- D-054 Davr natijasi 10 kun tugagach chiqariladi; maxraj 300, REPLAY urinishlari hisobga kirmaydi. 60% dan past bo'lsa sertifikat berilmaydi.


## Phase 7 — achievement first implementation — 2026-11-26
- D-055: `PERFECT_TEN` badge faqat MAIN urinishida, bir urinish ichida va Asia/Tashkentning bitta kalendar kunida ketma-ket 10 ta CORRECT javobdan keyin beriladi. Wrong/UNANSWERED ketma-ketlikni uzadi; REPLAY/VERIFICATION hisoblanmaydi. Har bir foydalanuvchiga bir marta.
- D-056 [HAL QILINDI, 2026-11-26]: faoliyat boshlangan vaqtdan 24 soat o'tgach vazifa oynasi tugaydi. 5 maxsus savol tugatilsa streak +1; foydalanuvchi shu oynada chiqib ketib keyin davom ettirishi mumkin. Keyingi vazifa avvalgi 24 soatlik oyna tugagandan keyin boshlanadi.
- D-057 [HAL QILINDI]: har 15 kunlik davrda 2 ta freeze; foydalanilmaganlari keyingi davrga o'tmaydi. Davr birinchi streak faoliyati boshlangan vaqtdan hisoblanadi va streak uzilishi davrni qayta boshlamaydi.
- D-058 [HAL QILINDI]: vazifa oynasi tugaganda 5 savol bajarilmagan bo'lsa, mavjud freeze avtomatik ishlatiladi; freeze kuni streak soniga qo'shilmaydi, faqat uzilishni oldini oladi. Freeze tugagan va vazifa bajarilmagan bo'lsa streak 0 ga tushadi. Manual freeze va avtomatik freeze bir xil 2 ta/15 kunlik limitdan foydalanadi.
- D-059 [HAL QILINDI]: freeze haqida keyingi saytga kirishda in-app notification ko'rsatiladi; freeze uchun email yuborilmaydi.
- D-060 [HAL QILINDI]: kunlik vazifa uchun 5 ta maxsus savol foydalanuvchi kesimida tasodifiy tanlanadi; avval berilmagan savollar ustuvor, bankda yetarli savol bo'lmasa takrorlash mumkin. 5 savolga javob yuborilishi vazifani tugatadi; javoblar to'g'riligi streak increment sharti emas (vazifa bajarish sharti).
- D-061 [HAL QILINDI]: email eslatmalar 5 soat oralig'ida, ko'pi bilan 4 ta; 5 savol tugashi yoki 24 soatlik oyna tugashi bilan qolgan eslatmalar bekor qilinadi.
