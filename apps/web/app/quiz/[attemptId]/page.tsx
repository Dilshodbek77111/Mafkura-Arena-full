import { Suspense } from "react";
import QuizClient from "./quiz-client";

export const instant = false;

export default async function QuizAttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;

  return (
    <Suspense
      fallback={
        <main className="auth-page">
          <section className="auth-card">
            <p>Viktorina yuklanmoqda...</p>
          </section>
        </main>
      }
    >
      <QuizClient attemptId={attemptId} />
    </Suspense>
  );
}