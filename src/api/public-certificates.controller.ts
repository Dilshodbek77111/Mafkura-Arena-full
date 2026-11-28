import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { Db } from '../db/db';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Public certificate verification. Only the minimum holder identity is exposed. */
@Controller('certificates')
export class PublicCertificatesController {
  constructor(private readonly db: Db) {}

  @Get('verify/:code')
  async verify(@Param('code') code: string) {
    if (!UUID.test(code)) throw new NotFoundException('CERTIFICATE_NOT_FOUND');
    const result = await this.db.query(
      `SELECT public_code AS code, 'POINT_MILESTONE'::text AS kind,
              milestone_points AS points, NULL::text AS tier,
              points_at_issue AS points_at_issue, NULL::int AS total_questions,
              issued_at AS issued_at, u.first_name,
              left(u.last_name, 1) AS last_initial
       FROM user_certificates c JOIN users u ON u.id=c.user_id
       WHERE c.public_code=$1::uuid
       UNION ALL
       SELECT cc.public_code AS code, 'TEN_DAY_CYCLE'::text AS kind,
              NULL::int AS points, cc.tier,
              cc.correct_count, cc.total_questions,
              cc.issued_at, u.first_name, left(u.last_name,1)
       FROM cycle_certificates cc JOIN users u ON u.id=cc.user_id
       WHERE cc.public_code=$1::uuid
       LIMIT 1`, [code],
    );
    if (!result.rowCount) throw new NotFoundException('CERTIFICATE_NOT_FOUND');
    const row = result.rows[0];
    return {
      valid: true,
      code: row.code,
      kind: row.kind,
      holder: `${row.first_name} ${row.last_initial}.`,
      milestonePoints: row.points,
      tier: row.tier,
      pointsAtIssue: row.kind === 'POINT_MILESTONE' ? row.points_at_issue : null,
      correctCount: row.kind === 'TEN_DAY_CYCLE' ? row.correct_count : null,
      totalQuestions: row.total_questions,
      issuedAt: row.issued_at,
    };
  }
}
