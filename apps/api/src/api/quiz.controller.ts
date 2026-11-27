import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { QuizError, QuizService } from '../quiz/quiz.service';
import { FullAccessGuard, AuthedRequest } from './guards';
import { posInt, str } from './input';

/** Faqat ACTIVE (hujjati tasdiqlangan) foydalanuvchilar. Yozuvchi amallar 01:00–06:00 da 503 READ_ONLY. */
@Controller('quiz')
@UseGuards(FullAccessGuard)
export class QuizController {
  constructor(private readonly quiz: QuizService) {}

  @Post('cycles') @HttpCode(201)
  createCycle(@Body() b: Record<string, unknown>, @Req() req: AuthedRequest) {
    if (!Array.isArray(b.packIds) || b.packIds.some((x) => typeof x !== 'number' || !Number.isSafeInteger(x))) throw new QuizError('VALIDATION', { fields: { packIds: 'INVALID' } });
    return this.quiz.createCycle(req.auth!.user.id, b.packIds as number[]);
  }
  @Get('cycles/current') cycleState(@Req() req: AuthedRequest) { return this.quiz.cycleState(req.auth!.user.id); }
  @Get('cycles/:id') cycleById(@Param('id') id: string, @Req() req: AuthedRequest) { return this.quiz.cycleState(req.auth!.user.id, posInt(id)); }
  @Get('leaderboard') leaderboard(@Req() req: AuthedRequest) { return this.quiz.leaderboard(req.auth!.user.id); }
  @Get('certificates') certificates(@Req() req: AuthedRequest) { return this.quiz.certificates(req.auth!.user.id); }
  @Get('achievements') achievements(@Req() req: AuthedRequest) { return this.quiz.achievements(req.auth!.user.id); }
  @Get('packs') packs(@Req() req: AuthedRequest) { return this.quiz.listPacks(req.auth!.user.id); }
  @Get('history') history(@Req() req: AuthedRequest) { return this.quiz.history(req.auth!.user.id); }
  @Post('packs/:id/replay') @HttpCode(200) replay(@Param('id') id: string, @Req() req: AuthedRequest) { return this.quiz.startReplay(req.auth!.user.id, posInt(id)); }
  @Post('packs/:id/start') @HttpCode(200) start(@Param('id') id: string, @Req() req: AuthedRequest) { return this.quiz.start(req.auth!.user.id, posInt(id)); }
  @Get('attempts/:id') state(@Param('id') id: string, @Req() req: AuthedRequest) { return this.quiz.state(req.auth!.user.id, posInt(id)); }
  @Post('attempts/:id/cheat-event') @HttpCode(200)
  cheatEvent(@Param('id') id: string, @Body() b: Record<string, unknown>, @Req() req: AuthedRequest) { return this.quiz.recordCheatEvent(req.auth!.user.id, posInt(id), str(b, 'eventKey', 64)); }
  @Post('attempts/:id/answer') @HttpCode(200)
  answer(@Param('id') id: string, @Body() b: Record<string, unknown>, @Req() req: AuthedRequest) { return this.quiz.answer(req.auth!.user.id, posInt(id), str(b, 'text', 500)); }
  @Post('attempts/:id/next') @HttpCode(200) next(@Param('id') id: string, @Req() req: AuthedRequest) { return this.quiz.next(req.auth!.user.id, posInt(id)); }
}
