import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { Db } from '../db/db';
import { SmtpConfig } from '../config';

type OutboxRow = {
  id: number;
  payload: unknown;
  attempts: number;
  expires_at: Date | null;
};

type EmailPayload = {
  to: string;
  template: string;
  data: Record<string, unknown>;
};

const escapeHtml = (value: string): string => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

export function renderEmail(template: string, data: Record<string, unknown>): { subject: string; text: string; html: string } {
  if (template === 'streak-reminder') {
    const hours = Number(data.hoursRemaining);
    if (!Number.isInteger(hours) || hours < 4 || hours > 19) throw new Error('INVALID_EMAIL_TEMPLATE_DATA');
    return {
      subject: 'Mafkura Arena — kunlik streak vazifasi',
      text: `Kunlik streak vazifangiz davom etmoqda. 5 ta maxsus savolni bajarish uchun taxminan ${hours} soat vaqtingiz qoldi.`,
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:24px auto;padding:24px;color:#172033"><h2>Mafkura Arena</h2><p>Kunlik streak vazifangiz davom etmoqda.</p><p>5 ta maxsus savolni bajarish uchun taxminan <strong>${hours} soat</strong> vaqtingiz qoldi.</p><p style="color:#64748b;font-size:13px">Vazifani tugatgan bo‘lsangiz, bu xatni e’tiborsiz qoldiring.</p></div>`,
    };
  }
  if (template !== 'verify-email') throw new Error('UNSUPPORTED_EMAIL_TEMPLATE');
  const code = typeof data.code === 'string' ? data.code : '';
  if (!/^\d{6}$/.test(code)) throw new Error('INVALID_EMAIL_TEMPLATE_DATA');
  const safeCode = escapeHtml(code);
  return {
    subject: 'Mafkura Arena — email tasdiqlash kodi',
    text: `Mafkura Arena hisobingizni tasdiqlash kodi: ${code}. Kod 15 daqiqa amal qiladi. Agar bu so‘rovni siz yubormagan bo‘lsangiz, xatni e’tiborsiz qoldiring.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:24px auto;padding:24px;color:#172033"><h2>Mafkura Arena</h2><p>Email manzilingizni tasdiqlash uchun quyidagi kodni kiriting:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;padding:12px 0">${safeCode}</p><p>Kod 15 daqiqa amal qiladi.</p><p style="color:#64748b;font-size:13px">Agar bu so‘rovni siz yubormagan bo‘lsangiz, xatni e’tiborsiz qoldiring.</p></div>`,
  };
}

