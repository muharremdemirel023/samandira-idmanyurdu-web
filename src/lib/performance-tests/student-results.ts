import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { TestColumn } from "@/lib/performance-tests/types";
import { normalizeName } from "@/lib/performance-tests/names";

export type StudentTestResult = {
  key: string;
  name: string;
  unit: string;
  value: number;
  /** Aynı testin bir önceki ölçümü. */
  previous: number | null;
  trend: "better" | "worse" | "same" | null;
};

export type StudentTestSession = {
  id: string;
  title: string;
  testDate: string;
  provider: string | null;
  note: string | null;
  results: StudentTestResult[];
};

type EntryRow = {
  results: Record<string, number>;
  note: string | null;
  performance_test_sessions: {
    id: string;
    title: string;
    test_date: string;
    provider: string | null;
    columns: TestColumn[];
  };
};

/**
 * Bir öğrencinin yayınlanmış test sonuçları, yeniden eskiye. Çağıran, öğrenci
 * kimliğini yalnızca velinin Akademi Pro oturumuyla dönen listeden seçmelidir:
 * bu sorgu service role ile çalışır, yetkiyi kendisi denetlemez.
 * Sonuçlar okunamazsa null döner.
 */
export async function fetchStudentTestSessions(
  verifiedStudentId: string,
): Promise<StudentTestSession[] | null> {
  try {
    const { data, error } = await createServiceRoleClient()
      .from("performance_test_entries")
      .select("results,note,performance_test_sessions!inner(id,title,test_date,provider,columns)")
      .eq("akademi_student_id", verifiedStudentId)
      .eq("performance_test_sessions.is_published", true);
    if (error) throw error;

    const oldestFirst = (data as unknown as EntryRow[]).sort((a, b) =>
      a.performance_test_sessions.test_date.localeCompare(b.performance_test_sessions.test_date),
    );
    const last = new Map<string, number>();

    return oldestFirst
      .map(({ results, note, performance_test_sessions: session }) => ({
        id: session.id,
        title: session.title,
        testDate: session.test_date,
        provider: session.provider,
        note,
        results: session.columns.flatMap((column): StudentTestResult[] => {
          const value = results[column.key];
          if (typeof value !== "number") return [];
          const identity = `${normalizeName(column.name)}|${column.unit}`;
          const previous = last.get(identity) ?? null;
          last.set(identity, value);
          const improved = column.direction === "lower" ? value < (previous ?? 0) : value > (previous ?? 0);
          return [
            {
              key: column.key,
              name: column.name,
              unit: column.unit,
              value,
              previous,
              trend:
                previous === null || column.direction === "none"
                  ? null
                  : value === previous
                    ? "same"
                    : improved
                      ? "better"
                      : "worse",
            },
          ];
        }),
      }))
      .reverse();
  } catch (error) {
    console.error("Performans testi sonuçları okunamadı.", error);
    return null;
  }
}
