import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PoolClient } from 'pg';
import { Db } from '../db/db';
import { assertWriteAllowed } from '../domain/maintenance';
import { answersMatch } from '../quiz/normalize';

const DAY_MS = 24 * 60 * 60 * 1000;
const FREEZE_CYCLE_MS = 15 * DAY_MS;
const QUESTIONS_PER_ACTIVITY = 5;
const REMINDER_HOURS = [5, 10, 15, 20] as const;

type StreakStatus = 'IN_PROGRESS' | 'COMPLETED' | 'MANUAL_FROZEN' | 'AUTO_FROZEN' | 'MISSED';
export type StreakErrorCode = 'VALIDATION' | 'STREAK_NOT_FOUND' | 'STREAK_NOT_ACTIVE' | 'STREAK_QUESTION_NOT_FOUND' | 'STREAK_QUESTION_ALREADY_ANSWERED' | 'STREAK_WINDOW_NOT_ENDED' | 'STREAK_FREEZE_UNAVAILABLE' | 'STREAK_NO_QUESTIONS';
export class StreakError extends Error {
  constructor(public readonly code: StreakErrorCode, public readonly details?: Record<string, unknown>) { super(code); }
}

type ActivityRow = {
  id: string; user_id: number; started_at: Date; deadline_at: Date; completed_at: Date | null;
  status: StreakStatus; answered_count: number; streak_after: number;
};
type ProfileRow = { current_streak: number; longest_streak: number; freeze_cycle_started_at: Date };

function freezeCycleIndex(anchor: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - anchor.getTime()) / FREEZE_CYCLE_MS));
}

export class StreakService implements OnModuleInit, OnModuleDestroy {
  private expiryTimer: NodeJS.Timeout | null = null;
  private expiryRunning = false;
  private stopped = false;

  constructor(private readonly db: Db, private readonly now: () => Date) {}

  onModuleInit(): void {
    this.expiryTimer = setInterval(() => { void this.processExpiredBatch(); }, 30_000);
    this.expiryTimer.unref();
    void this.processExpiredBatch();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    if (this.expiryTimer) clearInterval(this.expiryTimer);
  }

  /** Background expiry worker: auto-freeze/reset happens at deadline, even without a page visit. */
  async processExpiredBatch(): Promise<void> {
    if (this.expiryRunning || this.stopped) return;
    this.expiryRunning = true;
    try {
      const now = this.now();
      const due = await this.db.query<{ user_id: number }>(
        `SELECT p.user_id FROM streak_profiles p
         JOIN LATERAL (
           SELECT status,deadline_at FROM streak_activities
           WHERE user_id=p.user_id ORDER BY started_at DESC LIMIT 1
         ) a ON true
         WHERE (a.status='IN_PROGRESS' AND a.deadline_at <= $1)
            OR (a.status <> 'IN_PROGRESS' AND a.deadline_at + interval '24 hours' <= $1)
         ORDER BY p.user_id LIMIT 200`, [now],
      );
      for (const row of due.rows) {
        if (this.stopped) break;
        await this.db.tx(async (c) => {
          await c.query('SELECT pg_advisory_xact_lock(912020, $1)', [row.user_id]);
          await this.expireIfNeeded(c, row.user_id, now);
        });
      }
    } catch {
      // Worker failure must not expose DB details or terminate the API process.
      console.error('Streak expiry worker failed');
    } finally {
      this.expiryRunning = false;
    }
  }

