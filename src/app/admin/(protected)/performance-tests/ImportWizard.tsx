"use client";

import { useMemo, useState, useTransition } from "react";

import { savePerformanceTest } from "@/app/admin/(protected)/performance-tests/actions";
import {
  adminCard,
  adminInput,
  adminLabel,
  adminPrimary,
  adminSecondary,
} from "@/components/admin/adminStyles";
import { cn } from "@/lib/cn";
import { matchStudent } from "@/lib/performance-tests/names";
import {
  analyzeTable,
  parseDelimited,
  type Cell,
  type ParsedColumn,
  type ParsedRow,
} from "@/lib/performance-tests/parse";
import {
  DIRECTION_LABELS,
  TEST_UNITS,
  type TestDirection,
} from "@/lib/performance-tests/types";

type Student = { id: string; fullName: string; ageGroup: string | null };
type Column = ParsedColumn & { included: boolean };
type Row = ParsedRow & { studentId: string; similar: boolean };

const NOT_A_TABLE =
  "Dosyada isim ve sonuç sütunları bulunamadı. İlk satırlarda \"Ad Soyad\" başlığı ve yanında test sütunları olmalı.";

const smallSelect =
  "min-h-11 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 text-sm text-white outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-400/30";

async function readTable(file: File): Promise<readonly (readonly Cell[])[]> {
  if (/\.(csv|txt|tsv)$/i.test(file.name)) {
    const bytes = await file.arrayBuffer();
    try {
      return parseDelimited(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      // Türkçe Excel'in eski CSV kaydı
      return parseDelimited(new TextDecoder("windows-1254").decode(bytes));
    }
  }
  const { default: readExcelFile } = await import("read-excel-file/browser");
  const sheets = await readExcelFile(file);
  // Sonuçlar ilk sayfada olmayabilir: çözülebilen ilk sayfa kullanılır.
  const tables = sheets.map((sheet) => sheet.data as Cell[][]);
  return tables.find((table) => analyzeTable(table)) ?? tables[0] ?? [];
}

function downloadStudentList(students: Student[]) {
  const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const lines = [
    "Ad Soyad;Yaş Grubu",
    ...students.map((student) => `${quote(student.fullName)};${quote(student.ageGroup ?? "")}`),
  ];
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "samandira-test-ogrenci-listesi.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export function ImportWizard({ students, today }: { students: Student[]; today: string }) {
  const [title, setTitle] = useState("Performans Testi");
  const [testDate, setTestDate] = useState(today);
  const [provider, setProvider] = useState("");
  const [pasted, setPasted] = useState("");
  const [columns, setColumns] = useState<Column[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [saving, startSaving] = useTransition();

  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of rows) {
      if (row.studentId) counts.set(row.studentId, (counts.get(row.studentId) ?? 0) + 1);
    }
    return counts;
  }, [rows]);

  const included = columns.filter((column) => column.included);
  const matched = rows.filter((row) => row.studentId);
  const similar = matched.filter((row) => row.similar).length;
  const duplicated = [...usage.values()].some((count) => count > 1);

  function load(table: readonly (readonly Cell[])[]) {
    const parsed = analyzeTable(table);
    setConfirmed(false);
    if (!parsed) {
      setColumns([]);
      setRows([]);
      setError(NOT_A_TABLE);
      return;
    }
    setError(null);
    setColumns(parsed.columns.map((column) => ({ ...column, included: true })));
    const rank = (row: Row) => (!row.studentId ? 0 : row.similar ? 1 : 2);
    setRows(
      parsed.rows
        .map((row) => {
          const match = matchStudent(row.name, students);
          return { ...row, studentId: match?.studentId ?? "", similar: match?.kind === "similar" };
        })
        // Bakılması gerekenler üstte dursun.
        .sort((a, b) => rank(a) - rank(b)),
    );
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setReading(true);
    try {
      load(await readTable(file));
    } catch (cause) {
      console.error(cause);
      setColumns([]);
      setRows([]);
      setError("Dosya açılamadı. Excel'de \"Farklı Kaydet\" ile .xlsx olarak kaydedip tekrar deneyin.");
    } finally {
      setReading(false);
    }
  }

  const updateColumn = (index: number, change: Partial<Column>) =>
    setColumns((current) =>
      current.map((column) => (column.index === index ? { ...column, ...change } : column)),
    );

  function save() {
    setError(null);
    startSaving(async () => {
      const result = await savePerformanceTest({
        title,
        testDate,
        provider,
        columns: included.map((column) => ({
          key: `c${column.index}`,
          name: column.name,
          unit: column.unit as (typeof TEST_UNITS)[number],
          direction: column.direction,
        })),
        entries: matched.map((row) => ({
          studentId: row.studentId,
          note: row.note,
          values: Object.fromEntries(
            included.flatMap((column) =>
              row.values[column.index] === undefined
                ? []
                : [[`c${column.index}`, row.values[column.index]]],
            ),
          ),
        })),
      });
      // Başarıda sunucu test sayfasına yönlendirir.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="space-y-5">
      <section className={adminCard}>
        <h2 className="text-lg font-bold text-white">Yeni sonuç yükle</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <label className={adminLabel} htmlFor="pt-title">
              Testin adı
            </label>
            <input id="pt-title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} className={adminInput} />
          </div>
          <div className="space-y-2">
            <label className={adminLabel} htmlFor="pt-date">
              Test tarihi
            </label>
            <input id="pt-date" type="date" value={testDate} onChange={(e) => setTestDate(e.target.value)} className={adminInput} />
          </div>
          <div className="space-y-2">
            <label className={adminLabel} htmlFor="pt-provider">
              Testi yapan firma
            </label>
            <input id="pt-provider" value={provider} maxLength={120} placeholder="İsteğe bağlı" onChange={(e) => setProvider(e.target.value)} className={adminInput} />
          </div>
        </div>

        <div className="mt-5 space-y-2">
          <label className={adminLabel} htmlFor="pt-file">
            Firmanın dosyası (Excel .xlsx ya da CSV)
          </label>
          <input
            id="pt-file"
            type="file"
            accept=".xlsx,.csv,.tsv,.txt"
            disabled={reading}
            onChange={(event) => onFile(event.target.files?.[0])}
            className="block w-full text-sm text-slate-300 file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-orange-500 file:px-5 file:text-sm file:font-bold file:text-white hover:file:bg-orange-600"
          />
        </div>

        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold text-orange-300">
            Tabloyu kopyalayıp yapıştır
          </summary>
          <textarea
            aria-label="Yapıştırılan tablo"
            rows={5}
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
            placeholder={"Ad Soyad\t30 Metre Sprint (sn)\tDikey Sıçrama (cm)"}
            className={`${adminInput} mt-2 font-mono`}
          />
          <button
            type="button"
            disabled={!pasted.trim()}
            onClick={() => load(parseDelimited(pasted))}
            className={`${adminSecondary} mt-3`}
          >
            Tabloyu oku
          </button>
        </details>

        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-800 pt-4">
          <button type="button" onClick={() => downloadStudentList(students)} className={adminSecondary}>
            Firmaya verilecek listeyi indir
          </button>
          <p className="text-sm text-slate-400">
            {students.length} öğrenci, yalnızca ad soyad ve yaş grubu
          </p>
        </div>
      </section>

      {error ? (
        <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200">
          {error}
        </p>
      ) : null}

      {rows.length > 0 ? (
        <>
          <section className={adminCard}>
            <h2 className="text-lg font-bold text-white">1. Testleri kontrol edin</h2>
            <p className="mt-1 text-sm text-slate-400">
              Veli bu adları ve birimleri görecek. Görünmesini istemediğinizin işaretini kaldırın.
            </p>
            <ul className="mt-4 divide-y divide-slate-800">
              {columns.map((column) => (
                <li
                  key={column.index}
                  className="grid items-center gap-3 py-3 sm:grid-cols-[auto_minmax(0,1fr)_7rem_11rem]"
                >
                  <label className="flex min-h-11 items-center gap-3 text-sm text-slate-300">
                    <input
                      type="checkbox"
                      checked={column.included}
                      onChange={(e) => updateColumn(column.index, { included: e.target.checked })}
                      className="size-5 accent-orange-500"
                      aria-label={`${column.name} velilere gösterilsin`}
                    />
                    <span className="sm:hidden">Göster</span>
                  </label>
                  <div>
                    <input
                      aria-label="Test adı"
                      value={column.name}
                      maxLength={80}
                      onChange={(e) => updateColumn(column.index, { name: e.target.value })}
                      className={cn(smallSelect, !column.included && "opacity-50")}
                    />
                    {column.unreadable > 0 ? (
                      <p className="mt-1 text-xs text-amber-300">
                        {column.unreadable} hücre sayı olmadığı için boş geçilecek
                      </p>
                    ) : null}
                  </div>
                  <select
                    aria-label={`${column.name} birimi`}
                    value={column.unit}
                    onChange={(e) => updateColumn(column.index, { unit: e.target.value })}
                    className={smallSelect}
                  >
                    {TEST_UNITS.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit || "birim yok"}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label={`${column.name} yönü`}
                    value={column.direction}
                    onChange={(e) =>
                      updateColumn(column.index, { direction: e.target.value as TestDirection })
                    }
                    className={smallSelect}
                  >
                    {Object.entries(DIRECTION_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </li>
              ))}
            </ul>
          </section>

          <section className={adminCard}>
            <h2 className="text-lg font-bold text-white">2. Öğrencileri kontrol edin</h2>
            <p className="mt-1 text-sm text-slate-300">
              {matched.length} satır eşleşti
              {similar > 0 ? `, ${similar} tanesi benzer isim` : ""}
              {rows.length > matched.length
                ? `, ${rows.length - matched.length} satır için öğrenci seçmelisiniz`
                : ""}
              . Seçilmeyen satırlar kaydedilmez.
            </p>
            <ul className="mt-4 divide-y divide-slate-800">
              {rows.map((row, position) => {
                const clash = (usage.get(row.studentId) ?? 0) > 1;
                return (
                  <li key={position} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:gap-4">
                    <div className="min-w-0">
                      <p className="font-semibold text-white">{row.name}</p>
                      <p className="mt-0.5 text-sm tabular-nums text-slate-400">
                        {included
                          .filter((column) => row.values[column.index] !== undefined)
                          .map(
                            (column) =>
                              `${column.name}: ${row.values[column.index].toLocaleString("tr-TR")} ${column.unit}`.trim(),
                          )
                          .join(" · ") || "Sonuç yok"}
                      </p>
                    </div>
                    <div>
                      <select
                        aria-label={`${row.name} için öğrenci`}
                        value={row.studentId}
                        onChange={(event) => {
                          const studentId = event.target.value;
                          setConfirmed(false);
                          setRows((current) =>
                            current.map((item, index) =>
                              index === position ? { ...item, studentId, similar: false } : item,
                            ),
                          );
                        }}
                        className={cn(
                          smallSelect,
                          !row.studentId && "border-amber-500/70",
                          clash && "border-red-500/70",
                        )}
                      >
                        <option value="">Öğrenci seçin (kaydedilmez)</option>
                        {students.map((student) => (
                          <option key={student.id} value={student.id}>
                            {student.fullName}
                            {student.ageGroup ? ` (${student.ageGroup})` : ""}
                          </option>
                        ))}
                      </select>
                      {clash ? (
                        <p className="mt-1 text-xs font-semibold text-red-300">
                          Bu öğrenci iki satırda seçili
                        </p>
                      ) : row.similar ? (
                        <p className="mt-1 text-xs font-semibold text-amber-300">
                          İsim tam aynı değil, doğru çocuk mu bakın
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="mt-5 space-y-4 border-t border-slate-800 pt-5">
              <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-slate-200">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                  className="size-5 shrink-0 accent-orange-500"
                />
                Testleri ve öğrenci eşleşmelerini kontrol ettim
              </label>
              <button
                type="button"
                onClick={save}
                disabled={!confirmed || saving || duplicated || matched.length === 0 || included.length === 0}
                className={adminPrimary}
              >
                {saving ? "Kaydediliyor..." : `${matched.length} öğrencinin sonucunu taslak kaydet`}
              </button>
              <p className="text-sm text-slate-400">
                Taslağı veliler görmez. Sonraki sayfada son kez bakıp yayınlarsınız.
              </p>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
