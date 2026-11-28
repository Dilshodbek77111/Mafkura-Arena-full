import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { FullAccessGuard, AuthedRequest } from './guards';
import { posInt, str } from './input';
import { StreakService } from '../streak/streak.service';

@Controller('streak')
@UseGuards(FullAccessGuard)
export class StreakController {
  constructor(private readonly streak: StreakService) {}

  @Get('current') current(@Req() req: AuthedRequest) { return this.streak.current(req.auth!.user.id); }
  @Post('start') @HttpCode(200) start(@Req() req: AuthedRequest) { return this.streak.start(req.auth!.user.id); }
  @Post('questions/:id/answer') @HttpCode(200)
  answer(@Param('id') id: string, @Body() body: Record<string, unknown>, @Req() req: AuthedRequest) {
    return this.streak.answer(req.auth!.user.id, posInt(id), str(body, 'text', 500));
  }
  @Post('freeze') @HttpCode(200) freeze(@Req() req: AuthedRequest) { return this.streak.manualFreeze(req.auth!.user.id); }
}
