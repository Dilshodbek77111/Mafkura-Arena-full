import type { PoolClient } from 'pg';
import { Db } from '../db/db';
import { assertWriteAllowed } from '../domain/maintenance';
import { PgAuditWriter } from '../db/pg-verification-repo';
import { AdminPrincipal } from '../auth/admin-auth.service';
import { requirePermission } from '../rbac/rbac';
import { isComplaintEligible, validateComplaintInput } from './complaints.rules';

export type ComplaintReason = 'ANSWER_VARIANT' | 'QUESTION_AMBIGUOUS' | 'ANSWER_KEY_ERROR' | 'OTHER';
export class ComplaintError extends Error {
  constructor(public readonly code: string, public readonly details?: Record<string, unknown>) { super(code); }
}

export class ComplaintsService {
  constructor(private readonly db: Db, private readonly audit: PgAuditWriter, private readonly now: () => Date = () => new Date()) {}

  async create(userId: number, answerId: number, input: { reasonCode: ComplaintReason; message: string }) {
    if (!validateComplaintInput(input.reasonCode, input.message)) throw new ComplaintError('VALIDATION');
    const now = this.now();
    assertWriteAllowed(now);
    return this.db.tx(async (c) => {
      const answer = (await c.query(
        `SELECT qa.id,qa.status,qa.attempt_id,a.kind,a.status AS attempt_status
         FROM quiz_answers qa JOIN quiz_attempts a ON a.id=qa.attempt_id
         WHERE qa.id=$1 AND a.user_id=$2 FOR UPDATE OF qa,a`, [answerId,userId],
      )).rows[0];
      if (!answer) throw new ComplaintError('ANSWER_NOT_FOUND');
      if (!isComplaintEligible(answer.kind, answer.status)) throw new ComplaintError('COMPLAINT_NOT_ALLOWED');
      const inserted = await c.query(
        `INSERT INTO answer_complaints(user_id,attempt_id,answer_id,reason_code,message)
         VALUES($1,$2,$3,$4,$5)
         ON CONFLICT(answer_id) DO NOTHING
         RETURNING id,status,reason_code AS "reasonCode",message,created_at AS "createdAt"`,
        [userId,answer.attempt_id,answerId,input.reasonCode,input.message.trim()],
      );
      if (!inserted.rowCount) throw new ComplaintError('COMPLAINT_ALREADY_EXISTS');
      return { complaint: inserted.rows[0] };
    });
  }

  async mine(userId: number) {
    const r = await this.db.query(
      `SELECT c.id,c.answer_id AS "answerId",c.reason_code AS "reasonCode",c.message,c.status,
              c.review_reason AS "reviewReason",c.points_awarded AS "pointsAwarded",c.created_at AS "createdAt",c.reviewed_at AS "reviewedAt",
              qa.position AS "questionPosition",qa.submitted_text AS "submittedAnswer"
       FROM answer_complaints c JOIN quiz_answers qa ON qa.id=c.answer_id
       WHERE c.user_id=$1 ORDER BY c.created_at DESC LIMIT 100`, [userId],
    );
    return { complaints: r.rows };
  }

  async pending(admin: AdminPrincipal) {
    requirePermission(admin.role, 'complaint.review');
    const r = await this.db.query(
      `SELECT c.id,c.user_id AS "userId",u.public_id AS "publicId",u.first_name AS "firstName",u.last_name AS "lastName",
              c.attempt_id AS "attemptId",c.answer_id AS "answerId",qa.position AS "questionPosition",
              qa.submitted_text AS "submittedAnswer",qa.snapshot->>'text' AS "questionText",
              qa.snapshot->>'correctAnswer' AS "storedCorrectAnswer",qa.snapshot->'variants' AS "acceptedVariants",c.reason_code AS "reasonCode",c.message,c.created_at AS "createdAt"
       FROM answer_complaints c JOIN users u ON u.id=c.user_id JOIN quiz_answers qa ON qa.id=c.answer_id
       WHERE c.status='PENDING' ORDER BY c.created_at ASC LIMIT 100`,
    );
    return { complaints: r.rows };
  }

