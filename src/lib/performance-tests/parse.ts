import { normalizeName } from "@/lib/performance-tests/names";
import type { TestDirection } from "@/lib/performance-tests/types";

// Firmadan gelen tabloyu çözer: başlık satırını, isim sütununu ve ölçüm
// sütunlarını bulur. Yaptığı her tahmin yönetici ekranında değiştirilebilir.

export type Cell = string | number | boolean | Date | null | undefined;

export type ParsedColumn = {
  index: number;
  name: string;
  unit: string;
  direction: TestDirection;
  /** Dolu olduğu hâlde sayı olarak okunamayan hücre sayısı. */
  unreadable: number;
};

export type ParsedRow = {
  name: string;
  values: Record<number, number>;
  note: string | null;
};

export type ParsedTable = { columns: ParsedColumn[]; rows: ParsedRow[] };

const cellText = (cell: Cell) =>
  cell === null || cell === undefined || cell instanceof Date ? "" : String(cell).trim();

/** Excel'den kopyalanan (sekme) ya da CSV (; veya ,) metni satır ve hücrelere böler. */
export function parseDelimited(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/).find((line) => line.trim()) ?? "";
  const delimiter = ["\t", ";", ","].reduce((best, candidate) =>
    firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best,
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };

  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === delimiter) endCell();
    else if (char === "\n") endRow();
    else if (char !== "\r") cell += char;
  }
  endRow();
  return rows;
}

/** "5,42", "5.42 sn", "1:23,4" -> sayı; okunamıyorsa null. */
export function parseMeasurement(cell: Cell): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) ? cell : null;
  const text = cellText(cell);

  const time = text.match(/^(\d{1,2}):([0-5]\d(?:[.,]\d+)?)$/);
  if (time) return Number(time[1]) * 60 + Number(time[2].replace(",", "."));

  const match = text.match(/^(-?\d[\d.,]*)\s*(?:[a-zA-Zçğıöşü%/²]+\.?)?$/);
  if (!match) return null;
  let digits = match[1];
  if (digits.includes(".") && digits.includes(",")) {
    // İkisi birden varsa sondaki ondalık ayracıdır: 1.250,5 / 1,250.5
    digits =
      digits.lastIndexOf(",") > digits.lastIndexOf(".")
        ? digits.replace(/\./g, "").replace(",", ".")
        : digits.replace(/,/g, "");
  } else digits = digits.replace(",", ".");
  const value = Number(digits);
  return Number.isFinite(value) ? value : null;
}

const UNIT_ALIASES: Record<string, string> = {
  sn: "sn", s: "sn", sec: "sn", saniye: "sn", second: "sn", seconds: "sn",
  ms: "ms", msn: "ms", milisaniye: "ms",
  cm: "cm", santim: "cm", santimetre: "cm",
  m: "m", mt: "m", metre: "m", meter: "m",
  "km/h": "km/sa", "km/s": "km/sa", "km/sa": "km/sa", kmh: "km/sa",
  kg: "kg", kilogram: "kg",
  adet: "adet", tekrar: "adet", rep: "adet", reps: "adet",
  puan: "puan", skor: "puan", "%": "%", yuzde: "%",
};

/** "30m Sprint (sn)" -> { name: "30m Sprint", unit: "sn" } */
export function splitHeader(header: string): { name: string; unit: string } {
  const clean = header.replace(/\s+/g, " ").trim();
  const match = clean.match(/^(.*?)\s*[([/-]\s*([^()[\]]+?)\s*[)\]]?$/);
  if (match && match[1]) {
    const unit = UNIT_ALIASES[match[2].toLocaleLowerCase("tr-TR").replace(/[üı]/g, (c) => (c === "ü" ? "u" : "i"))];
    if (unit) return { name: match[1].trim(), unit };
  }

  const key = normalizeName(clean);
  if (/\b(boy|bel|kulac|cevre)/.test(key)) return { name: clean, unit: "cm" };
  if (/\b(kilo|agirlik|vucut agirligi)\b/.test(key)) return { name: clean, unit: "kg" };
  if (/\byag\b/.test(key)) return { name: clean, unit: "%" };
  if (/sicrama|atlama|esneklik|otur|jump/.test(key)) return { name: clean, unit: "cm" };
  if (/sprint|illinois|ceviklik|kosu|agility|t test|slalom/.test(key)) return { name: clean, unit: "sn" };
  if (/yo yo|yoyo|cooper|mekik kosusu/.test(key)) return { name: clean, unit: "m" };
  return { name: clean, unit: "" };
}

