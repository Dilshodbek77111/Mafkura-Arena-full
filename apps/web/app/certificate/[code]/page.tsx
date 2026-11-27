import Link from 'next/link';
import { PrintButton } from './print-button';

export const instant = false;

type Certificate = {
  valid: boolean;
  code: string;
  kind: 'POINT_MILESTONE' | 'TEN_DAY_CYCLE';
  holder: string;
  milestonePoints: number | null;
  tier: 'GOLD' | 'SILVER' | 'BRONZE' | null;
  pointsAtIssue: number | null;
  correctCount: number | null;
  totalQuestions: number | null;
  issuedAt: string;
};

const API = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1').replace(/\/$/, '');

async function getCertificate(code: string): Promise<Certificate | null> {
  try {
    const response = await fetch(`${API}/certificates/verify/${encodeURIComponent(code)}`, { cache: 'no-store' });
    if (!response.ok) return null;
    return await response.json() as Certificate;
  } catch {
    return null;
  }
}

const tierNames: Record<string, string> = { GOLD: 'Oltin', SILVER: 'Kumush', BRONZE: 'Bronza' };

export default async function CertificatePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const certificate = await getCertificate(code);
  if (!certificate) {
    return <main className="mx-auto flex min-h-screen max-w-2xl flex-col items-center justify-center px-6 text-center">
      <div className="rounded-2xl border border-red-200 bg-red-50 p-8">
        <p className="text-sm font-semibold uppercase tracking-widest text-red-700">Mafkura Arena</p>
        <h1 className="mt-3 text-3xl font-bold text-slate-900">Sertifikat topilmadi</h1>
        <p className="mt-3 text-slate-600">Ushbu kod bo‘yicha haqiqiy sertifikat mavjud emas yoki tekshiruv xizmati vaqtincha ishlamayapti.</p>
        <Link href="/" className="mt-6 inline-block font-semibold text-blue-700">Bosh sahifaga qaytish</Link>
      </div>
    </main>;
  }

  const isCycle = certificate.kind === 'TEN_DAY_CYCLE';
  return <main className="certificate-page mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-5 py-12">
    <section className="certificate-sheet rounded-3xl border-2 border-slate-200 bg-white p-8 shadow-sm sm:p-12 print:border-4 print:shadow-none">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-blue-700">MAFKURA ARENA</p>
        <div className="mx-auto mt-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-3xl text-emerald-700">✓</div>
        <h1 className="certificate-title mt-5 text-3xl font-bold text-slate-900 sm:text-4xl">Haqiqiy sertifikat</h1>
        <p className="mt-2 text-slate-500">Ushbu sertifikat Mafkura Arena reyestrida tasdiqlandi.</p>
      </div>
      <div className="my-9 border-y border-slate-200 py-8 text-center">
        <p className="text-sm text-slate-500">Sertifikat egasi</p>
        <p className="certificate-holder mt-2 text-3xl font-semibold text-slate-900">{certificate.holder}</p>
        <p className="mt-5 text-lg font-semibold text-blue-800">{isCycle ? `${tierNames[certificate.tier || ''] || ''} daraja` : `${certificate.milestonePoints?.toLocaleString('uz-UZ')} ball marrasi`}</p>
        {isCycle ? <p className="mt-2 text-slate-600">{certificate.correctCount} / {certificate.totalQuestions} ta to‘g‘ri javob</p> : <p className="mt-2 text-slate-600">Berilgan paytdagi umumiy ball: {certificate.pointsAtIssue?.toLocaleString('uz-UZ')}</p>}
      </div>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div><dt className="text-slate-500">Berilgan sana</dt><dd className="mt-1 font-medium text-slate-900">{new Date(certificate.issuedAt).toLocaleDateString('uz-UZ')}</dd></div>
        <div><dt className="text-slate-500">Sertifikat kodi</dt><dd className="mt-1 break-all font-mono text-xs text-slate-900">{certificate.code}</dd></div>
      </dl>
      <div className="certificate-actions mt-8 flex flex-wrap justify-center gap-3 print:hidden">
        <PrintButton />
        <Link href="/" className="rounded-xl border border-slate-300 px-5 py-3 font-semibold text-slate-700">Mafkura Arena</Link>
      </div>
    </section>
  </main>;
}
