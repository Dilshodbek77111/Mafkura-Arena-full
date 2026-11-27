"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api";

type Me = { user: { firstName: string; lastName: string; email: string; status: string } };
type Leaderboard = { entries: { publicId: string; displayName: string; points: number; place: number; isMe: boolean }[]; me: { publicId: string; displayName: string; points: number; place: number; isMe: boolean } | null };
type Pack = { id: number; title: string; packDate: string | null; questionCount: number; attempt: { id: number; status: string; answered: number } | null };
type Certificates = { certificates: { publicCode: string; milestonePoints: number; pointsAtIssue: number; issuedAt: string }[] };
type Achievements = { achievements: { code: string; earnedAt: string; details: Record<string, unknown> }[] };
type Notice = { id: number; type: string; title: string; body: string; readAt: string | null; createdAt: string };
type Cycle = { id: number; seq: number; status: string; startsAt: string; activeEndsAt: string; restEndsAt: string; correct: number; answered: number; totalQuestions: number; accuracyPercent: number; completedPacks: number; selectedPacks: { slot: number; packId: number; title: string; status: string | null; correct: number; answered: number }[]; certificate: { publicCode: string; tier: string; correctCount: number; issuedAt: string } | null };

export default function DashboardPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [packs, setPacks] = useState<Pack[]>([]);
  const [leaderboard, setLeaderboard] = useState<Leaderboard | null>(null);
  const [certificates, setCertificates] = useState<Certificates["certificates"]>([]);
  const [achievements, setAchievements] = useState<Achievements["achievements"]>([]);
  const [notifications, setNotifications] = useState<Notice[]>([]);
  const [streakCount, setStreakCount] = useState(0);
  const [cycle, setCycle] = useState<Cycle | null>(null);
  const [selectedCyclePacks, setSelectedCyclePacks] = useState<number[]>([]);
  const [cycleBusy, setCycleBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const me = await apiRequest<Me>("/auth/me");
        if (me.user.status !== "ACTIVE") { router.replace("/verification"); return; }
        const [list, ranks, awards, badges, streakState, noticeData] = await Promise.all([
          apiRequest<Pack[]>("/quiz/packs"),
          apiRequest<Leaderboard>("/quiz/leaderboard"),
          apiRequest<Certificates>("/quiz/certificates"),
          apiRequest<Achievements>("/quiz/achievements"),
          apiRequest<{ currentStreak: number }>("/streak/current"),
          apiRequest<{ notifications: Notice[] }>("/notifications"),
        ]);
        let currentCycle: Cycle | null = null;
        try { currentCycle = await apiRequest<Cycle>("/quiz/cycles/current"); } catch { /* Davr hali ochilmagan bo‘lishi mumkin. */ }
        if (active) { setName(`${me.user.firstName} ${me.user.lastName}`); setPacks(list); setLeaderboard(ranks); setCertificates(awards.certificates); setAchievements(badges.achievements); setCycle(currentCycle); setStreakCount(streakState.currentStreak); setNotifications(noticeData.notifications); }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) router.replace("/login");
        else if (active) setError("Ma’lumotlarni yuklab bo‘lmadi. Qayta urinib ko‘ring.");
      } finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [router]);

  async function logout() {
    try { await apiRequest("/auth/logout", { method: "POST" }); } finally { router.replace("/login"); }
  }

  if (loading) return <main className="dashboard-shell"><p>Yuklanmoqda...</p></main>;
  return <main className="dashboard-shell">
    <header className="dashboard-header"><Link href="/" className="footer-brand">MAFKURA ARENA</Link><div><Link href="/profile" className="auth-text-button">Profil</Link><span>{name}</span><button className="auth-text-button" onClick={logout}>Chiqish</button></div></header>
    <section className="dashboard-intro"><span className="auth-eyebrow">SHAXSIY KABINET</span><h1>Bilim maydoniga xush kelibsiz.</h1><p>Bugungi va avvalgi e’lon qilingan viktorinalardan birini tanlang.</p></section>
    {error && <p className="auth-error" role="alert">{error}</p>}
    {notifications.filter((item) => !item.readAt).length > 0 && <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">BILDIRISHNOMALAR</span><h2>Yangi xabarlar</h2></div></div>{notifications.filter((item) => !item.readAt).map((item) => <article className="dashboard-pack" key={item.id}><h3>{item.title}</h3><p>{item.body}</p><button className="auth-secondary" onClick={async () => { await apiRequest(`/notifications/${item.id}/read`, { method: "POST" }); setNotifications((old) => old.map((notice) => notice.id === item.id ? { ...notice, readAt: new Date().toISOString() } : notice)); }}>O‘qildi deb belgilash</button></article>)}</section>}
    <section className="dashboard-section"><div className="dashboard-pack"><span className="eyebrow">KUNDALIK STREAK</span><h3>{streakCount} kunlik streak</h3><p>5 ta maxsus savol · 24 soat · har 15 kunda 2 ta freeze</p><Link className="auth-submit" href="/streak">Streak vazifasiga o‘tish →</Link></div></section>
    <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">KUNDALIK STREAK</span><h2>5 savolli kunlik vazifa</h2></div></div><div className="dashboard-pack"><p>24 soat ichida 5 ta maxsus savolni bajaring. Har 15 kunda 2 ta freeze imkoniyati mavjud.</p><Link className="auth-submit" href="/streak">Streak sahifasini ochish →</Link></div></section>
    <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">VIKTORINALAR</span><h2>Mavjud to‘plamlar</h2></div></div>
      {packs.length === 0 ? <div className="dashboard-empty">Hozircha e’lon qilingan viktorinalar yo‘q.</div> : <div className="dashboard-pack-grid">{packs.map((pack) => <article className="dashboard-pack" key={pack.id}><span className="eyebrow">{pack.packDate || "MAXSUS TO‘PLAM"}</span><h3>{pack.title}</h3><p>{pack.questionCount} ta savol · har biriga 60 soniya</p>{pack.attempt && <p className="auth-hint">Javoblangan: {pack.attempt.answered}/{pack.questionCount}</p>}<button className="auth-submit" onClick={() => router.push(`/quiz/${pack.attempt?.id || `start-${pack.id}`}`)}>{pack.attempt?.status === "FINISHED" ? "Natijani ko‘rish" : pack.attempt ? "Davom ettirish" : "Boshlash"} →</button>{pack.attempt?.status === "FINISHED" && <button className="auth-secondary" onClick={async () => { try { const replay = await apiRequest<{ attemptId: number }>(`/quiz/packs/${pack.id}/replay`, { method: "POST" }); router.push(`/quiz/${replay.attemptId}`); } catch { setError("Replay hozircha boshlanmadi. Qayta urinib ko‘ring."); } }}>10% ball bilan qayta ishlash</button>}</article>)}</div>}
    </section>
    <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">10 KUNLIK DASTUR</span><h2>10 kunlik bilim sinovi</h2></div></div>
      {cycle ? <div className="dashboard-pack"><div className="eyebrow">{cycle.seq}-DAVR · {cycle.status === "ACTIVE" ? "FAOL" : cycle.status === "REST" ? "2 KUNLIK TANAFFUS" : "YAKUNLANGAN"}</div><h3>{cycle.correct}/300 to‘g‘ri javob · {cycle.accuracyPercent}%</h3><p>Javoblangan: {cycle.answered}/300 · Tugallangan to‘plamlar: {cycle.completedPacks}/10</p><p className="auth-hint">Faol davr yakuni: {new Date(cycle.activeEndsAt).toLocaleString("uz-UZ")}</p><div className="leaderboard-list">{cycle.selectedPacks.map((item) => <div className="leaderboard-row" key={item.slot}><span className="leaderboard-place">{item.slot}</span><span className="leaderboard-name">{item.title}</span><span className="leaderboard-points">{item.correct}/30</span></div>)}</div>{cycle.certificate && <p className="auth-hint">Sertifikat: {cycle.certificate.tier} · kod {cycle.certificate.publicCode}</p>}</div> : <><p className="auth-hint">10 ta e’lon qilingan, hali ishlanmagan to‘plamni tanlang. Davr boshlangach tanlov o‘zgarmaydi.</p><div className="dashboard-pack-grid">{packs.filter(p => !p.attempt && p.packDate).map(pack => <label className="dashboard-pack" key={pack.id} style={{display:"flex",gap:12,alignItems:"center"}}><input type="checkbox" checked={selectedCyclePacks.includes(pack.id)} disabled={selectedCyclePacks.length >= 10 && !selectedCyclePacks.includes(pack.id)} onChange={e => setSelectedCyclePacks(old => e.target.checked ? [...old,pack.id] : old.filter(id => id !== pack.id))}/><span><strong>{pack.title}</strong><br/><small>{pack.packDate || "Sana ko‘rsatilmagan"}</small></span></label>)}</div><p className="auth-hint">Tanlangan: {selectedCyclePacks.length}/10</p><button className="auth-submit" disabled={selectedCyclePacks.length !== 10 || cycleBusy} onClick={async () => { setCycleBusy(true); setError(""); try { await apiRequest("/quiz/cycles", { method:"POST", body:{packIds:selectedCyclePacks} }); const fresh = await apiRequest<Cycle>("/quiz/cycles/current"); setCycle(fresh); } catch { setError("10 kunlik davrni ochib bo‘lmadi. Tanlangan to‘plamlar hali ishlanmaganini tekshiring."); } finally { setCycleBusy(false); } }}>10 kunlik davrni boshlash</button></>}
    </section>
    <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">YUTUQLAR</span><h2>Yutuq nishonlari</h2></div></div>
      {achievements.length === 0 ? <div className="dashboard-empty">Hali yutuq nishoni yo‘q. Asosiy viktorinada bir kunda ketma-ket 10 ta savolga to‘g‘ri javob bering.</div> : <div className="dashboard-pack-grid">{achievements.map((item) => <article className="dashboard-pack" key={item.code}><span className="eyebrow">MAFKURA ARENA · ACHIEVEMENT</span><h3>✦ Mukammal o‘nlik</h3><p>Bir kunda ketma-ket 10 ta to‘g‘ri javob.</p><p className="auth-hint">Olingan sana: {new Date(item.earnedAt).toLocaleDateString("uz-UZ")}</p></article>)}</div>}
    </section>
    <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">YUTUQLAR</span><h2>Ball sertifikatlari</h2></div></div>
      {certificates.length === 0 ? <div className="dashboard-empty">Hozircha sertifikat yo‘q. 3 000 ball marrasiga yetganingizda birinchi sertifikat shu yerda paydo bo‘ladi.</div> : <div className="dashboard-pack-grid">{certificates.map((certificate) => <article className="dashboard-pack" key={certificate.publicCode}><span className="eyebrow">MAFKURA ARENA SERTIFIKATI</span><h3>{certificate.milestonePoints.toLocaleString("uz-UZ")} BALL</h3><p>Berilgan paytdagi jami ball: {certificate.pointsAtIssue.toLocaleString("uz-UZ")}</p><p className="auth-hint">{new Date(certificate.issuedAt).toLocaleDateString("uz-UZ")}</p><p className="auth-hint">Kod: {certificate.publicCode}</p></article>)}</div>}
    </section>
    <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">REYTING</span><h2>Bilimdonlar jadvali</h2></div></div>
      {leaderboard?.me && <p className="auth-hint">Sizning o‘rningiz: <strong>{leaderboard.me.place}</strong> · {leaderboard.me.points} ball</p>}
      <div className="leaderboard-list">{leaderboard?.entries.map((entry) => <div className={`leaderboard-row${entry.isMe ? " is-me" : ""}`} key={entry.publicId}><span className="leaderboard-place">{entry.place}</span><span className="leaderboard-name">{entry.displayName}</span><span className="leaderboard-points">{entry.points} ball</span></div>)}</div>
    </section>
  </main>;
}
