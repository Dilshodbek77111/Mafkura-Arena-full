import { isComplaintEligible, validateComplaintInput } from './complaints.rules';

describe('complaint rules', () => {
  it('only allows disputes for wrongly marked MAIN answers', () => {
    expect(isComplaintEligible('MAIN','WRONG')).toBe(true);
    expect(isComplaintEligible('MAIN','CORRECT')).toBe(false);
    expect(isComplaintEligible('MAIN','UNANSWERED')).toBe(false);
    expect(isComplaintEligible('REPLAY','WRONG')).toBe(false);
    expect(isComplaintEligible('VERIFICATION','WRONG')).toBe(false);
  });
  it('validates reason code and message length', () => {
    expect(validateComplaintInput('ANSWER_VARIANT','My answer is an accepted variant.')).toBe(true);
    expect(validateComplaintInput('BAD_REASON','My answer is an accepted variant.')).toBe(false);
    expect(validateComplaintInput('OTHER','too short')).toBe(false);
    expect(validateComplaintInput('OTHER','x'.repeat(1501))).toBe(false);
  });
});
