import type { Dict, Lang } from "@/lib/i18n";
import type { QuboState } from "@/lib/blockPage";
import { fill, formatInt } from "@/lib/format";
import RetryButton from "@/components/block/RetryButton";
import SolutionGrid from "@/components/block/SolutionGrid";

type Props = { state: QuboState; t: Dict; lang: Lang };

function Notice({ state, t }: { state: Exclude<QuboState, { kind: "ok" }>; t: Dict }) {
  if (state.kind === "rateLimited") {
    return (
      <div role="status" className="rounded-lg border border-amber-700 bg-amber-950/50 p-3 text-sm text-amber-200">
        <p>{t.rateLimited}</p>
        <RetryButton label={t.retry} />
      </div>
    );
  }
  return (
    <p role="status" className="text-sm text-slate-400">
      {t.quboPending}
    </p>
  );
}

export default function QuboSection({ state, t, lang }: Props) {
  const qubo = state.kind === "ok" ? state.qubo : null;
  const total = qubo ? formatInt(qubo.problemSize, lang) : "";
  const ones = qubo ? formatInt([...qubo.solution].filter((b) => b === "1").length, lang) : "";

  return (
    <section aria-labelledby="qubo-heading" className="rounded-xl border border-slate-800 bg-slate-900 p-4 sm:p-5">
      <h2 id="qubo-heading" className="font-semibold">
        {t.quboTitle}
      </h2>
      <p className="mt-2 text-sm text-slate-300">{t.quboExplain}</p>

      <div className="mt-4">
        {qubo ? (
          <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
            <dl className="min-w-0 space-y-3 text-sm">
              <div>
                <dt className="text-slate-400">{t.quboObjective}</dt>
                <dd className="break-all font-mono">{qubo.objectiveValue}</dd>
              </div>
              <div>
                <dt className="text-slate-400">{t.quboSize}</dt>
                <dd>
                  {total} {t.quboVariables}
                </dd>
              </div>
              <div>
                <dt className="text-slate-400">{t.quboInstanceHash}</dt>
                <dd className="break-all font-mono text-xs">{qubo.instanceHash}</dd>
              </div>
            </dl>
            <figure className="min-w-0">
              <SolutionGrid bits={qubo.solution} label={fill(t.quboGridLabel, { ones, total })} />
              <figcaption className="mt-2 text-xs text-slate-400">
                <span className="font-medium text-slate-200">{fill(t.quboOnes, { ones, total })}.</span>{" "}
                {t.quboGridCaption}
              </figcaption>
            </figure>
          </div>
        ) : (
          <Notice state={state as Exclude<QuboState, { kind: "ok" }>} t={t} />
        )}
      </div>

      <ul className="mt-4 space-y-1 border-t border-slate-800 pt-3 text-xs text-slate-400">
        <li>{t.quboNotComparable}</li>
        <li>{t.quboNotVerified}</li>
      </ul>
    </section>
  );
}
