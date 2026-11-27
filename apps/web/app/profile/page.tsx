"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError, apiRequest } from "@/lib/api";

type Me = { user: { firstName:string; lastName:string; email:string; phone:string; birthDate:string; status:string } };
type HistoryItem = { id:number; packId:number; title:string; packDate:string|null; kind:string; status:string; rawPoints:number; penaltyPoints:number; startedAt:string; finishedAt:string|null; correct:number; answered:number };

export default function ProfilePage() {
  const router=useRouter();
  const [me,setMe]=useState<Me["user"]|null>(null);
  const [history,setHistory]=useState<HistoryItem[]>([]);
  const [error,setError]=useState("");
  useEffect(()=>{(async()=>{try{const [m,h]=await Promise.all([apiRequest<Me>("/auth/me"),apiRequest<{history:HistoryItem[]}>("/quiz/history")]);setMe(m.user);setHistory(h.history);}catch(e){if(e instanceof ApiError&&e.status===401)router.replace("/login");else setError("Profil maʼlumotlarini yuklab bo‘lmadi.");}})();},[router]);
  if(!me)return <main className="dashboard-shell"><p>{error||"Yuklanmoqda..."}</p></main>;
  return <main className="dashboard-shell"><header className="dashboard-header"><Link href="/dashboard" className="footer-brand">MAFKURA ARENA</Link><Link href="/dashboard" className="auth-text-button">← Kabinet</Link></header>
    <section className="dashboard-intro"><span className="auth-eyebrow">PROFIL</span><h1>{me.firstName} {me.lastName}</h1><p>Hisob maʼlumotlari va viktorina tarixingiz.</p></section>
    <section className="dashboard-section"><div className="dashboard-pack-grid"><article className="dashboard-pack"><span className="eyebrow">EMAIL</span><h3>{me.email}</h3></article><article className="dashboard-pack"><span className="eyebrow">TELEFON</span><h3>{me.phone}</h3></article><article className="dashboard-pack"><span className="eyebrow">HOLAT</span><h3>{me.status}</h3></article><article className="dashboard-pack"><span className="eyebrow">TUG‘ILGAN SANA</span><h3>{new Date(me.birthDate).toLocaleDateString("uz-UZ")}</h3></article></div></section>
    <section className="dashboard-section"><div className="section-heading"><div><span className="eyebrow">TARIX</span><h2>Viktorina urinishlari</h2></div></div>{history.length===0?<div className="dashboard-empty">Hali viktorina tarixi yo‘q.</div>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>To‘plam</th><th>Tur</th><th>Holat</th><th>To‘g‘ri</th><th>Ball</th><th>Sana</th></tr></thead><tbody>{history.map(x=><tr key={x.id}><td>{x.title}<br/><small>{x.packDate||""}</small></td><td>{x.kind}</td><td>{x.status}</td><td>{x.correct}/{x.answered}</td><td>{Math.max(0,x.rawPoints-(x.penaltyPoints||0))}</td><td>{new Date(x.startedAt).toLocaleString("uz-UZ")}</td></tr>)}</tbody></table></div>}</section>
  </main>;
}
