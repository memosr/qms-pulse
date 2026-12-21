import type { Dict, Lang } from "@/lib/i18n";
import type { FinalityStatus } from "@/hooks/useFinality";
import { EXPLORER_URL } from "@/lib/chain";
import { formatInt } from "@/lib/format";
import { focusRing } from "@/lib/ui";

type Props = { block: bigint; status: FinalityStatus; t: Dict; lang: Lang };

const Dot = ({ className }: { className: string }) => (
  <span aria-hidden className={className}>
    ●
  </span>
);

// Deploy sonrası iki adım: bloğa dahil edildi, ardından kesinleşti
export default function FinalitySteps({ block, status, t, lang }: Props) {
  return (
    <ol aria-live="polite" className="mt-3 space-y-1 text-sm">
      <li className="flex flex-wrap items-center gap-x-2">
        <Dot className="text-emerald-400" />
        <span>{t.stepIncluded}</span>
        <a
          href={`${EXPLORER_URL}/block/${block}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`font-mono text-cyan-400 hover:underline ${focusRing}`}
        >
          #{formatInt(Number(block), lang)}
        </a>
      </li>
      <li className="flex items-start gap-x-2">
        {status === "finalized" ? (
          <>
            <Dot className="text-emerald-400" />
            <span className="font-semibold text-emerald-300">{t.stepFinalized}</span>
          </>
        ) : status === "timeout" ? (
          <>
            <Dot className="text-amber-400" />
            <span className="text-amber-300">{t.finalityTimeout}</span>
          </>
        ) : (
          <>
            <Dot className="animate-pulse text-slate-500" />
            <span className="text-slate-300">{t.stepFinalizing}</span>
          </>
        )}
      </li>
    </ol>
  );
}
