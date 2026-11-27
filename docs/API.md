# API (v1) — prefiks: /api/v1

Autentifikatsiya: httpOnly cookie (`sid` foydalanuvchi, `asid` admin). Barcha o'zgartiruvchi (POST/PUT/PATCH/DELETE)
so'rovlarda `X-CSRF-Token` sarlavhasi `csrf` cookie qiymatiga teng bo'lishi shart (avval `GET /csrf`).
Xato formati: `{ "error": { "code": "...", "details": {...}? } }`. 429 da `Retry-After` sarlavhasi.

| Metod | Yo'l | Kim | Izoh |
|---|---|---|---|
| GET | /health | hamma | holat va faol/read-only rejim |
| GET | /csrf | hamma | csrf cookie + token |
| POST | /auth/register | hamma | 10/soat/IP |
| POST | /auth/verify-email | hamma | {email, code} |
| POST | /auth/resend-code | hamma | har doim 202 |
| POST | /auth/login | hamma | `sid` cookie; 5 xato → 15 daqiqa blok |
| POST | /auth/logout | — | sessiyani bekor qiladi |
| GET | /auth/me | foydalanuvchi | |
| GET | /verification/status | foydalanuvchi | urinishlar, rad sababi, canSubmit |
| POST | /verification/documents | foydalanuvchi | xom fayl (image/jpeg, png, webp, application/pdf), ≤5 MB |
| POST | /admin/auth/login, /logout | admin | `asid` cookie |
| GET | /admin/auth/me | admin | |
| GET | /admin/verifications/pending | admin | eng eskisi birinchi + SLA |
| POST | /admin/verifications/:id/review | admin | {approve, reason?} |
| GET | /admin/documents/:id/url | admin | 60 soniyalik imzolangan havola (audit) |
| POST | /admin/users/:id/extra-attempt | admin | {reason}, faqat BLOKLANGANга |
| GET | /files/doc?k&e&s | imzoli havola | cookie shart emas |

| GET | /quiz/packs | ACTIVE foydalanuvchi | e'lon qilingan to'plamlar + o'z urinishi holati |
| POST | /quiz/packs/:id/start | ACTIVE | urinishni boshlaydi yoki davom ettiradi (yangi urinish yaratmaydi); 01:00–11:00 da 503 |
| GET | /quiz/attempts/:id | ACTIVE | holat: joriy savol (javobsiz), qolgan soniya, oxirgi natija |
| POST | /quiz/attempts/:id/answer | ACTIVE | {text}; birinchi javob rasmiy; natija + to'g'ri javob + izoh |
| POST | /quiz/attempts/:id/next | ACTIVE | "Keyingi savol" |
| GET/POST | /admin/questions | admin | ro'yxat / yaratish (ball qiyinlikdan: 10/20/30) |
| PATCH/DELETE | /admin/questions/:id | admin | tahrirlash / o'chirish (eski urinishlarga ta'sir qilmaydi) |
| GET/POST | /admin/packs, POST /admin/packs/:id/publish | admin | aynan 30 ta faol savol |

