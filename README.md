# Mafkura's Arena

## Hozirgi holat

Mafkura Arena — Uzbek tilidagi single-user Zakovat quiz platformasi.

Backendda quyidagilar mavjud:
- auth va opaque httpOnly session;
- CSRF double-submit + Origin tekshiruvi;
- DB rate limit va login throttle;
- email verification + persistent SMTP outbox worker;
- hujjat verification va admin review;
- 30 savollik MAIN/VERIFICATION packlar;
- 60 soniyalik server-side question timer;
- EASY 10 / MEDIUM 20 / HARD 30 ball;
- MAIN replay: asl ballning 10%;
- anti-cheat: 2-hodisada 40% penalty;
- TOP-20 competition ranking;
- 3000/7500 umumiy ball sertifikatlari;
- 10 kunlik cycle: 10 × 30 savol, maxraj 300;
- PERFECT_TEN achievement;
- 24 soatlik streak, 2 freeze / 15 kun;
- e'tiroz va admin review;
- public certificate verification;
- admin savol/pack/verification/complaint boshqaruvi.

Frontendda home, login, register, email verification, document verification, dashboard, quiz, profile, streak, admin va public certificate sahifalari mavjud.

## Muhim release holati

Source audit o'tkazilgan. Relative source importlar bo'yicha missing source import aniqlanmadi; 001–011 migratsiyalar mavjud.

Lekin production release hali tasdiqlanmagan. Sandboxda npm registry DNS/network timeout bo'lgani uchun dependency install, Jest, PostgreSQL E2E va Next.js production build to'liq bajarilmadi. Docker smoke test ham bajarilmadi.

Batafsil: `docs/PHASE15_RELEASE_AUDIT.md`.

## Ishga tushirish

```bash
cd apps/api
npm ci
npm run build
npm run migrate
npm start
```

Frontend:

```bash
cd apps/web
npm ci
npm run build
npm start
```

Development uchun API `.env`, frontend `.env.local` kerak. Maxfiy `.env` fayllarni repository yoki ZIPga qo'shmang.

## Test

```bash
cd apps/api
npm test
TEST_DATABASE_URL=postgresql://user:pass@localhost:5432/mafkura_arena_test npm test
```

E2E test bazasi faqat test uchun bo'lishi kerak: suite public schema'ni tozalaydi.
# MAFKURA-ARENA-HALFFULL
