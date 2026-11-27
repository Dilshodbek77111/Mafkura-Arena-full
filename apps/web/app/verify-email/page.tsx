"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api";

export default function VerifyEmailPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage(""); setLoading(true);
    try {
      await apiRequest("/auth/verify-email", { method: "POST", body: { email: email.trim(), code: code.trim() } });
      setMessage("Email tasdiqlandi. Endi hisobingizga kirishingiz mumkin.");
      window.setTimeout(() => router.replace("/login"), 1200);
    } catch (err) {
      setError(err instanceof ApiError ? err.code === "CODE_EXPIRED" ? "Kod muddati tugagan. Yangi kod so‘rang." : "Kod noto‘g‘ri yoki muddati tugagan." : "Server bilan bog‘lanib bo‘lmadi.");
    } finally { setLoading(false); }
  }

  async function resend() {
    setError(""); setMessage(""); setLoading(true);
    try { await apiRequest("/auth/resend-code", { method: "POST", body: { email: email.trim() } }); setMessage("Agar email ro‘yxatdan o‘tgan bo‘lsa, yangi kod yuborildi."); }
    catch { setError("Kodni qayta yuborib bo‘lmadi. Birozdan keyin urinib ko‘ring."); }
    finally { setLoading(false); }
  }

  return (
    <main className="auth-page"><section className="auth-card">
      <Link href="/" className="auth-brand"><span className="auth-brand-mark">M</span><span><strong>MAFKURA ARENA</strong><small>BILIM MAYDONI</small></span></Link>
      <div className="auth-heading"><span className="auth-eyebrow">EMAIL TASDIQLASH</span><h1>Emailingizni tasdiqlang</h1><p>Email manzilingizga yuborilgan 6 xonali kodni kiriting. Kod 15 daqiqa amal qiladi.</p></div>
      <form className="auth-form" onSubmit={verify}>
        <label htmlFor="email">Email manzili</label><input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label htmlFor="code">Tasdiqlash kodi</label><input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} required />
        {error && <p className="auth-error" role="alert">{error}</p>}{message && <p className="auth-success" role="status">{message}</p>}
        <button className="auth-submit" type="submit" disabled={loading}>{loading ? "Tekshirilmoqda..." : "Emailni tasdiqlash"}</button>
      </form>
      <button className="auth-text-button" type="button" onClick={resend} disabled={loading || !email.trim()}>Kodni qayta yuborish</button>
      <Link href="/login" className="auth-back">← Kirish sahifasiga qaytish</Link>
    </section></main>
  );
}
