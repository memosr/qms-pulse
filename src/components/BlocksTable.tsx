import type { Dict, Lang } from "@/lib/i18n";
import type { PulseBlock } from "@/lib/qms";
import Link from "next/link";
import { focusRing } from "@/lib/ui";
import { formatAge, formatCompact, formatInt, formatSci } from "@/lib/format";

type Props = { blocks: PulseBlock[]; now: number; t: Dict; lang: Lang };

export default function BlocksTable({ blocks, now, t, lang }: Props) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full whitespace-nowrap text-sm">
        <thead className="text-left text-slate-400">
          <tr>
            <th scope="col" className="py-2 pr-4">{t.block}</th>
            <th scope="col" className="pr-4">{t.age}</th>
            <th scope="col" className="pr-4">{t.difficulty}</th>
            <th scope="col" className="pr-4">{t.objective}</th>
            <th scope="col" className="pr-4">{t.txs}</th>
            <th scope="col">{t.status}</th>
          </tr>
        </thead>
        <tbody>
          {blocks.map((b) => {
            const isFinal = b.finality === "finalized";
            return (
              <tr key={b.height} className="border-t border-slate-800">
                <td className="py-2 pr-4">
                  {/* prefetch kapalı: tablo görününce veya üzerine gelince blok sayfaları sunucuda çekilmez */}
                  <Link href={`/block/${b.height}`} prefetch={false} className={`text-cyan-400 hover:underline ${focusRing}`}>
                    #{formatInt(b.height, lang)}
                  </Link>
                </td>
                <td className="pr-4">{now ? formatAge((now - Date.parse(b.timestamp)) / 1000, t) : "-"}</td>
                <td className="pr-4" title={b.difficulty ?? undefined}>
                  {b.difficulty ? formatCompact(b.difficulty, lang) : "-"}
                </td>
                <td className="pr-4 font-mono">{formatSci(b.qubo?.objectiveValue)}</td>
                <td className="pr-4">{b.txCount}</td>
                <td>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      isFinal ? "bg-emerald-900 text-emerald-300" : "bg-amber-900 text-amber-300"
                    }`}
                  >
                    {isFinal ? t.finalizedLabel : t.pending}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
