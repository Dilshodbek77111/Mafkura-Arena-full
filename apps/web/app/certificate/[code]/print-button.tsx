'use client';

export function PrintButton() {
  return <button onClick={() => window.print()} className="rounded-xl bg-blue-700 px-5 py-3 font-semibold text-white hover:bg-blue-800">PDF / Chop etish</button>;
}
