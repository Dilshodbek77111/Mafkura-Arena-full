import { PoolClient } from 'pg';
import { Db } from '../db/db';
import { assertWriteAllowed } from '../domain/maintenance';
import { activeSecondsBetween, isActiveWindow } from '../domain/time';
import { answersMatch } from './normalize';
import { cheatPenalty, replayPoints, cycleAccuracyPercent, cycleTier, CYCLE_TOTAL_QUESTIONS } from '../domain/scoring';
import { qualifiesForPerfectTen } from '../domain/achievements';

export type QuizErrorCode =
  | 'PACK_NOT_FOUND' | 'ATTEMPT_NOT_FOUND' | 'NO_OPEN_QUESTION' | 'QUESTION_OPEN' | 'QUESTION_NOT_FOUND'
  | 'PACK_INVALID' | 'PACK_PUBLISHED' | 'VALIDATION' | 'REPLAY_NOT_AVAILABLE' | 'CHEAT_EVENT_NOT_ALLOWED'
  | 'CYCLE_INVALID' | 'CYCLE_ACTIVE' | 'CYCLE_NOT_FOUND' | 'CYCLE_PACK_LOCKED' | 'CYCLE_ENDED';
export class QuizError extends Error {
  constructor(public readonly code: QuizErrorCode, public readonly details?: Record<string, unknown>) { super(code); }
}

export const QUESTION_SECONDS = 60;
export const PACK_SIZE = 30;
const FINAL = ['CORRECT', 'WRONG', 'UNANSWERED'];

interface Snapshot { text: string; correctAnswer: string; variants: string[]; explanation: string; category: string; difficulty: string; points: number }
interface AnswerRow {
  id: number; position: number; status: string; snapshot: Snapshot; opened_at: Date | null; deadline_at: Date | null;
  submitted_text: string | null; awarded_points: number;
}

/** [opened, deadline] oralig'ining bir qismi read-only (01:00–06:00) vaqtga tushganmi. */
function crossesMaintenance(opened: Date, deadline: Date): boolean {
  return activeSecondsBetween(opened, deadline) < Math.round((deadline.getTime() - opened.getTime()) / 1000);
}

export class QuizService {
  constructor(private readonly db: Db, private readonly now: () => Date) {}

  async leaderboard(userId: number) {
    const result = await this.db.query(
      `WITH ranked AS (
         SELECT u.id, u.public_id, u.first_name, left(u.last_name, 1) AS last_initial,
                COALESCE(s.total, 0)::int AS points,
                RANK() OVER (ORDER BY COALESCE(s.total, 0) DESC)::int AS place
         FROM users u LEFT JOIN user_scores s ON s.user_id=u.id
         WHERE u.status='ACTIVE'
       )
       SELECT id, public_id AS "publicId", first_name AS "firstName", last_initial AS "lastInitial", points, place,
              (id=$1) AS "isMe"
       FROM ranked WHERE place <= 20 OR id=$1 ORDER BY place, id`, [userId],
    );
    const rows = result.rows.map((r) => ({
      publicId: r.publicId as string,
      displayName: `${r.firstName as string} ${r.lastInitial as string}.`,
      points: r.points as number,
      place: r.place as number,
      isMe: r.isMe as boolean,
    }));
    return { entries: rows.filter((r) => r.place <= 20), me: rows.find((r) => r.isMe) ?? null };
  }

  /** Foydalanuvchining doimiy achievement nishonlari. */
  async achievements(userId: number) {
    const result = await this.db.query(
      `SELECT achievement_code AS code, earned_at AS \"earnedAt\", details
       FROM user_achievements WHERE user_id=$1 ORDER BY earned_at DESC`, [userId],
    );
    return { achievements: result.rows };
  }

  /** Umumiy ball marralari bo'yicha berilgan sertifikatlar. Sertifikatlar o'zgarmas va bir martalik. */
  async certificates(userId: number) {
    const result = await this.db.query(
      `SELECT public_code AS "publicCode", milestone_points AS "milestonePoints",
              points_at_issue AS "pointsAtIssue", issued_at AS "issuedAt"
       FROM user_certificates WHERE user_id=$1 ORDER BY milestone_points`, [userId],
    );
    return { certificates: result.rows };
  }