  async review(admin: AdminPrincipal, complaintId: number, input: { approve: boolean; reason: string }) {
    requirePermission(admin.role, 'complaint.review');
    const reason = input.reason.trim();
    if (!input.approve && reason.length < 3) throw new ComplaintError('REASON_REQUIRED');
    if (reason.length > 1000) throw new ComplaintError('VALIDATION');
    const now = this.now();
    assertWriteAllowed(now);
    return this.db.tx(async (c) => {
      const complaint = (await c.query(
        `SELECT c.*,qa.status AS answer_status,qa.snapshot,qa.awarded_points,a.kind,a.penalty_points,a.id AS attempt_id
         FROM answer_complaints c JOIN quiz_answers qa ON qa.id=c.answer_id
         JOIN quiz_attempts a ON a.id=c.attempt_id WHERE c.id=$1 FOR UPDATE OF c,qa,a`, [complaintId],
      )).rows[0];
      if (!complaint) throw new ComplaintError('COMPLAINT_NOT_FOUND');
      if (complaint.status !== 'PENDING') throw new ComplaintError('COMPLAINT_ALREADY_REVIEWED');
      if (!isComplaintEligible(complaint.kind, complaint.answer_status)) throw new ComplaintError('COMPLAINT_NOT_ALLOWED');
      const points = input.approve ? Number(complaint.snapshot.points) : 0;
      const penaltyRefundCandidate = input.approve ? Number(complaint.penalty_points ?? 0) : 0;
      await c.query(
        `UPDATE answer_complaints SET status=$2,reviewed_by=$3,reviewed_at=$4,review_reason=$5,points_awarded=$6 WHERE id=$1`,
        [complaintId,input.approve?'APPROVED':'REJECTED',admin.id,now,reason || 'E’tiroz tasdiqlandi',points],
      );
      if (points > 0) {
        const ledger = await c.query(
          `INSERT INTO score_ledger(user_id,amount,source,reason,ref_type,ref_id,idempotency_key)
           VALUES($1,$2,'COMPLAINT_APPROVED','E’tiroz tasdiqlandi: noto‘g‘ri baholangan javob uchun ball','answer_complaint',$3,$4)
           ON CONFLICT(idempotency_key) DO NOTHING RETURNING id`,
          [complaint.user_id,points,String(complaintId),`complaint-approved:${complaintId}`],
        );
        if (ledger.rowCount) {
          await c.query(
            `INSERT INTO user_scores(user_id,total) VALUES($1,$2)
             ON CONFLICT(user_id) DO UPDATE SET total=user_scores.total+$2,updated_at=now()`,
            [complaint.user_id,points],
          );
        }
      }
      let penaltyRefunded = 0;
      if (penaltyRefundCandidate > 0) {
        const refund = await c.query(
          `INSERT INTO score_ledger(user_id,amount,source,reason,ref_type,ref_id,idempotency_key)
           VALUES($1,$2,'CHEAT_PENALTY_REFUND','Tasdiqlangan e’tiroz: anti-cheat jarimasini qaytarish','quiz_attempt',$3,$4)
           ON CONFLICT(idempotency_key) DO NOTHING RETURNING id`,
          [complaint.user_id,penaltyRefundCandidate,String(complaint.attempt_id),`cheat-penalty-refund:${complaint.attempt_id}`],
        );
        if (refund.rowCount) {
          penaltyRefunded = penaltyRefundCandidate;
          await c.query(
            `INSERT INTO user_scores(user_id,total) VALUES($1,$2)
             ON CONFLICT(user_id) DO UPDATE SET total=user_scores.total+$2,updated_at=now()`,
            [complaint.user_id,penaltyRefunded],
          );
        }
      }
      await c.query('UPDATE answer_complaints SET penalty_refunded=$2 WHERE id=$1', [complaintId,penaltyRefunded]);
      if (points > 0 || penaltyRefunded > 0) {
        const total = Number((await c.query('SELECT total FROM user_scores WHERE user_id=$1', [complaint.user_id])).rows[0].total);
        await this.issueMilestones(c, Number(complaint.user_id), total);
      }
      await this.audit.write({ adminId: admin.id, action: input.approve ? 'COMPLAINT_APPROVED' : 'COMPLAINT_REJECTED',
        objectType: 'answer_complaint', objectId: String(complaintId), oldValue: { status: 'PENDING' },
        newValue: { status: input.approve ? 'APPROVED' : 'REJECTED', pointsAwarded: points, penaltyRefunded }, reason: reason || 'E’tiroz tasdiqlandi' }, c);
      await c.query(
        `INSERT INTO notifications(user_id,type,title,body,dedup_key) VALUES($1,$2,$3,$4,$5) ON CONFLICT(dedup_key) DO NOTHING`,
        [complaint.user_id,'complaint.reviewed',input.approve?'E’tirozingiz tasdiqlandi':'E’tirozingiz rad etildi',
          input.approve ? `Javob qayta ko‘rib chiqildi. ${points} ball va ${penaltyRefunded} jarima balli qaytarildi.` : `E’tiroz sababi: ${reason}`,
          `complaint-reviewed:${complaintId}`],
      );
      return { ok: true, status: input.approve ? 'APPROVED' : 'REJECTED', pointsAwarded: points, penaltyRefunded };
    });
  }

  private async issueMilestones(c: PoolClient, userId: number, total: number) {
    await c.query(
      `INSERT INTO user_certificates(user_id,milestone_points,points_at_issue)
       SELECT $1,m.milestone,$2 FROM unnest(ARRAY[3000,7500]::int[]) m(milestone)
       WHERE m.milestone <= $2 ON CONFLICT(user_id,milestone_points) DO NOTHING`, [userId,total],
    );
  }
}
