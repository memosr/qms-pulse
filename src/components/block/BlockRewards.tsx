import type { Dict, Lang } from "@/lib/i18n";
import type { RewardBreakdown } from "@/lib/qms";
import { formatQms } from "@/lib/format";

type Props = { rewards: RewardBreakdown | null; isFinal: boolean; t: Dict; lang: Lang };

// Explorer'ın verdiği dört alan ayrı satırlarda gösterilir; toplanmaz
export default function BlockRewards({ rewards, isFinal, t, lang }: Props) {
  const rows: [string, string][] = rewards
    ? [
        [t.rewardMiner, rewards.miner],
        [t.rewardBurnt, rewards.burnt],
        [t.rewardFinalization, rewards.finalization],
        [t.rewardFinalizationProof, rewards.finalizationProof],
      ]
    : [];
  const finalizationPending = rewards !== null && !isFinal && rewards.finalization === "0";

  return (
    <section aria-labelledby="rewards-heading" className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <h2 id="rewards-heading" className="font-semibold">
        {t.rewardsTitle}
      </h2>
      {rewards ? (
        <dl className="mt-3 divide-y divide-slate-800 text-sm">
          {rows.map(([label, wei]) => (
            <div key={label} className="flex items-baseline justify-between gap-4 py-2">
              <dt className="text-slate-400">{label}</dt>
              <dd className="text-right font-mono">{formatQms(BigInt(wei), lang)} QMS</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-2 text-sm text-slate-400">{t.rewardsUnavailable}</p>
      )}
      {finalizationPending && <p className="mt-2 text-xs text-amber-300">{t.rewardFinalizationPending}</p>}
    </section>
  );
}
