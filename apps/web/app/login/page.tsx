"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiRequest, ApiError } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      await apiRequest<{ access: string }>("/auth/login", {
        method: "POST",
        body: { email: email.trim(), password },
      });

      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(
          err.status === 401
            ? "Email yoki parol noto‘g‘ri."
            : err.message,
        );
      } else {
        setError("Server bilan bog‘lanib bo‘lmadi. Qayta urinib ko‘ring.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link href="/" className="auth-brand">
          <span className="auth-brand-mark">M</span>
          <span>
            <strong>MAFKURA ARENA</strong>
            <small>BILIM MAYDONI</small>
          </span>
        </Link>

        <div className="auth-heading">
          <span className="auth-eyebrow">XUSH KELIBSIZ</span>
          <h1>Hisobingizga kiring</h1>
          <p>Bilim maydonidagi faoliyatingizni davom ettiring.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label htmlFor="email">Email manzili</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="example@email.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />

          <label htmlFor="password">Parol</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Parolingizni kiriting"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />

          {error && <p className="auth-error" role="alert">{error}</p>}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? "Tekshirilmoqda..." : "Kirish"}
            {!loading && <span aria-hidden="true">→</span>}
          </button>
        </form>

        <p className="auth-switch">
          Hisobingiz yo‘qmi? <Link href="/register">Ro‘yxatdan o‘ting</Link>
        </p>

        <Link href="/" className="auth-back">← Bosh sahifaga qaytish</Link>
      </section>
    </main>
  );
}
