# Phase 9 — Admin e'tirozlarni ko'rib chiqish interfeysi

## Route

- `/admin` — administrator login va e'tirozlar navbati.

## Kirish

1. Sahifa avval `GET /admin/auth/me` orqali mavjud admin sessiyasini tekshiradi.
2. Sessiya bo'lmasa, `POST /admin/auth/login` orqali alohida admin login ishlatiladi.
3. Sessiya server tomonidan `asid` HttpOnly cookie bilan boshqariladi.
4. Mutatsion so'rovlar umumiy CSRF token mexanizmidan foydalanadi.

## E'tirozlar navbati

- `GET /admin/complaints/pending` orqali kutilayotgan e'tirozlar olinadi.
- Savol matni, foydalanuvchi javobi, saqlangan to'g'ri javob, qabul qilingan variantlar, sabab va izoh ko'rsatiladi.
- Tasdiqlash `POST /admin/complaints/:id/review` ga `approve: true` bilan yuboriladi.
- Rad etishda admin kamida 3 belgili sabab kiritishi kerak.
- Muvaffaqiyatli qarordan keyin element navbatdan olib tashlanadi; server ball, refund, audit va notification ishlarini tranzaksiyada bajaradi.
- Ruxsat yo'q bo'lsa UI 403 holatini ko'rsatadi; ruxsatning haqiqiy nazorati backend `AdminGuard` va `complaint.review` permission orqali amalga oshiriladi.

## Chegaralar

- UI admin API ruxsatlarini chetlab o'tmaydi.
- Browser sahifasini ochish admin huquqini bermaydi.
- Bu bosqich faqat e'tiroz moderatsiyasi UI; savol/pack CRUD va umumiy admin dashboard keyingi ishlar.

## Tekshiruv

- TypeScript transpile sintaksis tekshiruvi bajarildi.
- To'liq `tsc`, ESLint va Next.js production build bajarilmadi: `node_modules` mavjud emas, `npm ci --offline` kerakli npm cache paketini topa olmadi.
- API va PostgreSQL integratsiya sinovi ushbu bosqichda qayta bajarilmadi.