export function guessDirection(name: string, unit: string): TestDirection {
  const key = normalizeName(name);
  if (/kavrama|pence|kuvvet/.test(key)) return "higher";
  if (/\b(boy|kilo|agirlik|yag|bmi|vki|bki|bel|kulac|cevre|nabiz|kitle)/.test(key)) return "none";
  if (/plank|denge|asilma|dayaniklilik/.test(key)) return "higher";
  if (unit === "sn" || unit === "ms") return "lower";
  return unit === "kg" ? "none" : "higher";
}

const FULL_NAME = /^(ad(i)? soyad(i)?|adi ve soyadi|ad ve soyad|isim soyisim|isim|ogrenci( adi( soyadi)?)?|oyuncu( adi( soyadi)?)?|sporcu( adi( soyadi)?)?|name|player|athlete)$/;
const FIRST_NAME = /^(ad|adi)$/;
const LAST_NAME = /^(soyad|soyadi|soyisim)$/;
const NOTE = /^(not|notlar|yorum|aciklama|degerlendirme|genel degerlendirme|gorus|antrenor notu)/;
// Ölçüm olmayan ve portala taşınmaması gereken sütunlar.
const IGNORED =
  /^(no|sira( no)?|numara|kod|id|tc.*|yas( grubu)?|grup|takim|kategori|dogum.*|tarih|test tarihi|cinsiyet|tel.*|veli.*|anne.*|baba.*|mevki.*|pozisyon|forma.*|ayak|siralama|derece)$/;

export function analyzeTable(table: readonly (readonly Cell[])[]): ParsedTable | null {
  const keysOf = (row: readonly Cell[]) => row.map((cell) => normalizeName(cellText(cell)));
  const headerIndex = table.slice(0, 20).findIndex((row) => {
    const keys = keysOf(row);
    return (
      keys.filter(Boolean).length >= 2 &&
      (keys.some((key) => FULL_NAME.test(key)) ||
        (keys.some((key) => FIRST_NAME.test(key)) && keys.some((key) => LAST_NAME.test(key))))
    );
  });
  if (headerIndex < 0) return null;

  const header = table[headerIndex];
  const keys = keysOf(header);
  const lastName = keys.findIndex((key) => LAST_NAME.test(key));
  const firstName = keys.findIndex((key) => FIRST_NAME.test(key));
  const nameColumns =
    firstName >= 0 && lastName >= 0
      ? [firstName, lastName]
      : [keys.findIndex((key) => FULL_NAME.test(key))];
  const noteColumn = keys.findIndex((key) => NOTE.test(key));

  const body = table
    .slice(headerIndex + 1)
    .map((cells) => ({
      cells,
      name: nameColumns.map((column) => cellText(cells[column])).filter(Boolean).join(" "),
    }))
    // Ortalama/toplam satırları ve boş satırlar öğrenci değildir.
    .filter(
      (row) =>
        /[a-z]/.test(normalizeName(row.name)) &&
        !/^(ortalama|toplam|genel ortalama|en iyi|minimum|maksimum|min|max|average)$/.test(normalizeName(row.name)),
    );

  const columns: ParsedColumn[] = [];
  keys.forEach((key, index) => {
    if (!key || nameColumns.includes(index) || index === noteColumn || IGNORED.test(key)) return;
    const filled = body.filter((row) => !/^[-–—]?$/.test(cellText(row.cells[index])));
    const readable = filled.filter((row) => parseMeasurement(row.cells[index]) !== null).length;
    if (readable === 0) return;
    const { name, unit } = splitHeader(cellText(header[index]));
    columns.push({
      index,
      name,
      unit,
      direction: guessDirection(name, unit),
      unreadable: filled.length - readable,
    });
  });

  const rows = body.map(({ cells, name }) => {
    const values: Record<number, number> = {};
    for (const column of columns) {
      const value = parseMeasurement(cells[column.index]);
      if (value !== null) values[column.index] = value;
    }
    return { name, values, note: noteColumn >= 0 ? cellText(cells[noteColumn]) || null : null };
  });

  return columns.length > 0 && rows.length > 0 ? { columns, rows } : null;
}