Streak/freeze va foydalanuvchi bildirishnomalari API qo'shildi. To'liq profil/admin interfeysi hali yakunlanmagan. Email yuborish SMTP outbox worker orqali bajariladi (SMTP productionda sozlangan bo'lishi shart).


## Replay

- `POST /api/v1/quiz/packs/:id/replay` — tugallangan MAIN urinishdan keyin bir marta replay boshlaydi yoki davom ettiradi. Replay'dagi to'g'ri javoblar original savol ballining 10 foizini (10/20/30 → 1/2/3) beradi. Replay natijalari `QUIZ_REPLAY` manbasi bilan score ledger'ga yoziladi.

- `GET /api/v1/quiz/leaderboard` — ACTIVE foydalanuvchilar reytingining TOP-20 qatori va joriy foydalanuvchining o'rni. Ochiq ko'rinishda familiyaning faqat bosh harfi qaytariladi.


### Anti-cheat
- `POST /quiz/attempts/:id/cheat-event` — body: `{ "eventKey": "<unique client event id>" }`; records a hidden-tab event for an in-progress MAIN/REPLAY attempt. Duplicate event keys are idempotent.
- The second event triggers one 40% deduction from the attempt's final raw score when the attempt finishes. The deduction is recorded as a negative `CHEAT_PENALTY` score-ledger entry in the same transaction as finalization. VERIFICATION attempts are excluded.
- The browser currently reports `document.visibilityState === "hidden"`; client-side detection is a deterrent, not a tamper-proof proof of cheating.


## Sertifikatlar (umumiy ball marralari)

- `GET /api/v1/quiz/certificates` — autentifikatsiyalangan ACTIVE foydalanuvchining 3000 va 7500 ball marralarida olingan sertifikatlari.
- Sertifikatlar ball qo'shiladigan tranzaksiyada yoziladi; `(user_id, milestone_points)` unique cheklovi takroriy chiqarishni to'sadi.
- Javob maydonlari: `publicCode`, `milestonePoints`, `pointsAtIssue`, `issuedAt`. Bu hozircha sertifikat reyestri/API; PDF dizayn va ommaviy tekshirish sahifasi alohida vazifa.


## 10 kunlik davr va sertifikat

- `POST /api/v1/quiz/cycles` — body: `{ "packIds": [10 ta integer ID] }`. Faqat e'lon qilingan, MAIN turidagi, har biri 30 savolli va 10 xil `pack_date` ga ega to'plamlar qabul qilinadi. Tanlangan to'plamlar davr davomida o'zgarmaydi.
- `GET /api/v1/quiz/cycles/current` — oxirgi davr holati; `GET /api/v1/quiz/cycles/:id` — muayyan davr.
- Davr yaratilgan paytdan 10×24 soat faol. So'ng 2×24 soat tanaffus; keyingi davr tanaffus tugagach ochiladi.
- Davrga faqat tanlangan to'plamning birinchi MAIN urinishlari qo'shiladi; REPLAY ballari davr aniqligiga kirmaydi.
- Natija 10 kun tugagach hisoblanadi. Maxraj doim 300: ≥95% GOLD, ≥80% SILVER, ≥60% BRONZE; 60% dan past bo'lsa sertifikat berilmaydi.
- Sertifikat `cycle_certificates` jadvalida bir marta va append-only saqlanadi. Hozircha PDF va public verification sahifasi yo'q.

### Public certificate verification
- `GET /api/v1/certificates/verify/:code` — public, no login required; returns minimal certificate details for both point milestones and 10-day cycle certificates. Invalid or unknown codes return 404.


### Achievements
- `GET /api/v1/quiz/achievements` — authenticated FULL user uchun olingan nishonlar ro'yxati.
- `POST /api/v1/quiz/attempts/:id/answer` javobida `achievementUnlocked: true` faqat yangi `PERFECT_TEN` nishoni shu tranzaksiyada yaratilganda qaytadi.


### E'tirozlar (complaints)

- `POST /api/v1/complaints/answers/:answerId` — FULL foydalanuvchi o'zining MAIN urinishidagi `WRONG` javobga bir marta e'tiroz yuboradi. Body: `{ "reasonCode": "ANSWER_VARIANT|QUESTION_AMBIGUOUS|ANSWER_KEY_ERROR|OTHER", "message": "..." }`; izoh 10–1500 belgi.
- `GET /api/v1/complaints` — foydalanuvchining o'z e'tirozlari va holatlari.
- `GET /api/v1/admin/complaints/pending` — `complaint.review` ruxsatli adminlar uchun navbat.
- `POST /api/v1/admin/complaints/:id/review` — `{ "approve": true|false, "reason": "..." }`. Rad etishda sabab majburiy. Tasdiqlangan noto'g'ri javob uchun savol snapshotidagi ball score ledger'ga bir marta qo'shiladi; umumiy ball marrasi sertifikati ham shu tranzaksiyada tekshiriladi. Agar urinishga anti-cheat jarimasi qo'llangan bo'lsa, jarima `CHEAT_PENALTY_REFUND` ledger yozuvi bilan urinish uchun faqat bir marta qaytariladi. Javob snapshoti va dastlabki javob yozuvi o'zgartirilmaydi.
- Har bir javob uchun bitta e'tiroz; faqat MAIN turidagi `WRONG` javoblar qabul qilinadi. REPLAY, VERIFICATION, to'g'ri va javobsiz javoblarga e'tiroz berilmaydi.


### 24 soatlik streak va freeze

- `GET /api/v1/streak/current` — joriy streak, eng yaxshi streak, 15 kunlik freeze limiti va oxirgi vazifa holati. O'tgan muddatli vazifalar shu so'rovda lazy tarzda yakunlanadi.
- `POST /api/v1/streak/start` — 5 ta maxsus savol bilan 24 soatlik vazifani boshlaydi yoki mavjud oynadagi vazifani qaytaradi. Keyingi vazifa oldingi oynadan 24 soat o'tgach boshlanadi.
- `POST /api/v1/streak/questions/:id/answer` — `{ "text": "..." }`; birinchi javob rasmiy, javob darhol tekshiriladi. 5 ta javob yuborilgach vazifa tugaydi va streak +1 bo'ladi.
- `POST /api/v1/streak/freeze` — faol vazifani qo'lda freeze qiladi; freeze kuni streakga qo'shilmaydi.
- Background worker har 30 soniyada muddati o'tgan vazifalarni tekshiradi. Manual va avtomatik freeze birgalikda 15 kunlik davrda 2 tadan oshmaydi. Avtomatik freeze vazifa muddati tugab, vazifa tugallanmaganida ishlaydi. Freeze qolmasa streak 0 bo'ladi.
- Eslatma email'lari 5, 10, 15 va 20-soatlarda outbox orqali rejalashtiriladi; vazifa tugasa yoki muddati o'tsa qolganlari bekor qilinadi.
- `GET /api/v1/notifications` — foydalanuvchining so'nggi 30 bildirishnomasi; `POST /api/v1/notifications/:id/read` — o'qilgan deb belgilash.
