"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { listAkademiProStudents } from "@/lib/akademi-pro/admin-session";
import { requireAdmin } from "@/lib/auth/admin";
import { MAX_COLUMNS, MAX_ENTRIES, TEST_UNITS } from "@/lib/performance-tests/types";

const importSchema = z.object({
  title: z.string().trim().min(2, "Teste bir ad verin.").max(120),
  testDate: z.iso.date("Test tarihini seçin."),
  provider: z.string().trim().max(120),
  columns: z
    .array(
      z.object({
        key: z.string().regex(/^c\d{1,3}$/),
        name: z.string().trim().min(1, "Adı boş kalan test sütunu var.").max(80),
        unit: z.enum(TEST_UNITS),
        direction: z.enum(["lower", "higher", "none"]),
      }),
    )
    .min(1, "En az bir test seçin.")
    .max(MAX_COLUMNS, `En fazla ${MAX_COLUMNS} test yüklenebilir.`),
  entries: z
    .array(
      z.object({
        studentId: z.uuid(),
        values: z.record(z.string(), z.number()),
        note: z.string().trim().max(1000, "1000 karakterden uzun yorum var.").nullable(),
      }),
    )
    .min(1, "Eşleşen öğrenci yok.")
    .max(MAX_ENTRIES, `Bir seferde en fazla ${MAX_ENTRIES} öğrenci yüklenebilir.`),
});

export type ImportPayload = z.input<typeof importSchema>;

/** Sonuçları taslak olarak kaydeder; yayınlanana kadar hiçbir veli göremez. */
export async function savePerformanceTest(payload: ImportPayload): Promise<{ error: string }> {
  const { supabase } = await requireAdmin();
  const parsed = importSchema.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Veriler okunamadı." };
  const { title, testDate, provider, columns, entries } = parsed.data;

  // Öğrenci kimlikleri tarayıcıdan geldiği gibi kabul edilmez; akademinin
  // güncel listesiyle doğrulanır.
  const students = await listAkademiProStudents();
  if (!students.ok) return { error: students.message };
  const names = new Map(students.data.map((student) => [student.id, student.fullName]));
  if (entries.some((entry) => !names.has(entry.studentId))) {
    return { error: "Listede artık bulunmayan bir öğrenci var. Sayfayı yenileyip tekrar deneyin." };
  }
  if (new Set(entries.map((entry) => entry.studentId)).size !== entries.length) {
    return { error: "Aynı öğrenci birden fazla satırla eşleşmiş." };
  }

  const { data: session, error } = await supabase
    .from("performance_test_sessions")
    .insert({ title, test_date: testDate, provider: provider || null, columns })
    .select("id")
    .single();
  if (error || !session) {
    console.error("Performans testi kaydedilemedi.", error?.message);
    return { error: "Test kaydedilemedi. Lütfen tekrar deneyin." };
  }

  const keys = new Set(columns.map((column) => column.key));
  const { error: entriesError } = await supabase.from("performance_test_entries").insert(
    entries.map((entry) => ({
      session_id: session.id,
      akademi_student_id: entry.studentId,
      student_name: names.get(entry.studentId),
      results: Object.fromEntries(Object.entries(entry.values).filter(([key]) => keys.has(key))),
      note: entry.note || null,
    })),
  );
  if (entriesError) {
    console.error("Performans testi sonuçları kaydedilemedi.", entriesError.message);
    await supabase.from("performance_test_sessions").delete().eq("id", session.id);
    return { error: "Sonuçlar kaydedilemedi. Lütfen tekrar deneyin." };
  }

  revalidatePath("/admin/performance-tests");
  redirect(`/admin/performance-tests/${session.id}`);
}

export async function setPerformanceTestPublished(id: string, published: boolean) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from("performance_test_sessions")
    .update({ is_published: published })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw new Error("Yayın durumu değiştirilemedi.");
  revalidatePath("/admin/performance-tests", "layout");
}

export async function deletePerformanceTest(id: string) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.from("performance_test_sessions").delete().eq("id", id);
  if (error) throw new Error("Test silinemedi.");
  revalidatePath("/admin/performance-tests");
  redirect("/admin/performance-tests");
}