  async history(userId: number) {
    const r = await this.db.query(
      `SELECT a.id, a.pack_id AS "packId", p.title, p.pack_date AS "packDate",
              a.kind, a.status, a.raw_points AS "rawPoints", a.penalty_points AS "penaltyPoints",
              a.started_at AS "startedAt", a.finished_at AS "finishedAt",
              (SELECT count(*)::int FROM quiz_answers qa WHERE qa.attempt_id=a.id AND qa.status='CORRECT') AS correct,
              (SELECT count(*)::int FROM quiz_answers qa WHERE qa.attempt_id=a.id AND qa.status IN ('CORRECT','WRONG','UNANSWERED')) AS answered
       FROM quiz_attempts a JOIN question_packs p ON p.id=a.pack_id
       WHERE a.user_id=$1 ORDER BY a.started_at DESC, a.id DESC LIMIT 100`, [userId],
    );
    return { history: r.rows };
  }

  async listPacks(userId: number) {
    const r = await this.db.query(
      `SELECT p.id, p.title, p.pack_date, a.id AS attempt_id, a.status AS attempt_status, a.raw_points,
              (SELECT count(*)::int FROM quiz_answers qa WHERE qa.attempt_id = a.id AND qa.status IN ('CORRECT','WRONG','UNANSWERED')) AS answered
       FROM question_packs p LEFT JOIN quiz_attempts a ON a.pack_id = p.id AND a.user_id = $1 AND a.kind = 'MAIN'
       WHERE p.published AND p.type = 'MAIN' ORDER BY p.pack_date DESC NULLS LAST, p.id DESC LIMIT 200`, [userId]);
    return r.rows.map((x) => ({
      id: x.id, title: x.title, packDate: x.pack_date ? new Date(x.pack_date).toISOString().slice(0, 10) : null, questionCount: PACK_SIZE,
      attempt: x.attempt_id ? { id: x.attempt_id, status: x.attempt_status, answered: x.answered } : null,
    }));
  }

