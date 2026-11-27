import { Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AdminGuard, AuthedRequest, FullAccessGuard } from './guards';
import { posInt, str } from './input';
import { ComplaintError, ComplaintsService, ComplaintReason } from '../complaints/complaints.service';
import { COMPLAINT_REASONS } from '../complaints/complaints.rules';
import { AdminPrincipal } from '../auth/admin-auth.service';

@Controller('complaints')
@UseGuards(FullAccessGuard)
export class ComplaintsController {
  constructor(private readonly service: ComplaintsService) {}
  @Get() mine(@Req() req: AuthedRequest) { return this.service.mine(req.auth!.user.id); }
  @Post('answers/:answerId') @HttpCode(201)
  create(@Param('answerId') answerId: string, @Body() body: Record<string, unknown>, @Req() req: AuthedRequest) {
    const reasonCode = str(body,'reasonCode',40);
    if (!COMPLAINT_REASONS.includes(reasonCode as ComplaintReason)) throw new ComplaintError('VALIDATION');
    return this.service.create(req.auth!.user.id,posInt(answerId),{reasonCode:reasonCode as ComplaintReason,message:str(body,'message',1500)});
  }
}

@Controller('admin/complaints')
@UseGuards(AdminGuard)
export class AdminComplaintsController {
  constructor(private readonly service: ComplaintsService) {}
  @Get('pending') pending(@Req() req: AuthedRequest) { return this.service.pending(req.admin as AdminPrincipal); }
  @Post(':id/review') @HttpCode(200)
  review(@Param('id') id: string, @Body() body: Record<string, unknown>, @Req() req: AuthedRequest) {
    if (typeof body?.approve !== 'boolean') throw new ComplaintError('VALIDATION');
    return this.service.review(req.admin as AdminPrincipal,posInt(id),{approve:body.approve,reason:typeof body.reason==='string'?body.reason:''});
  }
}
