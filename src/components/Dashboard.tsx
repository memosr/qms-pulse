"use client";

import { useState, type KeyboardEvent } from "react";
import { dict, type Dict, type Lang } from "@/lib/i18n";
import type { PulseBlock } from "@/lib/qms";
import { EXPLORER_URL, FAUCET_URL, GITHUB_URL } from "@/lib/chain";
import { focusRing } from "@/lib/ui";
import {
  formatCompact,
  formatDecimal,
  formatInt,
  formatPct,
  formatQuboProgress,
  formatSci,
  minBigInt,
} from "@/lib/format";
import { useLang } from "@/hooks/useLang";
import { usePulse } from "@/hooks/usePulse";
import BlocksTable from "@/components/BlocksTable";
import Charts from "@/components/Charts";
import DeployToken from "@/components/DeployToken";

const TABS = ["overview", "charts", "deploy"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, keyof Dict> = { overview: "tabOverview", charts: "tabCharts", deploy: "tabDeploy" };
const LANGS: Lang[] = ["en", "tr"];

type Stat = { label: string; value: string; title?: string; sub?: string };

// Son blok ile listedeki en yeni "finalized" blok arasındaki fark. Ek istek gerekmez:
// QMS'te fark ~2 blok, liste 40 blok. Listede hiç kesinleşmiş blok yoksa alt sınır gösterilir.
function finalityLagStat(blocks: PulseBlock[], t: Dict, lang: Lang): Stat {
  const base = { label: t.finalityLag, title: t.finalityLagHint };
  const tip = blocks[0];
  if (!tip) return { ...base, value: "-" };
  const unit = (n: number) => (n === 1 ? t.blockOne : t.blockMany);
  const finalized = blocks.find((b) => b.finality === "finalized");
  if (!finalized) return { ...base, value: `> ${formatInt(blocks.length, lang)} ${t.blockMany}` };
  const lagBlocks = tip.height - finalized.height;
  const lagSeconds = Math.max(0, Math.round((Date.parse(tip.timestamp) - Date.parse(finalized.timestamp)) / 1000));
  return {
    ...base,
    value: `${formatInt(lagBlocks, lang)} ${unit(lagBlocks)}`,
    sub: `${formatInt(lagSeconds, lang)} ${t.secondsUnit}`,
  };
}

function buildStats(blocks: PulseBlock[], t: Dict, lang: Lang): Stat[] {
  const newest = blocks[0];
  const oldest = blocks[blocks.length - 1];
  const avgBlockTime =
    blocks.length > 1 ? (Date.parse(newest.timestamp) - Date.parse(oldest.timestamp)) / (blocks.length - 1) / 1000 : 0;
  const finalizedShare = blocks.length ? blocks.filter((b) => b.finality === "finalized").length / blocks.length : 0;
  const best = minBigInt(blocks.flatMap((b) => (b.qubo ? [b.qubo.objectiveValue] : [])));
  const difficulty = blocks.find((b) => b.difficulty)?.difficulty ?? null;

  return [
    { label: t.latestBlock, value: newest ? `#${formatInt(newest.height, lang)}` : "-" },
    { label: t.avgBlockTime, value: avgBlockTime ? `${formatDecimal(avgBlockTime, lang)} ${t.secondsUnit}` : "-" },
    {
      label: t.difficulty,
      value: difficulty ? formatCompact(difficulty, lang) : "-",
      title: difficulty ?? undefined,
    },
    { label: t.finalized, value: blocks.length ? formatPct(finalizedShare, lang) : "-" },
    finalityLagStat(blocks, t, lang),
    {
      label: t.bestObjective,
      value: formatSci(best),
      title: best?.toString(),
      sub: formatQuboProgress(blocks, t) ?? t.objectiveNotComparable,
    },
  ];
}

export default function Dashboard() {
  const [lang, setLang] = useLang();
  const [tab, setTab] = useState<Tab>("overview");
  const { blocks, hasError, now } = usePulse();
  const t = dict[lang];
  const stats = buildStats(blocks, t, lang);

  // WAI-ARIA sekme deseni: ok tuşları, Home ve End ile sekmeler arasında gezinme
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.indexOf(tab);
    const next =
      e.key === "ArrowRight" ? TABS[(i + 1) % TABS.length]
      : e.key === "ArrowLeft" ? TABS[(i - 1 + TABS.length) % TABS.length]
      : e.key === "Home" ? TABS[0]
      : e.key === "End" ? TABS[TABS.length - 1]
      : null;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  const footerLinks = [
    { href: FAUCET_URL, label: t.footerFaucet },
    { href: EXPLORER_URL, label: t.footerExplorer },
    { href: GITHUB_URL, label: "GitHub" },
  ];

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold sm:text-3xl">
              QMS <span className="text-cyan-400">Pulse</span>
            </h1>
            <p className="mt-1 text-sm text-slate-400 sm:text-base">{t.subtitle}</p>
          </div>
          <div role="group" aria-label={t.languageLabel} className="flex shrink-0 rounded-lg border border-slate-700 p-1 text-sm">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={lang === l}
                onClick={() => setLang(l)}
                className={`rounded-md px-3 py-1 ${focusRing} ${lang === l ? "bg-cyan-500 text-slate-950" : "text-slate-300 hover:text-white"}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        <div role="tablist" aria-label={t.tabsLabel} onKeyDown={onTabKey} className="mb-6 flex gap-1 border-b border-slate-800 sm:gap-2">
          {TABS.map((id) => (
            <button
              key={id}
              id={`tab-${id}`}
              type="button"
              role="tab"
              aria-selected={tab === id}
              aria-controls={`panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => setTab(id)}
              className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium sm:px-4 ${focusRing} ${
                tab === id ? "border-cyan-400 text-cyan-300" : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {t[TAB_LABEL[id]]}
            </button>
          ))}
        </div>

        {hasError && (
          <p role="alert" className="mb-4 rounded-lg bg-red-950 p-3 text-red-300">
            {t.error}
          </p>
        )}
        {!blocks.length && !hasError && tab !== "deploy" && (
          <p role="status" className="text-slate-400">
            {t.loading}
          </p>
        )}

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
          {tab === "overview" && (
            <>
              <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
                {stats.map((s) => (
                  <div key={s.label} className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-4">
                    <p className="text-xs text-slate-400">{s.label}</p>
                    <p className="mt-2 truncate text-lg font-semibold sm:text-xl" title={s.title ?? s.value}>
                      {s.value}
                    </p>
                    {s.sub && (
                      <p className="truncate text-xs text-slate-400" title={s.sub}>
                        {s.sub}
                      </p>
                    )}
                  </div>
                ))}
              </section>

              <section className="mt-6 rounded-xl border border-cyan-900 bg-cyan-950/40 p-5">
                <h2 className="font-semibold text-cyan-300">{t.whatTitle}</h2>
                <p className="mt-2 text-sm text-slate-300">{t.whatBody}</p>
              </section>

              <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4">
                <h2 className="mb-3 font-semibold">{t.recentBlocks}</h2>
                <BlocksTable blocks={blocks} now={now} t={t} lang={lang} />
              </section>
            </>
          )}

          {tab === "charts" && <Charts blocks={blocks} t={t} lang={lang} />}

          {tab === "deploy" && <DeployToken t={t} lang={lang} />}
        </div>

        <footer className="mt-8 space-y-2 text-center text-xs text-slate-400">
          <p>{t.footer}</p>
          <p className="flex flex-wrap justify-center gap-x-2">
            {footerLinks.map((link, i) => (
              <span key={link.href}>
                {i > 0 && <span aria-hidden>· </span>}
                <a href={link.href} target="_blank" rel="noopener noreferrer" className={`hover:text-slate-200 hover:underline ${focusRing}`}>
                  {link.label}
                </a>
              </span>
            ))}
          </p>
        </footer>
      </div>
    </main>
  );
}
