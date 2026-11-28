import type { ComplaintReason } from './complaints.service';

export const COMPLAINT_REASONS: readonly ComplaintReason[] = ['ANSWER_VARIANT','QUESTION_AMBIGUOUS','ANSWER_KEY_ERROR','OTHER'];
export function isComplaintEligible(attemptKind: string, answerStatus: string): boolean {
  return attemptKind === 'MAIN' && answerStatus === 'WRONG';
}
export function validateComplaintInput(reasonCode: string, message: string): boolean {
  return COMPLAINT_REASONS.includes(reasonCode as ComplaintReason) && message.trim().length >= 10 && message.trim().length <= 1500;
}