  /** Foydalanuvchi aynan 10 ta e'lon qilingan MAIN to'plamni tanlab 10 kunlik davr ochadi. */
  async createCycle(userId: number, packIds: number[]) {
    if (!Array.isArray(packIds) || packIds.length !== 10 || packIds.some((x) => !Number.isSafeInteger(x) || x <= 0) || new Set(packIds).size !== 10) {
      throw new QuizError('CYCLE_INVALID', { expectedPackCount: 10 });
    }
    const now = this.now();
    assertWriteAllowed(now);
    return this.db.tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(912001, $1)', [userId]);
      const active = await c.query(
        `SELECT id FROM ten_day_cycles WHERE user_id=$1 AND status IN ('ACTIVE','REST') AND rest_ends_at > $2 FOR UPDATE`,
        [userId, now],
      );
      if (active.rowCount) throw new QuizError('CYCLE_ACTIVE');
      const packs = await c.query(
        `SELECT count(*)::int AS count, count(DISTINCT p.pack_date)::int AS distinct_dates,
                COALESCE(bool_and(p.pack_date IS NOT NULL),false) AS all_dated
         FROM question_packs p WHERE p.id = ANY($1::int[]) AND p.published=true AND p.type='MAIN'
           AND (SELECT count(*) FROM pack_questions pq WHERE pq.pack_id=p.id)=30`, [packIds],
      );
      const packStats = packs.rows[0];
      if (packStats.count !== 10 || packStats.distinct_dates !== 10 || !packStats.all_dated)
        throw new QuizError('CYCLE_INVALID', { reason: 'TEN_UNIQUE_DATED_PUBLISHED_30_QUESTION_MAIN_PACKS_REQUIRED' });
      const alreadyUsed = await c.query(
        `SELECT pack_id FROM quiz_attempts WHERE user_id=$1 AND kind='MAIN' AND pack_id=ANY($2::int[])`, [userId, packIds],
      );
      if (alreadyUsed.rowCount) throw new QuizError('CYCLE_PACK_LOCKED', { packIds: alreadyUsed.rows.map((r) => r.pack_id) });
      const seq = Number((await c.query('SELECT COALESCE(max(seq),0)+1 AS seq FROM ten_day_cycles WHERE user_id=$1', [userId])).rows[0].seq);
      const startsAt = now;
      const activeEndsAt = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
      const restEndsAt = new Date(activeEndsAt.getTime() + 2 * 24 * 60 * 60 * 1000);
      const cycle = (await c.query(
        `INSERT INTO ten_day_cycles(user_id,seq,starts_at,active_ends_at,rest_ends_at)
         VALUES($1,$2,$3,$4,$5) RETURNING id,seq,starts_at,active_ends_at,rest_ends_at`,
        [userId, seq, startsAt, activeEndsAt, restEndsAt],
      )).rows[0];
      for (let i=0;i<packIds.length;i++) await c.query(
        'INSERT INTO cycle_pack_selections(cycle_id,pack_id,slot) VALUES($1,$2,$3)', [cycle.id, packIds[i], i+1],
      );
      return { ...cycle, selectedPacks: packIds.length, totalQuestions: CYCLE_TOTAL_QUESTIONS };
    });
  }

  /** Davr holati; 10 kun tugagach natija maxraj 300 bilan bir marta sertifikatlanadi. */
  async cycleState(userId: number, cycleId?: number) {
    return this.db.tx(async (c) => {
      const cycle = (await c.query(
        `SELECT * FROM ten_day_cycles WHERE user_id=$1 ${cycleId ? 'AND id=$2' : ''} ORDER BY seq DESC LIMIT 1 FOR UPDATE`,
        cycleId ? [userId, cycleId] : [userId],
      )).rows[0];
      if (!cycle) throw new QuizError('CYCLE_NOT_FOUND');
      const now = this.now();
      const selections = await c.query(
        `SELECT s.slot,p.id AS pack_id,p.title,p.pack_date,a.id AS attempt_id,a.status,
          (SELECT count(*)::int FROM quiz_answers qa WHERE qa.attempt_id=a.id AND qa.status='CORRECT') AS correct,
          (SELECT count(*)::int FROM quiz_answers qa WHERE qa.attempt_id=a.id AND qa.status IN ('CORRECT','WRONG','UNANSWERED')) AS answered
         FROM cycle_pack_selections s JOIN question_packs p ON p.id=s.pack_id
         LEFT JOIN quiz_attempts a ON a.user_id=$1 AND a.pack_id=p.id AND a.kind='MAIN' AND a.cycle_id=s.cycle_id
         WHERE s.cycle_id=$2 ORDER BY s.slot`, [userId, cycle.id],
      );
      const correct = selections.rows.reduce((n,r) => n + Number(r.correct || 0), 0);
      const answered = selections.rows.reduce((n,r) => n + Number(r.answered || 0), 0);
      const ended = now >= new Date(cycle.active_ends_at);
      let certificate = (await c.query('SELECT public_code AS "publicCode",tier,correct_count AS "correctCount",accuracy_basis_points AS "accuracyBasisPoints",issued_at AS "issuedAt" FROM cycle_certificates WHERE cycle_id=$1', [cycle.id])).rows[0] ?? null;
      if (ended && !certificate) {
        const tier = cycleTier(correct, CYCLE_TOTAL_QUESTIONS);
        if (tier) {
          const basisPoints = Math.round(correct * 10000 / CYCLE_TOTAL_QUESTIONS);
          certificate = (await c.query(
            `INSERT INTO cycle_certificates(cycle_id,user_id,correct_count,accuracy_basis_points,tier)
             VALUES($1,$2,$3,$4,$5) ON CONFLICT(cycle_id) DO NOTHING
             RETURNING public_code AS "publicCode",tier,correct_count AS "correctCount",accuracy_basis_points AS "accuracyBasisPoints",issued_at AS "issuedAt"`,
            [cycle.id,userId,correct,basisPoints,tier],
          )).rows[0] ?? (await c.query('SELECT public_code AS "publicCode",tier,correct_count AS "correctCount",accuracy_basis_points AS "accuracyBasisPoints",issued_at AS "issuedAt" FROM cycle_certificates WHERE cycle_id=$1', [cycle.id])).rows[0];
        }
        await c.query(`UPDATE ten_day_cycles SET status=CASE WHEN $2 >= rest_ends_at THEN 'COMPLETED' ELSE 'REST' END, closed_at=COALESCE(closed_at,$3) WHERE id=$1`, [cycle.id, now, now]);
      } else if (now >= new Date(cycle.rest_ends_at) && cycle.status !== 'COMPLETED') {
        await c.query("UPDATE ten_day_cycles SET status='COMPLETED' WHERE id=$1", [cycle.id]);
      }
      return {
        id: Number(cycle.id), seq: Number(cycle.seq), status: ended ? (now >= new Date(cycle.rest_ends_at) ? 'COMPLETED' : 'REST') : 'ACTIVE',
        startsAt: cycle.starts_at, activeEndsAt: cycle.active_ends_at, restEndsAt: cycle.rest_ends_at,
        correct, answered, totalQuestions: CYCLE_TOTAL_QUESTIONS,
        accuracyPercent: cycleAccuracyPercent(correct, CYCLE_TOTAL_QUESTIONS),
        completedPacks: selections.rows.filter(r => r.status === 'FINISHED').length,
        selectedPacks: selections.rows.map(r => ({ slot: r.slot, packId: r.pack_id, title: r.title, packDate: r.pack_date, attemptId: r.attempt_id, status: r.status, correct: Number(r.correct || 0), answered: Number(r.answered || 0) })),
        certificate,
      };
    });
  }

  /** Brauzer tab yashirilganini qayd etadi. Faqat MAIN/REPLAY va faol urinishlar uchun. */
  async recordCheatEvent(userId: number, attemptId: number, eventKey: string) {
    if (!/^[a-zA-Z0-9-]{16,64}$/.test(eventKey)) throw new QuizError('VALIDATION', { fields: { eventKey: 'INVALID' } });
    return this.db.tx(async (c) => {
      await this.lock(c, userId, attemptId);
      const a = (await c.query(
        `SELECT kind, status, cheat_event_count FROM quiz_attempts WHERE id=$1 AND user_id=$2 FOR UPDATE`,
        [attemptId, userId],
      )).rows[0];
      if (!a || a.status !== 'IN_PROGRESS' || !['MAIN', 'REPLAY'].includes(a.kind)) {
        throw new QuizError('CHEAT_EVENT_NOT_ALLOWED');
      }
      const inserted = await c.query(
        `INSERT INTO quiz_cheat_events (attempt_id, user_id, event_key, event_type)
         VALUES ($1,$2,$3,'TAB_HIDDEN') ON CONFLICT (event_key) DO NOTHING RETURNING id`,
        [attemptId, userId, eventKey],
      );
      if (inserted.rowCount === 1) {
        await c.query(
          `UPDATE quiz_attempts SET cheat_event_count=LEAST(2, cheat_event_count+1) WHERE id=$1`, [attemptId],
        );
      }
      const fresh = (await c.query(
        `SELECT cheat_event_count, penalty_points FROM quiz_attempts WHERE id=$1`, [attemptId],
      )).rows[0];
      return { eventCount: fresh.cheat_event_count as number, warning: (fresh.cheat_event_count as number) < 2,
        penaltyPending: (fresh.cheat_event_count as number) >= 2, penaltyPoints: fresh.penalty_points as number };
    });
  }

  /** Tugallangan asosiy to'plamning bitta replay urinishini boshlaydi yoki davom ettiradi. */
  async startReplay(userId: number, packId: number) {
    const now = this.now();
    assertWriteAllowed(now);
    const attemptId = await this.db.tx(async (c) => {
      const main = (await c.query(
        `SELECT id, status FROM quiz_attempts WHERE user_id=$1 AND pack_id=$2 AND kind='MAIN' FOR UPDATE`,
        [userId, packId],
      )).rows[0];
      if (!main || main.status !== 'FINISHED') throw new QuizError('REPLAY_NOT_AVAILABLE');
      const existing = (await c.query(
        `SELECT id FROM quiz_attempts WHERE user_id=$1 AND pack_id=$2 AND kind='REPLAY'`, [userId, packId],
      )).rows[0];
      if (existing) return existing.id as number;
      const ins = await c.query(
        `INSERT INTO quiz_attempts (user_id, pack_id, kind) VALUES ($1,$2,'REPLAY') RETURNING id`, [userId, packId],
      );
      const id = ins.rows[0].id as number;
      const source = await c.query(
        `SELECT question_id, position, snapshot FROM quiz_answers WHERE attempt_id=$1 ORDER BY position`, [main.id],
      );
      if (source.rowCount !== PACK_SIZE) throw new QuizError('PACK_INVALID', { count: source.rowCount });
      for (const q of source.rows) {
        await c.query(
          `INSERT INTO quiz_answers (attempt_id, position, question_id, snapshot, status, opened_at, deadline_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [id, q.position, q.question_id, q.snapshot, q.position === 1 ? 'OPEN' : 'PENDING',
            q.position === 1 ? now : null, q.position === 1 ? new Date(now.getTime() + QUESTION_SECONDS * 1000) : null],
        );
      }
      return id;
    });
    return this.state(userId, attemptId);
  }

  /** Asosiy urinishni boshlaydi yoki mavjudini davom ettiradi (qayta kirish yangi urinish yaratmaydi). */
  async start(userId: number, packId: number) {
    const now = this.now();
    assertWriteAllowed(now);
    const attemptId = await this.db.tx(async (c) => {
      const pack = (await c.query("SELECT id FROM question_packs WHERE id=$1 AND published AND type='MAIN'", [packId])).rows[0];
      if (!pack) throw new QuizError('PACK_NOT_FOUND');
      const selection = (await c.query(
        `SELECT s.cycle_id FROM cycle_pack_selections s JOIN ten_day_cycles cy ON cy.id=s.cycle_id
         WHERE cy.user_id=$1 AND s.pack_id=$2 AND cy.status='ACTIVE' AND $3 < cy.active_ends_at`, [userId, packId, now],
      )).rows[0];
      const cycleId = selection?.cycle_id ?? null;
      const ins = await c.query(
        `INSERT INTO quiz_attempts (user_id, pack_id, kind, main_lock_pack_id, cycle_id) VALUES ($1,$2,'MAIN',$2,$3)
         ON CONFLICT ON CONSTRAINT quiz_attempts_main_once DO NOTHING RETURNING id`, [userId, packId, cycleId]);
      if (ins.rowCount === 0) {
        return (await c.query("SELECT id FROM quiz_attempts WHERE user_id=$1 AND main_lock_pack_id=$2", [userId, packId])).rows[0].id as number;
      }
      const id = ins.rows[0].id as number;
      const qs = await c.query(
        `SELECT q.id, q.text, q.correct_answer, q.explanation, q.category, q.difficulty, q.points, pq.position,
                COALESCE(array_agg(v.text) FILTER (WHERE v.id IS NOT NULL), '{}') AS variants
         FROM pack_questions pq JOIN questions q ON q.id = pq.question_id LEFT JOIN question_variants v ON v.question_id = q.id
         WHERE pq.pack_id = $1 GROUP BY q.id, pq.position ORDER BY pq.position`, [packId]);
      if (qs.rowCount !== PACK_SIZE) throw new QuizError('PACK_INVALID', { count: qs.rowCount });
      for (const q of qs.rows) {
        const snap: Snapshot = { text: q.text, correctAnswer: q.correct_answer, variants: q.variants, explanation: q.explanation, category: q.category, difficulty: q.difficulty, points: q.points };
        const first = q.position === 1;
        await c.query(
          'INSERT INTO quiz_answers (attempt_id, position, question_id, snapshot, status, opened_at, deadline_at) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [id, q.position, q.id, JSON.stringify(snap), first ? 'OPEN' : 'PENDING', first ? now : null, first ? new Date(now.getTime() + QUESTION_SECONDS * 1000) : null]);
      }
      return id;
    });
    return this.state(userId, attemptId);
  }

  async state(userId: number, attemptId: number) {
    return this.db.tx(async (c) => {
      await this.lock(c, userId, attemptId);
      await this.expireCycleAttempt(c, attemptId, this.now());
      await this.settle(c, attemptId);
      return this.build(c, attemptId);
    });
  }

  async answer(userId: number, attemptId: number, text: string) {
    const given = text.trim();
    if (!given || given.length > 500) throw new QuizError('VALIDATION', { fields: { text: 'INVALID' } });
    const outcome = await this.db.tx(async (c) => {
      await this.lock(c, userId, attemptId);
      const now = this.now();
      assertWriteAllowed(now);
      await this.expireCycleAttempt(c, attemptId, now);
      await this.settle(c, attemptId);
      const open = (await c.query<AnswerRow>("SELECT * FROM quiz_answers WHERE attempt_id=$1 AND status='OPEN'", [attemptId])).rows[0];
      // Muddati o'tgan savolni settle() yakunlagan bo'lsa, tranzaksiyani commit qilamiz.
      // Aks holda throw tranzaksiyani rollback qilib, savolni OPEN holatida qoldirardi.
      if (!open) return { expiredOrAlreadyAnswered: true as const };
      const s = open.snapshot;
      const correct = answersMatch(given, s.correctAnswer, s.variants);
      const attemptKind = (await c.query('SELECT kind FROM quiz_attempts WHERE id=$1', [attemptId])).rows[0].kind as string;
      let achievementUnlocked = false;
      const points = correct ? (attemptKind === 'REPLAY' ? replayPoints(s.points) : s.points) : 0;
      await c.query('UPDATE quiz_answers SET status=$2, submitted_text=$3, answered_at=$4, awarded_points=$5 WHERE id=$1',
        [open.id, correct ? 'CORRECT' : 'WRONG', given, now, points]);
      if (correct && attemptKind === 'MAIN') {
        const latest = await c.query(
          `SELECT status, to_char(answered_at AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') AS local_day
           FROM quiz_answers WHERE attempt_id=$1 AND status IN ('CORRECT','WRONG','UNANSWERED')
           ORDER BY position DESC LIMIT 10`, [attemptId],
        );
        if (qualifiesForPerfectTen(latest.rows.map((row) => ({ status: String(row.status), localDay: row.local_day as string | null })))) {
          const earned = await c.query(
           `INSERT INTO user_achievements (user_id, achievement_code, details)
            VALUES ($1, 'PERFECT_TEN', jsonb_build_object('attemptId', $2::integer, 'packId', $3::integer))
            ON CONFLICT (user_id, achievement_code) DO NOTHING RETURNING id`,
            [userId, attemptId, (await c.query('SELECT pack_id FROM quiz_attempts WHERE id=$1', [attemptId])).rows[0].pack_id],
          );
          achievementUnlocked = earned.rowCount === 1;
        }
      }
      if (points > 0) {
        const led = await c.query(
          `INSERT INTO score_ledger (user_id, amount, source, reason, ref_type, ref_id, idempotency_key)
           VALUES ($1,$2,$3,$4,'quiz_answer',$5,$6) ON CONFLICT (idempotency_key) DO NOTHING`,
          [userId, points, attemptKind === 'REPLAY' ? 'QUIZ_REPLAY' : 'QUIZ_MAIN',
            attemptKind === 'REPLAY' ? 'Replay: toʻgʻri javob' : 'Asosiy viktorina: toʻgʻri javob',
            String(open.id), `quiz:${attemptKind.toLowerCase()}:${attemptId}:${open.position}`]);
        if (led.rowCount === 1) {
          await c.query(
            `INSERT INTO user_scores (user_id, total) VALUES ($1,$2)
             ON CONFLICT (user_id) DO UPDATE SET total = user_scores.total + $2, updated_at = now()`, [userId, points]);
        }
      }
      await this.finishIfDone(c, attemptId, now);
      return {
        expiredOrAlreadyAnswered: false as const,
        value: {
          achievementUnlocked,
          result: { position: open.position, status: correct ? 'CORRECT' : 'WRONG', correctAnswer: s.correctAnswer, explanation: s.explanation, awardedPoints: points, submittedText: given },
          state: await this.build(c, attemptId),
        },
      };
    });
    if (outcome.expiredOrAlreadyAnswered) throw new QuizError('NO_OPEN_QUESTION');
    return outcome.value;
  }

  /** "Keyingi savol" tugmasi: faqat oldingi savol yakunlangandan keyin. */
  async next(userId: number, attemptId: number) {
    return this.db.tx(async (c) => {
      await this.lock(c, userId, attemptId);
      const now = this.now();
      assertWriteAllowed(now);
      await this.expireCycleAttempt(c, attemptId, now);
      await this.settle(c, attemptId);
      const open = (await c.query("SELECT 1 FROM quiz_answers WHERE attempt_id=$1 AND status='OPEN'", [attemptId])).rowCount;
      if (open) throw new QuizError('QUESTION_OPEN');
      const nx = (await c.query("SELECT id FROM quiz_answers WHERE attempt_id=$1 AND status='PENDING' ORDER BY position LIMIT 1", [attemptId])).rows[0];
      if (nx) {
        await c.query("UPDATE quiz_answers SET status='OPEN', opened_at=$2, deadline_at=$3 WHERE id=$1",
          [nx.id, now, new Date(now.getTime() + QUESTION_SECONDS * 1000)]);
      } else {
        await this.finishIfDone(c, attemptId, now);
      }
      return this.build(c, attemptId);
    });
  }

  // ───────── ichki ─────────
  /** Ball qo'shilgan tranzaksiyaning ichida sertifikatlarni idempotent chiqaradi. */
  private async issueMilestoneCertificates(c: PoolClient, userId: number, total: number): Promise<void> {
    await c.query(
      `INSERT INTO user_certificates (user_id, milestone_points, points_at_issue)
       SELECT $1, m.milestone, $2
       FROM unnest(ARRAY[3000, 7500]::int[]) AS m(milestone)
       WHERE m.milestone <= $2
       ON CONFLICT (user_id, milestone_points) DO NOTHING`, [userId, total],
    );
  }

  private async lock(c: PoolClient, userId: number, attemptId: number): Promise<void> {
    const r = await c.query('SELECT id FROM quiz_attempts WHERE id=$1 AND user_id=$2 FOR UPDATE', [attemptId, userId]);
    if (r.rowCount === 0) throw new QuizError('ATTEMPT_NOT_FOUND');
  }

  /** Muddati o'tgan ochiq savolni hal qiladi: javobsiz yoki (01:00 tanaffusiga tushgan bo'lsa) yangi 60 soniya. */
  private async settle(c: PoolClient, attemptId: number): Promise<void> {
    const now = this.now();
    const open = (await c.query<AnswerRow>("SELECT * FROM quiz_answers WHERE attempt_id=$1 AND status='OPEN'", [attemptId])).rows[0];
    if (!open || now < open.deadline_at!) return;
    if (crossesMaintenance(open.opened_at!, open.deadline_at!)) {
      if (!isActiveWindow(now)) return; // tanaffus davom etmoqda: savol to'xtab turibdi
      await c.query('UPDATE quiz_answers SET opened_at=$2, deadline_at=$3 WHERE id=$1', [open.id, now, new Date(now.getTime() + QUESTION_SECONDS * 1000)]);
      return;
    }
    await c.query("UPDATE quiz_answers SET status='UNANSWERED', answered_at=$2, awarded_points=0 WHERE id=$1", [open.id, open.deadline_at]);
    await this.finishIfDone(c, attemptId, now);
  }

  /** Davrning 10 kuni tugasa, tugallanmagan savollar UNANSWERED bo'ladi va urinish yopiladi. */
  private async expireCycleAttempt(c: PoolClient, attemptId: number, now: Date): Promise<void> {
    const cycle = (await c.query(
      `SELECT cy.active_ends_at FROM quiz_attempts a JOIN ten_day_cycles cy ON cy.id=a.cycle_id WHERE a.id=$1`, [attemptId],
    )).rows[0];
    if (!cycle || now < new Date(cycle.active_ends_at)) return;
    await c.query(
      `UPDATE quiz_answers SET status='UNANSWERED', answered_at=COALESCE(answered_at,$2), awarded_points=0
       WHERE attempt_id=$1 AND status IN ('PENDING','OPEN')`, [attemptId, now],
    );
    await this.finishIfDone(c, attemptId, now);
  }

  private async finishIfDone(c: PoolClient, attemptId: number, now: Date): Promise<void> {
    const left = (await c.query("SELECT count(*)::int AS n FROM quiz_answers WHERE attempt_id=$1 AND status IN ('PENDING','OPEN')", [attemptId])).rows[0].n;
    if (left !== 0) return;
    const attempt = (await c.query(
      `SELECT user_id, kind, cheat_event_count, penalty_applied_at FROM quiz_attempts WHERE id=$1 FOR UPDATE`, [attemptId],
    )).rows[0];
    const rawPoints = (await c.query(
      `SELECT COALESCE(sum(awarded_points),0)::int AS points FROM quiz_answers WHERE attempt_id=$1`, [attemptId],
    )).rows[0].points as number;
    let penalty = 0;
    if (attempt.kind !== 'VERIFICATION' && Number(attempt.cheat_event_count) >= 2 && !attempt.penalty_applied_at) {
      penalty = cheatPenalty(rawPoints);
      if (penalty > 0) {
        const ledger = await c.query(
          `INSERT INTO score_ledger (user_id, amount, source, reason, ref_type, ref_id, idempotency_key)
           VALUES ($1,$2,'CHEAT_PENALTY','Anti-cheat: ikkinchi tab almashish hodisasi','quiz_attempt',$3,$4)
           ON CONFLICT (idempotency_key) DO NOTHING RETURNING id`,
          [attempt.user_id, -penalty, String(attemptId), `cheat-penalty:${attemptId}`],
        );
        if (ledger.rowCount === 1) {
          await c.query(
            `UPDATE user_scores SET total=GREATEST(0,total-$2), updated_at=now() WHERE user_id=$1`,
            [attempt.user_id, penalty],
          );
        }
      }
    }
    await c.query(
      `UPDATE quiz_attempts SET status='FINISHED', finished_at=COALESCE(finished_at,$2), raw_points=$3,
              penalty_points=$4, penalty_applied_at=CASE WHEN cheat_event_count >= 2 THEN COALESCE(penalty_applied_at,$2) ELSE penalty_applied_at END
       WHERE id=$1 AND status<>'FINISHED'`, [attemptId, now, rawPoints, penalty]);
    const finalScore = (await c.query('SELECT total FROM user_scores WHERE user_id=$1', [attempt.user_id])).rows[0];
    if (finalScore) await this.issueMilestoneCertificates(c, Number(attempt.user_id), Number(finalScore.total));
  }

  private async build(c: PoolClient, attemptId: number) {
    const now = this.now();
    const a = (await c.query('SELECT id, pack_id, status, raw_points, kind, cheat_event_count, penalty_points FROM quiz_attempts WHERE id=$1', [attemptId])).rows[0];
    const rows = (await c.query<AnswerRow>('SELECT * FROM quiz_answers WHERE attempt_id=$1 ORDER BY position', [attemptId])).rows;
    const finals = rows.filter((r) => FINAL.includes(r.status));
    const open = rows.find((r) => r.status === 'OPEN');
    const last = finals.length ? finals[finals.length - 1] : undefined;
    // Oxirgi yakunlangan savol natijasi: "Keyingi savol" bosilguncha ko'rsatiladi
    const showLast = last && !open;
    return {
      attemptId, packId: a.pack_id, kind: a.kind as string, status: a.status as string, total: rows.length, answered: finals.length,
      points: Math.max(0, finals.reduce((s, r) => s + r.awarded_points, 0) - Number(a.penalty_points ?? 0)),
      cheatEventCount: Number(a.cheat_event_count ?? 0), penaltyPoints: Number(a.penalty_points ?? 0),
      paused: !!open && !isActiveWindow(now),
      current: open ? {
        position: open.position, text: open.snapshot.text, category: open.snapshot.category, difficulty: open.snapshot.difficulty,
        points: a.kind === 'REPLAY' ? replayPoints(open.snapshot.points) : open.snapshot.points, remainingSeconds: Math.max(0, Math.ceil((open.deadline_at!.getTime() - now.getTime()) / 1000)),
      } : null,
      lastResult: showLast ? {
        answerId: last!.id, position: last!.position, status: last!.status, submittedText: last!.submitted_text, correctAnswer: last!.snapshot.correctAnswer,
        explanation: last!.snapshot.explanation, awardedPoints: last!.awarded_points,
      } : null,
      canAdvance: !open && rows.some((r) => r.status === 'PENDING'),
    };
  }
}
