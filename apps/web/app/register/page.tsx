"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "+998", birthDate: "", password: "", acceptTos: false, acceptPrivacy: false });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const update = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await apiRequest<{ ok: boolean }>("/auth/register", { method: "POST", body: form });
      router.push("/verify-email");
    } catch (err) {
      if (err instanceof ApiError) {
        const code = err.code || "";
        setError(code === "EMAIL_TAKEN" ? "Bu email allaqachon ro‘yxatdan o‘tgan." : code === "PHONE_TAKEN" ? "Bu telefon raqami allaqachon ishlatilgan." : code === "VALIDATION" ? "Kiritilgan ma’lumotlarni tekshiring. Kamida 16 yosh bo‘lishingiz kerak." : err.message);
      } else setError("Server bilan bog‘lanib bo‘lmadi. Qayta urinib ko‘ring.");
    } finally { setLoading(false); }
  }

  return (
    <main className="auth-page">
      <section className="auth-card auth-card-wide">
        <Link href="/" className="auth-brand"><span className="auth-brand-mark">M</span><span><strong>MAFKURA ARENA</strong><small>BILIM MAYDONI</small></span></Link>
        <div className="auth-heading"><span className="auth-eyebrow">YANGI HISOB</span><h1>Ro‘yxatdan o‘ting</h1><p>Platformada qatnashish uchun ma’lumotlaringizni kiriting. Ro‘yxatdan o‘tish uchun kamida 16 yosh bo‘lishingiz kerak.</p></div>
        <form className="auth-form" onSubmit={submit}>
          <div className="auth-two-columns">
            <div><label htmlFor="firstName">Ism</label><input id="firstName" autoComplete="given-name" maxLength={100} value={form.firstName} onChange={(e) => update("firstName", e.target.value)} required /></div>
            <div><label htmlFor="lastName">Familiya</label><input id="lastName" autoComplete="family-name" maxLength={100} value={form.lastName} onChange={(e) => update("lastName", e.target.value)} required /></div>
          </div>
          <label htmlFor="email">Email manzili</label><input id="email" type="email" autoComplete="email" maxLength={254} placeholder="example@email.com" value={form.email} onChange={(e) => update("email", e.target.value)} required />
          <label htmlFor="phone">Telefon raqami</label><input id="phone" type="tel" autoComplete="tel" maxLength={13} placeholder="+998901234567" value={form.phone} onChange={(e) => update("phone", e.target.value)} required />
          <label htmlFor="birthDate">Tug‘ilgan sana</label><input id="birthDate" type="date" autoComplete="bday" value={form.birthDate} onChange={(e) => update("birthDate", e.target.value)} required />
          <label htmlFor="password">Parol</label><input id="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} placeholder="Kamida 8 ta belgi" value={form.password} onChange={(e) => update("password", e.target.value)} required />
          <label className="auth-check"><input type="checkbox" checked={form.acceptTos} onChange={(e) => update("acceptTos", e.target.checked)} required /><span>Foydalanish shartlarini qabul qilaman.</span></label>
          <label className="auth-check"><input type="checkbox" checked={form.acceptPrivacy} onChange={(e) => update("acceptPrivacy", e.target.checked)} required /><span>Maxfiylik siyosatiga roziman.</span></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={loading}>{loading ? "Hisob yaratilmoqda..." : "Ro‘yxatdan o‘tish"}{!loading && <span aria-hidden="true">→</span>}</button>
        </form>
        <p className="auth-switch">Hisobingiz bormi? <Link href="/login">Kirish</Link></p>
        <Link href="/" className="auth-back">← Bosh sahifaga qaytish</Link>
      </section>
    </main>
  );
}