/** Persistent DB outbox sender. Multiple API instances are safe through SKIP LOCKED claims. */
export class EmailOutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly transporter: nodemailer.Transporter;
  private readonly from: string;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private stopped = false;

  constructor(private readonly db: Db, smtp: SmtpConfig) {
    this.from = smtp.from;
    this.transporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }

  onModuleInit(): void {
    this.timer = setInterval(() => { void this.processBatch(); }, 5_000);
    this.timer.unref();
    void this.processBatch();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    await this.transporter.close();
  }

  async processBatch(): Promise<void> {
    if (this.running || this.stopped) return;
    this.running = true;
    try {
      await this.cancelExpired();
      await this.recoverStaleClaims();
      for (let i = 0; i < 10 && !this.stopped; i++) {
        const row = await this.claimOne();
        if (!row) break;
        await this.deliver(row);
      }
    } catch (error) {
      const name = error instanceof Error ? error.name : 'UnknownError';
      // Never log message/payload: SMTP errors can contain addresses or server details.
      console.error(`Email outbox polling failed (${name})`);
    } finally {
      this.running = false;
    }
  }

  private async recoverStaleClaims(): Promise<void> {
    await this.db.query(
      `UPDATE notification_outbox
       SET status=CASE WHEN attempts >= 5 THEN 'FAILED' ELSE 'PENDING' END,
           run_at=CASE WHEN attempts >= 5 THEN run_at ELSE now() END,
           locked_at=NULL, last_error='WORKER_INTERRUPTED',
           payload=CASE WHEN attempts >= 5 THEN '{}'::jsonb ELSE payload END
       WHERE channel='EMAIL' AND status='PROCESSING'
         AND locked_at < now() - interval '2 minutes'`,
    );
  }

  private async cancelExpired(): Promise<void> {
    await this.db.query(
      `UPDATE notification_outbox
       SET status='CANCELLED', payload='{}'::jsonb, locked_at=NULL, last_error='EXPIRED'
       WHERE channel='EMAIL' AND status IN ('PENDING','PROCESSING')
         AND expires_at IS NOT NULL AND expires_at <= now()`,
    );
  }

  private async claimOne(): Promise<OutboxRow | null> {
    const result = await this.db.query<OutboxRow>(
      `UPDATE notification_outbox AS o
       SET status='PROCESSING', locked_at=now(), attempts=o.attempts+1
       WHERE o.id = (
         SELECT id FROM notification_outbox
         WHERE channel='EMAIL' AND status='PENDING' AND run_at <= now()
           AND (expires_at IS NULL OR expires_at > now())
         ORDER BY run_at, id
         FOR UPDATE SKIP LOCKED LIMIT 1
       )
       RETURNING o.id, o.payload, o.attempts, o.expires_at`,
    );
    return result.rows[0] ?? null;
  }

  private async deliver(row: OutboxRow): Promise<void> {
    try {
      const payload = this.parsePayload(row.payload);
      if (payload.template === 'streak-reminder') {
        const activityId = Number(payload.data.activityId);
        if (!Number.isSafeInteger(activityId) || activityId <= 0) throw new Error('INVALID_STREAK_REMINDER_ACTIVITY');
        const activity = await this.db.query(
          `SELECT status,deadline_at FROM streak_activities WHERE id=$1`, [activityId],
        );
        const current = activity.rows[0];
        if (!current || current.status !== 'IN_PROGRESS' || new Date(current.deadline_at).getTime() <= Date.now()) {
          await this.db.query(
            `UPDATE notification_outbox SET status='CANCELLED',payload='{}'::jsonb,locked_at=NULL,last_error='ACTIVITY_NO_LONGER_ACTIVE' WHERE id=$1 AND status='PROCESSING'`,
            [row.id],
          );
          return;
        }
      }
      const rendered = renderEmail(payload.template, payload.data);
      await this.transporter.sendMail({
        from: this.from,
        to: payload.to,
        subject: rendered.subject,
        text: rendered.text,
        html: rendered.html,
      });
      await this.db.query(
        `UPDATE notification_outbox
         SET status='SENT', sent_at=now(), locked_at=NULL, payload='{}'::jsonb, last_error=NULL
         WHERE id=$1 AND status='PROCESSING'`,
        [row.id],
      );
    } catch (error) {
      const code = error instanceof Error && 'code' in error
        ? String((error as Error & { code?: unknown }).code).slice(0, 80)
        : error instanceof Error ? error.name : 'UNKNOWN_ERROR';
      const terminal = row.attempts >= 5;
      const delaySeconds = Math.min(3600, 30 * (2 ** Math.max(0, row.attempts - 1)));
      await this.db.query(
        `UPDATE notification_outbox
         SET status=$2, run_at=CASE WHEN $2='PENDING' THEN now() + ($3 * interval '1 second') ELSE run_at END,
             locked_at=NULL, payload=CASE WHEN $2='FAILED' THEN '{}'::jsonb ELSE payload END,
             last_error=$4
         WHERE id=$1 AND status='PROCESSING'`,
        [row.id, terminal ? 'FAILED' : 'PENDING', delaySeconds, code],
      );
    }
  }

  private parsePayload(value: unknown): EmailPayload {
    const p = typeof value === 'string' ? JSON.parse(value) : value;
    if (!p || typeof p !== 'object') throw new Error('INVALID_OUTBOX_PAYLOAD');
    const v = p as Record<string, unknown>;
    if (typeof v.to !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.to)) throw new Error('INVALID_OUTBOX_RECIPIENT');
    if (typeof v.template !== 'string' || !v.data || typeof v.data !== 'object' || Array.isArray(v.data)) throw new Error('INVALID_OUTBOX_PAYLOAD');
    return { to: v.to, template: v.template, data: v.data as Record<string, unknown> };
  }

}