  async current(userId: number) {
    const now = this.now();
    await this.db.tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(912020, $1)', [userId]);
      await this.expireIfNeeded(c, userId, now);
    });
    return this.readState(userId, now);
  }

  async start(userId: number) {
    const now = this.now();
    assertWriteAllowed(now);
    return this.db.tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(912020, $1)', [userId]);
      await this.ensureProfile(c, userId, now);
      await this.expireIfNeeded(c, userId, now);
      const latest = await c.query<ActivityRow>(
        `SELECT * FROM streak_activities WHERE user_id=$1 ORDER BY started_at DESC LIMIT 1 FOR UPDATE`, [userId],
      );
      const previous = latest.rows[0];
      if (previous && new Date(previous.deadline_at).getTime() > now.getTime()) {
        return this.readStateWithClient(c, userId, now, previous);
      }

      const questions = await c.query(
        `SELECT q.id, q.text, q.correct_answer, q.explanation, q.category, q.difficulty,
                COALESCE(array_agg(qv.text) FILTER (WHERE qv.text IS NOT NULL), ARRAY[]::text[]) AS variants
         FROM questions q LEFT JOIN question_variants qv ON qv.question_id=q.id
         WHERE q.active=true AND q.deleted_at IS NULL
           AND NOT EXISTS (
             SELECT 1 FROM streak_questions sq
             JOIN streak_activities sa ON sa.id=sq.activity_id
             WHERE sa.user_id=$1 AND sq.question_id=q.id
           )
           AND NOT EXISTS (
             SELECT 1 FROM streak_questions sq
             JOIN streak_activities sa ON sa.id=sq.activity_id
             WHERE sa.started_at > $2::timestamptz - interval '24 hours' AND sq.question_id=q.id
           )
         GROUP BY q.id ORDER BY random() LIMIT 5`, [userId, now],
      );
      let selected = questions.rows;
      if (selected.length < QUESTIONS_PER_ACTIVITY) {
        const userUnseen = await c.query(
          `SELECT q.id, q.text, q.correct_answer, q.explanation, q.category, q.difficulty,
                  COALESCE(array_agg(qv.text) FILTER (WHERE qv.text IS NOT NULL), ARRAY[]::text[]) AS variants
           FROM questions q LEFT JOIN question_variants qv ON qv.question_id=q.id
           WHERE q.active=true AND q.deleted_at IS NULL
             AND NOT EXISTS (SELECT 1 FROM streak_questions sq JOIN streak_activities sa ON sa.id=sq.activity_id WHERE sa.user_id=$1 AND sq.question_id=q.id)
           GROUP BY q.id ORDER BY random() LIMIT 5`, [userId],
        );
        selected = userUnseen.rows;
      }
      if (selected.length < QUESTIONS_PER_ACTIVITY) {
        const fallback = await c.query(
          `SELECT q.id, q.text, q.correct_answer, q.explanation, q.category, q.difficulty,
                  COALESCE(array_agg(qv.text) FILTER (WHERE qv.text IS NOT NULL), ARRAY[]::text[]) AS variants
           FROM questions q LEFT JOIN question_variants qv ON qv.question_id=q.id
           WHERE q.active=true AND q.deleted_at IS NULL
           GROUP BY q.id ORDER BY random() LIMIT 5`,
        );
        selected = fallback.rows;
      }
      if (selected.length < QUESTIONS_PER_ACTIVITY) throw new StreakError('STREAK_NO_QUESTIONS', { required: 5 });

      const deadline = new Date(now.getTime() + DAY_MS);
      const activity = (await c.query<ActivityRow>(
        `INSERT INTO streak_activities(user_id,started_at,deadline_at,status)
         VALUES($1,$2,$3,'IN_PROGRESS') RETURNING *`, [userId, now, deadline],
      )).rows[0];
      for (let i = 0; i < selected.length; i++) {
        const q = selected[i];
        const snapshot = {
          text: q.text, correctAnswer: q.correct_answer, variants: q.variants,
          explanation: q.explanation, category: q.category, difficulty: q.difficulty,
        };
        await c.query(
          `INSERT INTO streak_questions(activity_id,position,question_id,snapshot) VALUES($1,$2,$3,$4::jsonb)`,
          [activity.id, i + 1, q.id, JSON.stringify(snapshot)],
        );
      }
      await this.scheduleReminders(c, userId, activity, now);
      return this.readStateWithClient(c, userId, now, activity);
    });
  }

  async answer(userId: number, questionId: number, text: string) {
    if (!Number.isSafeInteger(questionId) || questionId <= 0 || typeof text !== 'string' || !text.trim() || text.length > 500)
      throw new StreakError('VALIDATION');
    const now = this.now();
    assertWriteAllowed(now);
    await this.db.tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(912020, $1)', [userId]);
      await this.expireIfNeeded(c, userId, now);
    });
    return this.db.tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(912020, $1)', [userId]);
      const q = await c.query(
        `SELECT sq.id,sq.activity_id,sq.position,sq.snapshot,sq.answer_text,sq.answered_at,
                sa.status,sa.deadline_at,sa.answered_count,sa.user_id
         FROM streak_questions sq JOIN streak_activities sa ON sa.id=sq.activity_id
         WHERE sq.id=$1 AND sa.user_id=$2 FOR UPDATE OF sq,sa`, [questionId, userId],
      );
      const row = q.rows[0];
      if (!row) throw new StreakError('STREAK_QUESTION_NOT_FOUND');
      if (row.status !== 'IN_PROGRESS' || new Date(row.deadline_at).getTime() <= now.getTime()) {
        throw new StreakError('STREAK_NOT_ACTIVE');
      }
      if (row.answered_at) throw new StreakError('STREAK_QUESTION_ALREADY_ANSWERED');
      const snapshot = row.snapshot as { correctAnswer: string; variants: string[]; explanation: string };
      const correct = answersMatch(text, snapshot.correctAnswer, snapshot.variants ?? []);
      await c.query(
        `UPDATE streak_questions SET answer_text=$2,is_correct=$3,answered_at=$4 WHERE id=$1`, [questionId, text.trim(), correct, now],
      );
      const countResult = await c.query(
        `UPDATE streak_activities SET answered_count=answered_count+1 WHERE id=$1 RETURNING answered_count`, [row.activity_id],
      );
      const answeredCount = Number(countResult.rows[0].answered_count);
      let completed = false;
      let currentStreak: number | null = null;
      if (answeredCount === QUESTIONS_PER_ACTIVITY) {
        const profile = await c.query<ProfileRow>('SELECT * FROM streak_profiles WHERE user_id=$1 FOR UPDATE', [userId]);
        const next = Number(profile.rows[0].current_streak) + 1;
        await c.query(
          `UPDATE streak_profiles SET current_streak=$2,longest_streak=GREATEST(longest_streak,$2),updated_at=$3 WHERE user_id=$1`,
          [userId, next, now],
        );
        await c.query(
          `UPDATE streak_activities SET status='COMPLETED',completed_at=$2,streak_after=$3 WHERE id=$1`, [row.activity_id, now, next],
        );
        await this.cancelReminders(c, Number(row.activity_id));
        completed = true;
        currentStreak = next;
      }
      return {
        questionId, isCorrect: correct, correctAnswer: snapshot.correctAnswer,
        explanation: snapshot.explanation, answeredCount, totalQuestions: QUESTIONS_PER_ACTIVITY,
        completed, currentStreak,
      };
    });
  }

  async manualFreeze(userId: number) {
    const now = this.now();
    assertWriteAllowed(now);
    return this.db.tx(async (c) => {
      await c.query('SELECT pg_advisory_xact_lock(912020, $1)', [userId]);
      await this.ensureProfile(c, userId, now);
      await this.expireIfNeeded(c, userId, now);
      const latest = await c.query<ActivityRow>(
        `SELECT * FROM streak_activities WHERE user_id=$1 ORDER BY started_at DESC LIMIT 1 FOR UPDATE`, [userId],
      );
      const activity = latest.rows[0];
      if (!activity || activity.status !== 'IN_PROGRESS' || new Date(activity.deadline_at).getTime() <= now.getTime())
        throw new StreakError('STREAK_NOT_ACTIVE');
      const profile = (await c.query<ProfileRow>('SELECT * FROM streak_profiles WHERE user_id=$1 FOR UPDATE', [userId])).rows[0];
      if (Number(profile.current_streak) < 1) throw new StreakError('STREAK_FREEZE_UNAVAILABLE', { reason: 'NO_ACTIVE_STREAK' });
      const cycleIndex = freezeCycleIndex(new Date(profile.freeze_cycle_started_at), now);
      const used = await c.query('SELECT count(*)::int AS count FROM streak_freeze_uses WHERE user_id=$1 AND cycle_index=$2', [userId, cycleIndex]);
      if (Number(used.rows[0].count) >= 2) throw new StreakError('STREAK_FREEZE_UNAVAILABLE', { remaining: 0 });
      await c.query(
        `INSERT INTO streak_freeze_uses(user_id,activity_id,cycle_index,use_type,used_at) VALUES($1,$2,$3,'MANUAL',$4)`,
        [userId, activity.id, cycleIndex, now],
      );
      await c.query(`UPDATE streak_activities SET status='MANUAL_FROZEN',streak_after=$2 WHERE id=$1`, [activity.id, profile.current_streak]);
      await this.cancelReminders(c, Number(activity.id));
      await this.addInAppNotification(c, userId, `streak-freeze-manual:${activity.id}`, 'Streak freeze ishlatildi', 'Bugungi vazifa freeze qilindi. Streak saqlandi, ammo bugun streak soniga qo‘shilmadi.', now);
      return { ok: true, status: 'MANUAL_FROZEN', currentStreak: Number(profile.current_streak), freezeRemaining: 1 - Number(used.rows[0].count) };
    });
  }

  private async ensureProfile(c: PoolClient, userId: number, now: Date): Promise<void> {
    await c.query(
      `INSERT INTO streak_profiles(user_id,freeze_cycle_started_at) VALUES($1,$2) ON CONFLICT(user_id) DO NOTHING`, [userId, now],
    );
  }

  private async expireIfNeeded(c: PoolClient, userId: number, now: Date): Promise<void> {
    let latestResult = await c.query<ActivityRow>(
      `SELECT * FROM streak_activities WHERE user_id=$1 ORDER BY started_at DESC LIMIT 1 FOR UPDATE`, [userId],
    );
    let latest = latestResult.rows[0];
    if (!latest) return;

    if (latest.status === 'IN_PROGRESS' && new Date(latest.deadline_at).getTime() <= now.getTime()) {
      await this.applyMissedActivity(c, userId, latest, now);
      latestResult = await c.query<ActivityRow>(
        `SELECT * FROM streak_activities WHERE user_id=$1 ORDER BY started_at DESC LIMIT 1 FOR UPDATE`, [userId],
      );
      latest = latestResult.rows[0];
    }

    // Foydalanuvchi keyingi vazifani uzoq vaqt boshlamasa, o'tkazib yuborilgan 24 soatlik
    // oynalarni ham hisobga olamiz. Freeze qolmaganidan keyin bitta MISSED marker yetarli.
    let cursor = new Date(latest.deadline_at);
    while (cursor.getTime() + DAY_MS <= now.getTime()) {
      const windowStart = cursor;
      const windowEnd = new Date(windowStart.getTime() + DAY_MS);
      const synthetic = (await c.query<ActivityRow>(
        `INSERT INTO streak_activities(user_id,started_at,deadline_at,status)
         VALUES($1,$2,$3,'IN_PROGRESS') RETURNING *`, [userId, windowStart, windowEnd],
      )).rows[0];
      const preserved = await this.applyMissedActivity(c, userId, synthetic, now);
      cursor = windowEnd;
      if (!preserved) {
        if (cursor.getTime() < now.getTime()) {
          await c.query(
            `INSERT INTO streak_activities(user_id,started_at,deadline_at,status,streak_after)
             VALUES($1,$2,$3,'MISSED',0) ON CONFLICT(user_id,started_at) DO NOTHING`,
            [userId, cursor, now],
          );
        }
        break;
      }
    }
  }

  /** Returns true when a freeze preserved a non-zero streak. */
  private async applyMissedActivity(c: PoolClient, userId: number, activity: ActivityRow, now: Date): Promise<boolean> {
    const profile = (await c.query<ProfileRow>('SELECT * FROM streak_profiles WHERE user_id=$1 FOR UPDATE', [userId])).rows[0];
    const current = Number(profile.current_streak);
    const cycleIndex = freezeCycleIndex(new Date(profile.freeze_cycle_started_at), new Date(activity.deadline_at));
    const used = await c.query('SELECT count(*)::int AS count FROM streak_freeze_uses WHERE user_id=$1 AND cycle_index=$2', [userId, cycleIndex]);
    const freezeCount = Number(used.rows[0].count);
    if (current > 0 && freezeCount < 2) {
      await c.query(
        `INSERT INTO streak_freeze_uses(user_id,activity_id,cycle_index,use_type,used_at) VALUES($1,$2,$3,'AUTO',$4)
         ON CONFLICT(activity_id) DO NOTHING`, [userId, activity.id, cycleIndex, now],
      );
      await c.query(`UPDATE streak_activities SET status='AUTO_FROZEN',streak_after=$2 WHERE id=$1`, [activity.id, current]);
      await this.addInAppNotification(c, userId, `streak-freeze-auto:${activity.id}`, 'Streak avtomatik freeze qilindi', '24 soatlik vazifa bajarilmadi. Freeze ishlatildi va streak saqlandi, ammo bu kun streak soniga qo‘shilmadi.', now);
      await this.cancelReminders(c, Number(activity.id));
      return true;
    }
    await c.query('UPDATE streak_profiles SET current_streak=0,updated_at=$2 WHERE user_id=$1', [userId, now]);
    await c.query(`UPDATE streak_activities SET status='MISSED',streak_after=0 WHERE id=$1`, [activity.id]);
    await this.addInAppNotification(c, userId, `streak-reset:${activity.id}`, 'Streak yakunlandi', '24 soatlik vazifa bajarilmadi va freeze qolmadi. Streak 0 ga tushdi.', now);
    await this.cancelReminders(c, Number(activity.id));
    return false;
  }

  private async scheduleReminders(c: PoolClient, userId: number, activity: ActivityRow, now: Date): Promise<void> {
    const user = await c.query('SELECT email FROM users WHERE id=$1 AND status=\'ACTIVE\'', [userId]);
    const email = user.rows[0]?.email as string | undefined;
    if (!email) return;
    for (const hours of REMINDER_HOURS) {
      const runAt = new Date(now.getTime() + hours * 60 * 60 * 1000);
      await c.query(
        `INSERT INTO notification_outbox(channel,user_id,dedup_key,payload,run_at,expires_at)
         VALUES('EMAIL',$1,$2,$3::jsonb,$4,$5) ON CONFLICT(dedup_key) DO NOTHING`,
        [userId, `streak-reminder:${activity.id}:${hours}`, JSON.stringify({ to: email, template: 'streak-reminder', data: { activityId: Number(activity.id), hoursRemaining: 24 - hours } }), runAt, activity.deadline_at],
      );
    }
  }

  private async cancelReminders(c: PoolClient, activityId: number): Promise<void> {
    await c.query(
      `UPDATE notification_outbox SET status='CANCELLED',payload='{}'::jsonb,locked_at=NULL,last_error='ACTIVITY_FINISHED'
       WHERE dedup_key LIKE $1 AND status='PENDING'`, [`streak-reminder:${activityId}:%`],
    );
  }

  private async addInAppNotification(c: PoolClient, userId: number, dedupKey: string, title: string, body: string, now: Date): Promise<void> {
    await c.query(
      `INSERT INTO notifications(user_id,type,title,body,dedup_key,created_at)
       VALUES($1,'STREAK',$2,$3,$4,$5) ON CONFLICT(dedup_key) DO NOTHING`, [userId, title, body, dedupKey, now],
    );
  }

  private async readState(userId: number, now: Date) {
    return this.db.tx(async (c) => this.readStateWithClient(c, userId, now));
  }

  private async readStateWithClient(c: PoolClient, userId: number, now: Date, provided?: ActivityRow) {
    const profileResult = await c.query<ProfileRow>('SELECT * FROM streak_profiles WHERE user_id=$1', [userId]);
    const profile = profileResult.rows[0];
    if (!profile) return { currentStreak: 0, longestStreak: 0, freezeCycleStartedAt: null, freezeCycleIndex: 0, freezesUsed: 0, freezesRemaining: 2, activity: null };
    const cycleIndex = freezeCycleIndex(new Date(profile.freeze_cycle_started_at), now);
    const used = await c.query('SELECT count(*)::int AS count FROM streak_freeze_uses WHERE user_id=$1 AND cycle_index=$2', [userId, cycleIndex]);
    const activityResult = provided
      ? { rows: [provided] }
      : await c.query<ActivityRow>(`SELECT * FROM streak_activities WHERE user_id=$1 ORDER BY started_at DESC LIMIT 1`, [userId]);
    const activity = activityResult.rows[0] as ActivityRow | undefined;
    let questions: Array<Record<string, unknown>> = [];
    if (activity) {
      const qr = await c.query(
        `SELECT id,position,snapshot->>'text' AS text,answer_text,is_correct,answered_at,
                CASE WHEN answered_at IS NULL THEN NULL ELSE snapshot->>'correctAnswer' END AS correct_answer,
                CASE WHEN answered_at IS NULL THEN NULL ELSE snapshot->>'explanation' END AS explanation
         FROM streak_questions WHERE activity_id=$1 ORDER BY position`, [activity.id],
      );
      questions = qr.rows;
    }
    return {
      currentStreak: Number(profile.current_streak), longestStreak: Number(profile.longest_streak),
      freezeCycleStartedAt: profile.freeze_cycle_started_at,
      freezeCycleIndex: cycleIndex, freezesUsed: Number(used.rows[0].count), freezesRemaining: Math.max(0, 2 - Number(used.rows[0].count)),
      activity: activity ? {
        id: Number(activity.id), startedAt: activity.started_at, deadlineAt: activity.deadline_at,
        completedAt: activity.completed_at, status: activity.status, answeredCount: Number(activity.answered_count),
        totalQuestions: QUESTIONS_PER_ACTIVITY, streakAfter: Number(activity.streak_after), questions,
        canStartNextAt: activity.deadline_at,
      } : null,
    };
  }
}
