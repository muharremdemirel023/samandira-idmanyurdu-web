/** Hangi sonuç daha iyi: süre testlerinde küçük, mesafede büyük; boy/kiloda hiçbiri. */
export type TestDirection = "lower" | "higher" | "none";

export type TestColumn = {
  key: string;
  name: string;
  unit: string;
  direction: TestDirection;
};

export const TEST_UNITS = ["", "sn", "ms", "cm", "m", "km/sa", "kg", "adet", "puan", "%"] as const;

export const DIRECTION_LABELS: Record<TestDirection, string> = {
  lower: "Küçük olan iyi",
  higher: "Büyük olan iyi",
  none: "İyi/kötü yok",
};

export const MAX_COLUMNS = 40;
export const MAX_ENTRIES = 1000;
