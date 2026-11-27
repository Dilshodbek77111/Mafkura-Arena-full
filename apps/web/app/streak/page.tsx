"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api";

type StreakQuestion = {
  id: number;
  position: number;
  text: string;
  answer_text: string | null;
  is_correct: boolean | null;
  answered_at: string | null;
  correct_answer: string | null;
  explanation: string | null;
};
type StreakState = {
  currentStreak: number;
  longestStreak: number;
  freezesUsed: number;
  freezesRemaining: number;
  activity: null | {
    id: number;
    startedAt: string;
    deadlineAt: string;
    status: string;
    answeredCount: number;
    totalQuestions: number;
    questions: StreakQuestion[];
  };
};

export default function StreakPage() {
  const router = useRouter();
  const [state, setState] = useState<StreakState | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [nowMs, setNowMs] = useState(0);

  const refresh = useCallback(async () => {
    const fresh = await apiRequest<StreakState>("/streak/current");
    setState(fresh);
    setNowMs(Date.now());
  }, []);

  useEffect(() => {
    let alive = true;
    apiRequest<StreakState>("/streak/current").then((data) => { if (alive) { setState(data); setNowMs(Date.now()); } }).catch((err) => {
      if (err instanceof ApiError && err.status === 401) router.replace("/login");
      else if (alive) setError("Streak ma’lumotlarini yuklab bo‘lmadi.");
    });
    const clock = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => { alive = false; window.clearInterval(clock); };
  }, [router]);

  async function start() {
    setStarting(true); setError(""); setNotice("");
    try { await apiRequest("/streak/start", { method: "POST" }); await refresh(); }
    catch { setError("Kunlik vazifani boshlash imkoni bo‘lmadi. Savollar bankida kamida 5 ta faol savol bo‘lishi kerak."); }
    finally { setStarting(false); }
  }

  async function submit(question: StreakQuestion) {
    const text = (answers[question.id] || "").trim();
    if (!text) { setError("Javobni kiriting."); return; }
    setBusy(question.id); setError(""); setNotice("");
    try {
      const result = await apiRequest<{ isCorrect: boolean; correctAnswer: string; explanation: string; completed: boolean }>(`/streak/questions/${question.id}/answer`, { method: "POST", body: { text } });
      setNotice(result.isCorrect ? "To‘g‘ri javob!" : `Noto‘g‘ri javob. To‘g‘ri javob: ${result.correctAnswer}`);
      await refresh();
    } catch { setError("Javob qabul qilinmadi. Vazifa muddati tugamaganini tekshiring."); }
    finally { setBusy(null); }
  }

  async function freeze() {
    if (!window.confirm("Bugungi vazifani freeze qilmoqchimisiz? Bu streakni saqlaydi, lekin bugungi kun streakga qo‘shilmaydi.")) return;
    setError(""); setNotice("");
    try { await apiRequest("/streak/freeze", { method: "POST" }); setNotice("Freeze ishlatildi. Streak saqlandi."); await refresh(); }
    catch { setError("Freeze ishlatilmadi. Faol streak va qolgan freeze sonini tekshiring."); }
  }

  if (!state && !error) return <main className="dashboard-shell"><p>Yuklanmoqda...</p></main>;
  const activity = state?.activity;
  const active = activity?.status === "IN_PROGRESS";
  const nextAllowed = !!activity && nowMs > 0 && nowMs >= new Date(activity.deadlineAt).getTime();
  return <main className="dashboard-shell">
    <header className="dashboard-header"><Link href="/dashboard" className="footer-brand">MAFKURA ARENA</Link><Link href="/dashboard" className="auth-text-button">Kabinetga qaytish</Link></header>
    <section className="dashboard-intro"><span className="auth-eyebrow">KUNDALIK STREAK</span><h1>Har kuni bilimni mustahkamla.</h1><p>5 ta maxsus savolni 24 soat ichida yakunlang. Istalgan payt tanaffus qilib, shu muddat ichida davom ettirishingiz mumkin.</p></section>
    {error && <p className="auth-error" role="alert">{error}</p>}
    {notice && <p className="auth-hint" role="status">{notice}</p>}
    {state && <section className="dashboard-section"><div className="dashboard-pack-grid">
      <article className="dashboard-pack"><span className="eyebrow">JORIY STREAK</span><h2>{state.currentStreak} kun</h2><p>Eng yaxshi natija: {state.longestStreak} kun</p></article>
      <article className="dashboard-pack"><span className="eyebrow">FREEZE</span><h2>{state.freezesRemaining}/2 qoldi</h2><p>Har 15 kunlik davrda 2 ta freeze. Ishlatilmagan freeze keyingi davrga o‘tmaydi.</p></article>
    </div></section>}
    {!activity && <section className="dashboard-section"><div className="dashboard-empty">Hozircha kunlik vazifa boshlanmagan.</div><button className="auth-submit" disabled={starting} onClick={start}>{starting ? "Boshlanmoqda..." : "5 savolli vazifani boshlash"}</button></section>}
    {activity && <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">KUNLIK VAZIFA</span><h2>{activity.answeredCount}/5 savol bajarildi</h2></div></div>
      <p className="auth-hint">Boshlangan: {new Date(activity.startedAt).toLocaleString("uz-UZ")} · Tugash vaqti: {new Date(activity.deadlineAt).toLocaleString("uz-UZ")}</p>
      <p className="auth-hint">Holat: {activity.status === "IN_PROGRESS" ? "Faol" : activity.status === "COMPLETED" ? "Bajarildi" : activity.status === "MANUAL_FROZEN" ? "Qo‘lda freeze qilindi" : activity.status === "AUTO_FROZEN" ? "Avtomatik freeze qilindi" : "Streak uzildi"}</p>
      {activity.questions.map((question) => <article className="dashboard-pack" key={question.id} style={{ marginBottom: 14 }}>
        <span className="eyebrow">SAVOL {question.position}/5</span><h3>{question.text}</h3>
        {question.answered_at ? <><p className={question.is_correct ? "auth-hint" : "auth-error"}>{question.is_correct ? "To‘g‘ri" : "Noto‘g‘ri"} · Javobingiz: {question.answer_text}</p><p className="auth-hint">To‘g‘ri javob: {question.correct_answer}</p>{question.explanation && <p>{question.explanation}</p>}</> : active ? <><textarea className="streak-answer" rows={2} placeholder="Javobingiz" value={answers[question.id] || ""} onChange={(e) => setAnswers((old) => ({ ...old, [question.id]: e.target.value }))}/><button className="auth-submit" disabled={busy === question.id} onClick={() => submit(question)}>{busy === question.id ? "Tekshirilmoqda..." : "Javobni yuborish"}</button></> : <p className="auth-hint">Javob berilmagan.</p>}
      </article>)}
      {active && state && state.currentStreak > 0 && state.freezesRemaining > 0 && <button className="auth-secondary" onClick={freeze}>Bugungi vazifani freeze qilish</button>}
      {!active && <><p className="auth-hint">{nextAllowed ? "Yangi 24 soatlik vazifani boshlashingiz mumkin." : `Keyingi vazifa ${new Date(activity.deadlineAt).toLocaleString("uz-UZ")} dan keyin ochiladi.`}</p><button className="auth-submit" disabled={!nextAllowed || starting} onClick={start}>{starting ? "Boshlanmoqda..." : "Keyingi 5 savolli vazifani boshlash"}</button></>}
    </section>}
  </main>;
}
