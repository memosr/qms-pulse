import { formatEther } from "viem";
import type { Dict, Lang } from "@/lib/i18n";

const LOCALES: Record<Lang, string> = { en: "en-US", tr: "tr-TR" };

export const formatInt = (n: number, lang: Lang): string => n.toLocaleString(LOCALES[lang]);

// "{height}" gibi yer tutucuları doldurur
export const fill = (template: string, vars: Record<string, string>): string =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);

// Sunucu ve tarayıcı aynı metni üretsin diye saat dilimi UTC'ye sabitlenir (hydration uyuşmazlığı olmaz)
export const formatUtc = (iso: string, lang: Lang): string =>
  `${new Intl.DateTimeFormat(LOCALES[lang], { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" }).format(new Date(iso))} UTC`;

// Explorer'dan metin olarak gelen tam sayıyı tam haliyle biçimlendirir (TR 7.466, EN 7,466).
// Kısa biçim TR'de "7,47 B" gibi yanlış okunabilen sonuçlar veriyordu.
export const formatIntString = (value: string, lang: Lang): string => BigInt(value).toLocaleString(LOCALES[lang]);

// QUBO sonucu ~10^21 büyüklüğünde; gösterimde 3 anlamlı basamak yeterli
export const formatSci = (value?: string | bigint | null): string =>
  value === undefined || value === null ? "-" : Number(value).toExponential(3);

export const formatDecimal = (n: number, lang: Lang, digits = 1): string =>
  new Intl.NumberFormat(LOCALES[lang], { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);

// TR'de yüzde işareti başa gelir (%95); Intl bunu kendisi halleder
export const formatPct = (ratio: number, lang: Lang): string =>
  new Intl.NumberFormat(LOCALES[lang], { style: "percent", maximumFractionDigits: 0 }).format(ratio);

// Soğuk başlangıçta QUBO verisi kademeli gelir; hepsi gelene kadar "16/40" gibi ilerleme döner
export function formatQuboProgress(blocks: { qubo?: unknown }[], t: Dict): string | null {
  const loaded = blocks.filter((b) => b.qubo).length;
  return blocks.length && loaded < blocks.length ? `${t.quboLoading}: ${loaded}/${blocks.length}` : null;
}

const QMS_DIGITS = 4;
const QMS_MIN_SHOWN = 10 ** -QMS_DIGITS;

export function formatQms(wei: bigint, lang: Lang): string {
  const fmt = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: QMS_DIGITS });
  const value = Number(formatEther(wei));
  // Gas maliyeti çoğu zaman 0,0001'in altında; "0" yerine "<0,0001" göster
  return value > 0 && value < QMS_MIN_SHOWN ? `<${fmt.format(QMS_MIN_SHOWN)}` : fmt.format(value);
}

// 2 dakikanın altında saniye: "1 dk önce" yazınca sayfa donmuş gibi görünüyordu
const AGE_SECONDS_UNTIL = 120;

export function formatAge(seconds: number, t: Dict): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < AGE_SECONDS_UNTIL) return `${s} ${t.ageSeconds}`;
  if (s < 3600) return `${Math.floor(s / 60)} ${t.ageMinutes}`;
  return `${Math.floor(s / 3600)} ${t.ageHours}`;
}

// Number'a çevirmeden, BigInt ile hassas karşılaştırma
export function minBigInt(values: string[]): bigint | null {
  return values.reduce<bigint | null>((min, v) => {
    const b = BigInt(v);
    return min === null || b < min ? b : min;
  }, null);
}
