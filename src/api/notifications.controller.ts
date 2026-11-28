import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Db } from '../db/db';
import { FullAccessGuard, AuthedRequest } from './guards';
import { posInt } from './input';

@Controller('notifications')
@UseGuards(FullAccessGuard)
export class NotificationsController {
  constructor(private readonly db: Db) {}

  @Get() async list(@Req() req: AuthedRequest) {
    const result = await this.db.query(
      `SELECT id,type,title,body,read_at AS "readAt",created_at AS "createdAt"
       FROM notifications WHERE user_id=$1 ORDER BY created_at DESC,id DESC LIMIT 30`, [req.auth!.user.id],
    );
    return { notifications: result.rows };
  }

  @Post(':id/read') async markRead(@Param('id') id: string, @Req() req: AuthedRequest) {
    await this.db.query(
      `UPDATE notifications SET read_at=COALESCE(read_at,now()) WHERE id=$1 AND user_id=$2`,
      [posInt(id), req.auth!.user.id],
    );
    return { ok: true };
  }
}
