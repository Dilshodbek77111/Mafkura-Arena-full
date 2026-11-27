export interface ConsecutiveAnswer {
  status: string;
  localDay: string | null;
}

/**
 * A perfect-ten badge is earned only by ten consecutive CORRECT MAIN answers
 * in one Asia/Tashkent calendar day and within one quiz attempt.
 * The caller supplies the latest ten answers in descending position order.
 */
export function qualifiesForPerfectTen(answers: ConsecutiveAnswer[]): boolean {
  if (answers.length !== 10) return false;
  if (answers.some((answer) => answer.status !== 'CORRECT' || !answer.localDay)) return false;
  const day = answers[0].localDay;
  return answers.every((answer) => answer.localDay === day);
}
