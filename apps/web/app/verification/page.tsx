"use client";

import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api";

type VerificationStatus = {
  userStatus: string;
  attemptsUsed: number;
  attemptsLeft: number;
  pending: boolean;
  lastRejectReason: string | null;
  canSubmit: boolean;
};

const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

export default function VerificationPage() {
  const router = useRouter();
  const [status, setStatus] = useState<VerificationStatus | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const refresh = useCallback(async () => {
    const result = await apiRequest<VerificationStatus>("/verification/status");
    setStatus(result);
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest<VerificationStatus>("/verification/status")
      .then((result) => { if (active) setStatus(result); })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) router.replace("/login");
        else if (active) setError("Tekshiruv holatini yuklab bo‘lmadi.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    setError(""); setMessage("");
    const selected = event.target.files?.[0] || null;
    if (!selected) { setFile(null); return; }
    if (!allowed.includes(selected.type)) { setFile(null); setError("Faqat JPG, PNG, WebP yoki PDF fayl qabul qilinadi."); return; }
    if (selected.size > 5 * 1024 * 1024) { setFile(null); setError("Fayl hajmi 5 MB dan oshmasligi kerak."); return; }
    setFile(selected);
  }

  async function upload() {
    if (!file) return;
    setError(""); setMessage(""); setUploading(true);
    try {
      await apiRequest("/verification/documents", { method: "POST", rawBody: file, contentType: file.type });
      setMessage("Hujjat yuborildi. Admin tekshiruvini kuting.");
      setFile(null);
      await refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.code === "PENDING_EXISTS" ? "Sizning hujjatingiz allaqachon tekshiruvda." : err.code === "NO_ATTEMPTS_LEFT" ? "Hujjat yuborish urinishlari tugagan." : "Hujjatni yuborib bo‘lmadi. Faylni tekshiring va qayta urinib ko‘ring." : "Server bilan bog‘lanib bo‘lmadi.");
    } finally { setUploading(false); }
  }

  if (loading) return <main className="auth-page"><section className="auth-card"><p>Tekshiruv holati yuklanmoqda...</p></section></main>;

  return <main className="auth-page"><section className="auth-card auth-card-wide">
    <Link href="/" className="auth-brand"><span className="auth-brand-mark">M</span><span><strong>MAFKURA ARENA</strong><small>HISOBNI TASDIQLASH</small></span></Link>
    <div className="auth-heading"><span className="auth-eyebrow">FOYDALANUVCHI TEKSHIRUVI</span><h1>Hujjatni tasdiqlash</h1><p>To‘liq platforma imkoniyatlaridan foydalanish uchun shaxsingizni tasdiqlovchi hujjat rasmini yuboring. Faqat kerakli ma’lumotlar ko‘rinadigan qismini yuboring.</p></div>
    {status && <div className="verification-summary">
      <div><span>Hisob holati</span><strong>{status.userStatus}</strong></div>
      <div><span>Urinishlar</span><strong>{status.attemptsUsed} / {status.attemptsUsed + status.attemptsLeft}</strong></div>
      {status.pending && <p className="auth-success">Hujjatingiz admin tekshiruvida. Qayta yuborish shart emas.</p>}
      {status.lastRejectReason && <p className="auth-error">Rad etish sababi: {status.lastRejectReason}</p>}
      {status.attemptsLeft === 0 && <p className="auth-error">Hujjat yuborish urinishlari tugagan. Administrator bilan bog‘laning.</p>}
    </div>}
    {status?.canSubmit && <div className="auth-form">
      <label htmlFor="document">Hujjat fayli (JPG, PNG, WebP yoki PDF; 5 MB gacha)</label>
      <input id="document" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={chooseFile} />
      {file && <p className="auth-hint">Tanlandi: {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</p>}
      <button className="auth-submit" type="button" disabled={!file || uploading} onClick={upload}>{uploading ? "Yuborilmoqda..." : "Hujjatni yuborish"}</button>
    </div>}
    {error && <p className="auth-error" role="alert">{error}</p>}{message && <p className="auth-success" role="status">{message}</p>}
    <Link href="/" className="auth-back">← Bosh sahifaga qaytish</Link>
  </section></main>;
}
