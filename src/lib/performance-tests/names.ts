// İsim karşılaştırma: Akademi Pro'daki normalize_name ile aynı mantık.

const TURKISH: Record<string, string> = {
  ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c", â: "a", î: "i", û: "u",
};

export function normalizeName(value: string): string {
  return value
    .toLocaleLowerCase("tr-TR")
    .replace(/[ışğüöçâîû]/g, (char) => TURKISH[char])
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

export type NameMatch = { studentId: string; kind: "exact" | "similar" } | null;

/**
 * Dosyadaki ismi öğrenci listesinde arar. Tek bir aday yoksa null döner: aynı
 * isimli iki çocukta seçim yöneticiye bırakılır, tahmin yapılmaz.
 */
export function matchStudent(
  name: string,
  students: readonly { id: string; fullName: string }[],
): NameMatch {
  const target = normalizeName(name);
  if (!target) return null;
  const sorted = (value: string) => value.split(" ").sort().join(" ");
  const pool = students.map((student) => ({ id: student.id, name: normalizeName(student.fullName) }));

  const exact = pool.filter((item) => item.name === target);
  if (exact.length > 0) return exact.length === 1 ? { studentId: exact[0].id, kind: "exact" } : null;

  const targetTokens = target.split(" ");
  const similar = pool.filter((item) => {
    // "YILMAZ Ali" / "Ali Yılmaz"
    if (sorted(item.name) === sorted(target)) return true;
    if (distance(item.name, target) <= 2 && target.length >= 8) return true;
    // İkinci isim yazılmamış: "Ali Yılmaz" / "Ali Kerem Yılmaz"
    const tokens = item.name.split(" ");
    const [short, long] = tokens.length < targetTokens.length ? [tokens, targetTokens] : [targetTokens, tokens];
    return short.length >= 2 && short.length < long.length && short.every((token) => long.includes(token));
  });
  return similar.length === 1 ? { studentId: similar[0].id, kind: "similar" } : null;
}
