
"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api";

type QuizState = {
  attemptId: string;
  packTitle: string;
  totalQuestions: number;
  currentQuestion: number;
  question: {
    id: string;
    text: string;
    options: string[];
    difficulty: string;
  } | null;
  answered: boolean;
  selectedAnswer: number | null;
  isCorrect: boolean | null;
  explanation: string | null;
  earnedPoints: number;
  totalPoints: number;
  completed: boolean;
};

export default function QuizAttemptPage({
  attemptId,
}: {
  attemptId: string;
}) {
  const router = useRouter();

  const [state, setState] = useState<QuizState | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setError("");

      const raw = attemptId;

      const data = await apiRequest<QuizState>(
        `/quiz/attempts/${encodeURIComponent(raw)}`,
      );

      setState(data);
      setSelected(data.selectedAnswer ?? null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login");
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "Viktorinani yuklashda xatolik yuz berdi.",
      );
    } finally {
      setLoading(false);
    }
  }, [attemptId, router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (selected === null || !state?.question || state.answered) {
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const result = await apiRequest<QuizState>(
        `/quiz/attempts/${encodeURIComponent(attemptId)}/answer`,
        {
          method: "POST",
          body: JSON.stringify({
            questionId: state.question.id,
            answerIndex: selected,
          }),
        },
      );

      setState(result);
      setSelected(result.selectedAnswer ?? selected);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Javobni yuborishda xatolik yuz berdi.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function nextQuestion() {
    try {
      setSubmitting(true);
      setError("");

      const result = await apiRequest<QuizState>(
        `/quiz/attempts/${encodeURIComponent(attemptId)}/next`,
        {
          method: "POST",
        },
      );

      setState(result);
      setSelected(result.selectedAnswer ?? null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Keyingi savolni yuklashda xatolik yuz berdi.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p>Viktorina yuklanmoqda...</p>
        </section>
      </main>
    );
  }

  if (error && !state) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className="error-message">{error}</p>
          <button type="button" onClick={() => void load()}>
            Qayta urinish
          </button>
        </section>
      </main>
    );
  }

  if (!state) {
    return null;
  }

  if (state.completed) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1>Viktorina yakunlandi!</h1>
          <p>
            To‘plangan ball: <strong>{state.totalPoints}</strong>
          </p>
          <Link href="/dashboard">Profilga qaytish</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <h1>{state.packTitle}</h1>

        <p>
          Savol {state.currentQuestion} / {state.totalQuestions}
        </p>

        <p>
          To‘plangan ball: <strong>{state.totalPoints}</strong>
        </p>

        {state.question && (
          <>
            <h2>{state.question.text}</h2>

            <form onSubmit={submitAnswer}>
              <div className="quiz-options">
                {state.question.options.map((option, index) => (
                  <label key={index}>
                    <input
                      type="radio"
                      name="answer"
                      value={index}
                      checked={selected === index}
                      disabled={state.answered || submitting}
                      onChange={() => setSelected(index)}
                    />
                    {option}
                  </label>
                ))}
              </div>

              {!state.answered && (
                <button
                  type="submit"
                  disabled={selected === null || submitting}
                >
                  {submitting ? "Yuborilmoqda..." : "Javobni tasdiqlash"}
                </button>
              )}
            </form>
          </>
        )}

        {state.answered && (
          <div>
            <h3>
              {state.isCorrect ? "To‘g‘ri javob!" : "Noto‘g‘ri javob"}
            </h3>

            <p>{state.explanation}</p>

            <p>
              Ushbu savoldan olingan ball: {state.earnedPoints}
            </p>

            <button
              type="button"
              onClick={() => void nextQuestion()}
              disabled={submitting}
            >
              {submitting ? "Yuklanmoqda..." : "Keyingi savol"}
            </button>
          </div>
        )}

        {error && <p className="error-message">{error}</p>}
      </section>
    </main>
  );
}
