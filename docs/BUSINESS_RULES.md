# BUSINESS RULES (kodda: apps/api/src/domain/)

| Qoida | Qiymat | Joyi |
|---|---|---|
| To'plam | 30 savol | PACK_SIZE |
| Savol vaqti | 60 soniya, server hisobida | QuizAnswer.deadlineAt |
| Ball | EASY 10 / MEDIUM 20 / HARD 30 | DIFFICULTY_POINTS |
| Replay | asl ballning 10% (1/2/3), faqat reytingga | replayPoints |
| Anti-cheat jarima | 2-hodisada 40%, to'plam oxiridagi jamiga, eng yaqin butun, 1 marta | cheatPenalty |
| 10 kunlik davr | 10 to'plam × 30 = 300; maxraj doim 300 | CYCLE_TOTAL_QUESTIONS |
| Daraja | ≥95% Oltin, ≥80% Kumush, ≥60% Bronza, qolgani yo'q (butun sonlarda taqqoslanadi) | cycleTier |
| Umumiy ball sertifikati | 3000 va 7500 (urinish yakunida, idempotent, bir marta) | user_certificates |
| Reyting | competition ranking 1,2,2,4 | competitionRanks |
| Faol vaqt | 11:00–01:00 Asia/Tashkent; 01:00–11:00 read-only | isActiveWindow |
| Hujjat tekshiruvi | 4 soat FAOL vaqt | activeSecondsBetween |

Barcha hisob-kitob butun sonlarda. Ball faqat backend + ScoreLedger orqali.
Streak/freeze va e'tirozlar modullari alohida migratsiya va API bilan amalga oshiriladi. 10 kunlik davr `POST /quiz/cycles` orqali foydalanuvchi tanlagan 10 xil sanali MAIN to'plamdan tuziladi; 10 kun faol + 2 kun tanaffus. Yakuniy foiz 300 savol maxrajida hisoblanadi.


Umumiy ball sertifikatlari quiz urinishining yakuniy tranzaksiyasida (anti-cheat jarimasi hisoblangandan keyin) rasmiy reyestrga yoziladi. `GET /api/v1/quiz/certificates` foydalanuvchining sertifikat yozuvlarini qaytaradi. PDF ko'rinish va ommaviy tekshiruv sahifasi hali keyingi ish.


## Yutuq nishonlari

- `PERFECT_TEN`: MAIN urinishida bitta Asia/Tashkent kalendar kuni ichida ketma-ket 10 ta CORRECT javob.
- Noto'g'ri yoki javobsiz javob ketma-ketlikni uzadi; REPLAY va VERIFICATION hisobga olinmaydi.
- Nishon foydalanuvchiga bir marta beriladi va append-only `user_achievements` jadvalida saqlanadi.
- 24 soatlik kundalik streak va freeze mexanikasi alohida qaror talab qiladi; ushbu bosqichda ataylab ulanmagan.


## 24 soatlik streak va freeze

- Kunlik vazifa boshlanganda 24 soatlik oyna ochiladi; foydalanuvchi shu muddat ichida tanaffus qilib qaytishi mumkin.
- Har vazifada foydalanuvchiga avval berilmagan savollardan 5 ta maxsus savol tanlanadi (bank yetarli bo'lmasa takroriy savol mumkin).
- 5 savolning barchasiga javob yuborilganda streak +1 bo'ladi; javoblarning to'g'riligi vazifani yakunlash sharti emas.
- Keyingi vazifa oldingi 24 soatlik oyna tugagandan keyin boshlanadi.
- Har 15 kunlik davrda jami 2 ta freeze; manual va automatic freeze bir limitni ishlatadi. Ishlatilmagan freeze keyingi davrga o'tmaydi. Davr birinchi streak vazifasi boshlangan paytdan hisoblanadi va streak uzilishi davrni reset qilmaydi.
- Vazifa muddati o'tib, 5 savol tugallanmagan bo'lsa, freeze avtomatik ishlatiladi. Freeze kuni streak soniga qo'shilmaydi, faqat uzilishni oldini oladi. Freeze qolmagan bo'lsa streak 0 ga tushadi.
- Freeze haqida keyingi kirishda in-app notification; freeze hodisasi uchun email yo'q. Eslatma email'lari 5, 10, 15 va 20-soatlarda (ko'pi bilan 4 ta) yuboriladi va vazifa tugashi/muddati o'tishi bilan bekor qilinadi.
