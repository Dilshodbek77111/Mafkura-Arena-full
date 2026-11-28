import { qualifiesForPerfectTen } from './achievements';

describe('qualifiesForPerfectTen', () => {
  const tenCorrect = () => Array.from({ length: 10 }, () => ({ status: 'CORRECT', localDay: '2026-11-26' }));

  it('accepts ten consecutive correct answers on one local day', () => {
    expect(qualifiesForPerfectTen(tenCorrect())).toBe(true);
  });

  it('rejects fewer than ten answers', () => {
    expect(qualifiesForPerfectTen(tenCorrect().slice(0, 9))).toBe(false);
  });

  it('rejects a wrong or unanswered answer in the sequence', () => {
    const answers = tenCorrect();
    answers[4].status = 'WRONG';
    expect(qualifiesForPerfectTen(answers)).toBe(false);
  });

  it('resets at the Asia/Tashkent calendar-day boundary', () => {
    const answers = tenCorrect();
    answers[9].localDay = '2026-11-25';
    expect(qualifiesForPerfectTen(answers)).toBe(false);
  });
});
