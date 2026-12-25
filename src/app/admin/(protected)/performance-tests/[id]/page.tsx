import Link from "next/link";
import { notFound } from "next/navigation";

import {
  deletePerformanceTest,
  setPerformanceTestPublished,
} from "@/app/admin/(protected)/performance-tests/actions";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { adminCard, adminDanger, adminPrimary, adminSecondary } from "@/components/admin/adminStyles";
import { ConfirmSubmitButton } from "@/components/admin/ConfirmSubmitButton";
import type { TestColumn } from "@/lib/performance-tests/types";
import { createClient } from "@/lib/supabase/server";

type EntryRow = {
  id: string;
  student_name: string;
  results: Record<string, number>;
  note: string | null;
};

export default async function AdminPerformanceTestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: session } = await supabase
    .from("performance_test_sessions")
    .select("id,title,test_date,provider,columns,is_published")
    .eq("id", id)
    .maybeSingle();
  if (!session) notFound();

  const { data } = await supabase
    .from("performance_test_entries")
    .select("id,student_name,results,note")
    .eq("session_id", id)
    .order("student_name");
  const entries = (data ?? []) as EntryRow[];
  const columns = session.columns as TestColumn[];

  return (
    <div className="space-y-6">
      <Link href="/admin/performance-tests" className="inline-flex min-h-11 items-center text-sm font-semibold text-orange-300 hover:underline">
        ← Performans Testleri
      </Link>
      <AdminPageHeader kicker={session.is_published ? "Yayında" : "Taslak"} title={session.title}>
        {new Date(session.test_date).toLocaleDateString("tr-TR", { dateStyle: "long", timeZone: "UTC" })}
        {session.provider ? ` · ${session.provider}` : ""} · {entries.length} öğrenci.{" "}
        {session.is_published
          ? "Kayıtlı veliler kendi çocuğunun sonucunu görüyor."
          : "Veliler henüz görmüyor."}
      </AdminPageHeader>

      <div className="flex flex-wrap gap-3">
        <form action={setPerformanceTestPublished.bind(null, session.id, !session.is_published)}>
          <ConfirmSubmitButton
            confirmMessage={
              session.is_published
                ? undefined
                : `${entries.length} öğrencinin sonucu velilerine açılsın mı?`
            }
            className={session.is_published ? adminSecondary : adminPrimary}
          >
            {session.is_published ? "Yayından Kaldır" : "Velilere Yayınla"}
          </ConfirmSubmitButton>
        </form>
        <form action={deletePerformanceTest.bind(null, session.id)}>
          <ConfirmSubmitButton
            confirmMessage="Bu testin bütün sonuçları silinecek ve geri alınamaz. Emin misiniz?"
            className={adminDanger}
          >
            Sil
          </ConfirmSubmitButton>
        </form>
      </div>

      <section className={`${adminCard} overflow-x-auto p-0`}>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th scope="col" className="sticky left-0 bg-slate-900 px-4 py-3 font-semibold">
                Öğrenci
              </th>
              {columns.map((column) => (
                <th key={column.key} scope="col" className="min-w-28 px-4 py-3 text-right font-semibold">
                  {column.name}
                  {column.unit ? ` (${column.unit})` : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-b border-slate-800/60 last:border-0">
                <th scope="row" className="sticky left-0 bg-slate-900 px-4 py-3 font-semibold text-white">
                  {entry.student_name}
                </th>
                {columns.map((column) => (
                  <td key={column.key} className="px-4 py-3 text-right tabular-nums text-slate-200">
                    {entry.results[column.key]?.toLocaleString("tr-TR") ?? "–"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
