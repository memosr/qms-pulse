import type { Dict, Lang } from "@/lib/i18n";
import type { FactoryStats } from "@/hooks/useFactoryStats";
import { EXPLORER_URL } from "@/lib/chain";
import { FACTORY_ADDRESS } from "@/lib/factory";
import { formatInt } from "@/lib/format";
import { focusRing } from "@/lib/ui";

// "3 wallets created 5 tokens" / "3 cüzdan 5 token oluşturdu"
function statsText({ tokens, wallets }: FactoryStats, t: Dict, lang: Lang): string {
  const count = (n: bigint, one: string, many: string) => `${formatInt(Number(n), lang)} ${n === BigInt(1) ? one : many}`;
  return t.factoryStats
    .replace("{wallets}", count(wallets, t.walletOne, t.walletMany))
    .replace("{tokens}", count(tokens, t.tokenOne, t.tokenMany));
}

export default function FactoryStatsLine({ stats, t, lang }: { stats: FactoryStats | null; t: Dict; lang: Lang }) {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {stats && <span className="font-medium text-cyan-300">{statsText(stats, t, lang)}</span>}
      <a
        href={`${EXPLORER_URL}/address/${FACTORY_ADDRESS}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`text-slate-400 hover:text-slate-200 hover:underline ${focusRing}`}
      >
        {t.factoryLink} ↗
      </a>
    </p>
  );
}
