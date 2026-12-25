import Link from "next/link";

import { ImportWizard } from "@/app/admin/(protected)/performance-tests/ImportWizard";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { adminCard } from "@/components/admin/adminStyles";
import { AkademiProConnect, AkademiProDisconnect } from "@/components/admin/AkademiProConnect";
import { isAkademiProConnected, listAkademiProStudents } from "@/lib/akademi-pro/admin-session";
import { createClient } from "@/lib/supabase/server";

type SessionRow = {
  id: string;
  title: string;
  test_date: string;
  provider: string | null;
  is_published: boolean;
  performance_test_entries: { count: number }[];
};

export default async function AdminPerformanceTestsPage() {
  const supabase = await createClient();
  const [{ data, error }, connected] = await Promise.all([
    supabase
      .from("performance_test_sessions")
      .select("id,title,test_date,provider,is_published,performance_test_entries(count)")
      .order("test_date", { ascending: false })
      .order("created_at", { ascending: false }),
    isAkademiProConnected(),
  ]);
  const sessions = (data ?? []) as SessionRow[];
  const students = connected ? await listAkademiProStudents() : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader kicker="Veli Portalı" title="Performans Testleri">
        Test sonuçlarını yükleyin, kontrol edin ve yayınlayın. Her veli yalnızca kendi çocuğunun
        sonucunu görür.
      </AdminPageHeader>

      {error ? (
        <p role="alert" className={`${adminCard} text-sm font-semibold text-red-300`}>
          Kayıtlı testler okunamadı.
        </p>
      ) : sessions.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">Kayıtlı testler</h2>
          <ul className="space-y-3">
            {sessions.map((session) => (
              <li key={session.id}>
                <Link
                  href={`/admin/performance-tests/${session.id}`}
                  className={`${adminCard} flex flex-wrap items-center justify-between gap-3 transition hover:border-orange-400`}
                >
                  <span>
                    <span className="block font-bold text-white">{session.title}</span>
                    <span className="mt-1 block text-sm text-slate-400">
                      {new Date(session.test_date).toLocaleDateString("tr-TR", { dateStyle: "long", timeZone: "UTC" })}
                      {" · "}
                      {session.performance_test_entries[0]?.count ?? 0} öğrenci
                      {session.provider ? ` · ${session.provider}` : ""}
                    </span>
                  </span>
                  <span
                    className={
                      session.is_published
                        ? "rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300"
                        : "rounded-full bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-300"
                    }
                  >
                    {session.is_published ? "Yayında" : "Taslak"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!students ? (
        <AkademiProConnect />
      ) : students.ok ? (
        <>
          <ImportWizard
            students={students.data.map(({ id, fullName, ageGroup }) => ({ id, fullName, ageGroup }))}
            today={new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" })}
          />
          <AkademiProDisconnect />
        </>
      ) : students.reason === "disconnected" ? (
        <AkademiProConnect message={students.message} />
      ) : (
        <p role="alert" className={`${adminCard} text-sm font-semibold text-red-300`}>
          {students.message}
        </p>
      )}
    </div>
  );
}
