# ARCHITECTURE (dastlabki)

- Modular monolith: apps/api (NestJS, REST /api/v1), apps/web (Next.js — hali yo'q), PostgreSQL.
- Domen qoidalari sof funksiyalar (src/domain) — DB dan mustaqil, to'liq unit-testlangan.
- Ball: ScoreLedger (append-only) + UserScore keshi, ikkalasi bir tranzaksiyada; idempotencyKey unique.
- Quiz: urinish boshlanganda savollar snapshot (QuizAnswer.snapshot); taymer serverda (deadlineAt).
- Scheduler/email: Postgres outbox (NotificationOutbox, dedupKey unique, expiresAt) + worker; Redis yo'q.
- Maintenance: backend ishlayveradi; faqat yozuvchi endpointlar guard bilan 01:00–11:00 da rad etiladi.
- Hujjatlar: private S3-mos storage, imzolangan qisqa muddatli URL, har ko'rish AdminAuditLog ga.
- Auth: foydalanuvchi va admin alohida jadval/oqim; RBAC (Role/Permission).
