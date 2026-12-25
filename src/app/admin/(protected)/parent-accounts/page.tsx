import { ParentAccountsList } from "@/app/admin/(protected)/parent-accounts/ParentAccountsList";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { adminCard } from "@/components/admin/adminStyles";
import { AkademiProConnect, AkademiProDisconnect } from "@/components/admin/AkademiProConnect";
import {
  isAkademiProConnected,
  listAkademiProParents,
  listAkademiProStudents,
} from "@/lib/akademi-pro/admin-session";

export default async function AdminParentAccountsPage() {
  const connected = await isAkademiProConnected();
  const [parents, students] = connected
    ? await Promise.all([listAkademiProParents(), listAkademiProStudents()])
    : [null, null];
  const failure = parents && !parents.ok ? parents : students && !students.ok ? students : null;
  // Kayıt, öğrenci kartındaki veli telefonu ve veli adıyla eşleşir; biri eksikse
  // veli kayıt olamaz.
  const blocked = students?.ok
    ? students.data.filter((student) => !student.hasValidPhone || !student.parentName)
    : [];

  return (
    <div className="space-y-6">
      <AdminPageHeader kicker="Veli Portalı" title="Veli Hesapları">
        Kayıtlı velileri görün, şifresini unutan veliye geçici şifre verin.
      </AdminPageHeader>

      {!connected ? (
        <AkademiProConnect />
      ) : failure?.reason === "disconnected" ? (
        <AkademiProConnect message={failure.message} />
      ) : failure ? (
        <p role="alert" className={`${adminCard} text-sm font-semibold text-red-300`}>
          {failure.message}
        </p>
      ) : (
        <>
          <AkademiProDisconnect />
          {blocked.length > 0 ? (
            <details className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5">
              <summary className="cursor-pointer font-bold text-amber-200">
                {blocked.length} öğrencinin velisi şu an kayıt olamaz
              </summary>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                Akademi Pro&apos;daki öğrenci kaydında veli bilgisi eksik. Tamamlayınca veli kayıt
                olabilir.
              </p>
              <ul className="mt-3 space-y-1.5 text-sm text-slate-200">
                {blocked.map((student) => (
                  <li key={student.id}>
                    {student.fullName}
                    <span className="text-slate-400">
                      {" · "}
                      {[!student.hasValidPhone && "telefon", !student.parentName && "veli adı"]
                        .filter(Boolean)
                        .join(" ve ")}{" "}
                      eksik ya da hatalı
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {parents?.ok && parents.data.length > 0 ? (
            <ParentAccountsList parents={parents.data} />
          ) : (
            <section className={adminCard}>
              <p className="text-sm font-semibold text-slate-100">Henüz kayıtlı veli yok.</p>
              <p className="mt-2 text-sm text-slate-400">
                Veliler samandiraidmanyurdu.com/veli/kayit adresinden kayıt olunca burada görünür.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
