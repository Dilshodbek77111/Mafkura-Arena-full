# DATABASE

Sxema: apps/api/prisma/schema.prisma (Prisma WASM validatori: VALID; migration hali yaratilmagan).

Migration (raw SQL) da qo'shiladiganlar:
- ScoreLedger va AdminAuditLog: UPDATE/DELETE taqiqlovchi trigger/REVOKE (append-only).
- CHECK: ball >= 0 (Question.points), QuizAttempt.penaltyPoints >= 0.
- Pack publish paytida aniq 30 savol (VERIFICATION: 20) tekshiruvi.
- CyclePackSelection: bir davrga maksimal 10 ta (servis + tranzaksiya + CHECK slot 1..10).
- StreakFreeze: bir 15 kunlik siklga maksimal 2 ta (tranzaksiya + advisory lock).
- Parallel ball operatsiyalari: UserScore qatorini SELECT ... FOR UPDATE.
