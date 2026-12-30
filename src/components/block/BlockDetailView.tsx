"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { dict, type Dict, type Lang } from "@/lib/i18n";
import type { BlockPageState } from "@/lib/blockPage";
import type { BlockDetail } from "@/lib/qms";
import { EXPLORER_URL } from "@/lib/chain";
import { fill, formatCompact, formatInt, formatUtc } from "@/lib/format";
import { focusRing } from "@/lib/ui";
import { useLang } from "@/hooks/useLang";
import LangSwitch from "@/components/LangSwitch";
import BlockRewards from "@/components/block/BlockRewards";
import QuboSection from "@/components/block/QuboSection";
import RetryButton from "@/components/block/RetryButton";

const navBtn = `rounded-lg border border-slate-700 px-3 py-2 text-sm ${focusRing}`;

function Shell({ t, lang, setLang, children }: { t: Dict; lang: Lang; setLang: (l: Lang) => void; children: ReactNode }) {
  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:py-10">
        <header className="mb-6 flex items-center justify-between gap-4">
          <Link href="/" className={`min-w-0 text-sm text-slate-300 hover:text-white ${focusRing}`}>
            <span aria-hidden>← </span>
            {t.backToDashboard}
          </Link>
          <LangSwitch lang={lang} setLang={setLang} label={t.languageLabel} />
        </header>
        {children}
      </div>
    </main>
  );
}

// Önceki/sonraki: prefetch kapalı ve nofollow, böylece botlar ve görünürlük zinciri takip etmez
function BlockNav({ height, latest, t }: { height: number; latest: number | null; t: Dict }) {
  const hasNext = latest === null || height < latest;
  const link = (h: number, label: string, arrow: "prev" | "next") => (
    <Link href={`/block/${h}`} prefetch={false} rel="nofollow" className={`${navBtn} hover:bg-slate-800`}>
      {arrow === "prev" && <span aria-hidden>← </span>}
      {label}
      {arrow === "next" && <span aria-hidden> →</span>}
    </Link>
  );
  const disabled = (label: string) => (
    <span aria-disabled="true" className={`${navBtn} cursor-not-allowed opacity-40`}>
      {label}
    </span>
  );
  return (
    <nav aria-label={t.blockNav} className="mt-6 flex flex-wrap justify-between gap-2">
      {height > 0 ? link(height - 1, t.prevBlock, "prev") : disabled(t.prevBlock)}
      {hasNext ? link(height + 1, t.nextBlock, "next") : disabled(t.nextBlock)}
    </nav>
  );
}

function Message({ children, tone = "info" }: { children: ReactNode; tone?: "info" | "warn" }) {
  const cls = tone === "warn" ? "border-amber-700 bg-amber-950/50 text-amber-200" : "border-slate-800 bg-slate-900 text-slate-300";
  return (
    <div role="status" className={`rounded-xl border p-4 text-sm ${cls}`}>
      {children}
    </div>
  );
}

function Summary({ block, t, lang }: { block: BlockDetail; t: Dict; lang: Lang }) {
  const isFinal = block.finality === "finalized";
  const items: [string, ReactNode][] = [
    [t.blockTime, formatUtc(block.timestamp, lang)],
    [
      t.difficulty,
      block.difficulty ? (
        <span title={block.difficulty}>{formatCompact(block.difficulty, lang)}</span>
      ) : (
        <span className="font-normal text-slate-400">{t.notReady}</span>
      ),
    ],
    [
      t.blockFinality,
      <span key="f" className={`rounded-full px-2 py-0.5 text-xs ${isFinal ? "bg-emerald-900 text-emerald-300" : "bg-amber-900 text-amber-300"}`}>
        {isFinal ? t.finalizedLabel : t.pending}
      </span>,
    ],
    [t.blockTxCount, formatInt(block.txCount, lang)],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-4">
          <dt className="text-xs text-slate-400">{label}</dt>
          <dd className="mt-2 text-sm font-semibold break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Body({ state, t, lang }: { state: BlockPageState; t: Dict; lang: Lang }) {
  switch (state.kind) {
    case "invalid":
      return <Message tone="warn">{t.blockInvalid}</Message>;
    case "future":
      return (
        <Message tone="warn">
          <p>{fill(t.blockFuture, { height: formatInt(state.height, lang), latest: formatInt(state.latest, lang) })}</p>
          <Link href={`/block/${state.latest}`} prefetch={false} rel="nofollow" className={`mt-2 inline-block text-cyan-400 hover:underline ${focusRing}`}>
            {t.goLatest}
          </Link>
        </Message>
      );
    case "notFound":
      return <Message tone="warn">{fill(t.blockNotFound, { height: formatInt(state.height, lang) })}</Message>;
    case "rateLimited":
    case "error":
      return (
        <Message tone="warn">
          <p>{state.kind === "rateLimited" ? t.rateLimited : fill(t.blockError, { height: formatInt(state.height, lang) })}</p>
          <RetryButton label={t.retry} />
        </Message>
      );
    case "ok":
      return (
        <div className="space-y-6">
          <Summary block={state.block} t={t} lang={lang} />
          <BlockRewards rewards={state.block.rewards} isFinal={state.block.finality === "finalized"} t={t} lang={lang} />
          <QuboSection state={state.qubo} t={t} lang={lang} />
        </div>
      );
  }
}

export default function BlockDetailView({ state }: { state: BlockPageState }) {
  const [lang, setLang] = useLang();
  const t = dict[lang];
  const height = state.kind === "invalid" ? null : state.kind === "ok" ? state.block.height : state.height;
  const latest = state.kind === "ok" ? state.latest : state.kind === "future" ? state.latest : null;

  return (
    <Shell t={t} lang={lang} setLang={setLang}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">
          {t.blockHeading} {height !== null && <span className="text-cyan-400">#{formatInt(height, lang)}</span>}
        </h1>
        {height !== null && state.kind !== "future" && (
          <a
            href={`${EXPLORER_URL}/block/${height}`}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className={`text-sm text-cyan-400 hover:underline ${focusRing}`}
          >
            {t.openExplorer} ↗
          </a>
        )}
      </div>
      <Body state={state} t={t} lang={lang} />
      {height !== null && state.kind !== "future" && <BlockNav height={height} latest={latest} t={t} />}
    </Shell>
  );
}
