"use client";

import { useEffect, useState } from "react";
import { dict, type Lang } from "@/lib/i18n";
import Charts from "@/components/Charts";
import DeployToken from "@/components/DeployToken";

type Block = {
  height: number;
  timestamp: string;
  difficulty: string | null;
  finality: string;
  txCount: number;
  gasUsedPct: number;
  qubo: { objectiveValue: string; problemSize: number; instanceHash: string } | null;
};

type Tab = "overview" | "charts" | "deploy";

const EXPLORER = "https://testnet.qmsscan.io";
const POLL_MS = 20000;
const FILL_POLL_MS = 10000; // QUBO kapsamı eksikken daha sık yokla
const REQUEST_TIMEOUT_MS = 15000;
const sci = (v?: string) => (v ? Number(v).toExponential(3) : "-");

export default function Dashboard() {
  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<Tab>("overview");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const t = dict[lang];

  useEffect(() => {
    let alive = true;
    let inFlight: AbortController | null = null;
    let pollTimer: ReturnType<typeof setTimeout> | undefined;

    const schedule = (ms: number) => {
      clearTimeout(pollTimer);
      if (alive) pollTimer = setTimeout(load, ms);
    };

    const load = async () => {
      // Önceki istek bitmediyse bekle; sekme gizliyse istek atma
      if (inFlight) return;
      if (document.visibilityState === "hidden") return schedule(POLL_MS);
      const ctrl = new AbortController();
      inFlight = ctrl;
      const timer = setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
      let complete = false;
      try {
        const r = await fetch("/api/pulse", { signal: ctrl.signal });
        const d = await r.json();
        if (!alive) return;
        if (!r.ok || d.error || !Array.isArray(d.blocks)) setError(d.error ?? `HTTP ${r.status}`);
        else {
          setBlocks(d.blocks);
          setError(null);
          complete = d.blocks.every((b: Block) => b.qubo);
        }
      } catch (e) {
        if (alive) setError(String(e));
      } finally {
        clearTimeout(timer);
        inFlight = null;
        schedule(complete ? POLL_MS : FILL_POLL_MS);
      }
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };

    load();
    const tick = setInterval(() => setNow(Date.now()), 1000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      inFlight?.abort();
      clearTimeout(pollTimer);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const times = blocks.map((b) => new Date(b.timestamp).getTime());
  const avgBlockTime =
    blocks.length > 1 ? (times[0] - times[times.length - 1]) / (blocks.length - 1) / 1000 : 0;
  const finalizedPct = blocks.length
    ? (blocks.filter((b) => b.finality === "finalized").length / blocks.length) * 100
    : 0;
  const objs = blocks.filter((b) => b.qubo).map((b) => Number(b.qubo!.objectiveValue));
  const best = objs.length ? Math.min(...objs) : null;

  const stats = [
    { label: t.latestBlock, value: blocks[0] ? `#${blocks[0].height.toLocaleString("en-US")}` : "-" },
    { label: t.avgBlockTime, value: avgBlockTime ? `${avgBlockTime.toFixed(1)} s` : "-" },
    { label: t.difficulty, value: blocks.find((b) => b.difficulty)?.difficulty ?? "-" },
    { label: t.finalized, value: blocks.length ? `${finalizedPct.toFixed(0)}%` : "-" },
    { label: t.bestObjective, value: best !== null ? best.toExponential(3) : "-" },
  ];

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: t.tabOverview },
    { id: "charts", label: t.tabCharts },
    { id: "deploy", label: t.tabDeploy },
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">
              QMS <span className="text-cyan-400">Pulse</span>
            </h1>
            <p className="mt-1 text-slate-400">{t.subtitle}</p>
          </div>
          <div className="flex rounded-lg border border-slate-700 p-1 text-sm">
            {(["en", "tr"] as Lang[]).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`rounded-md px-3 py-1 ${lang === l ? "bg-cyan-500 text-slate-950" : "text-slate-300"}`}
              >
                {l.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        <nav className="mb-6 flex gap-2 border-b border-slate-800">
          {tabs.map((x) => (
            <button
              key={x.id}
              onClick={() => setTab(x.id)}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${
                tab === x.id
                  ? "border-cyan-400 text-cyan-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {x.label}
            </button>
          ))}
        </nav>

        {error && <p className="mb-4 rounded-lg bg-red-950 p-3 text-red-300">{t.error}</p>}
        {!blocks.length && !error && tab !== "deploy" && <p className="text-slate-400">{t.loading}</p>}

        {tab === "overview" && (
          <>
            <section className="grid grid-cols-2 gap-4 md:grid-cols-5">
              {stats.map((s) => (
                <div key={s.label} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                  <p className="text-xs text-slate-400">{s.label}</p>
                  <p className="mt-2 text-xl font-semibold">{s.value}</p>
                </div>
              ))}
            </section>

            <section className="mt-6 rounded-xl border border-cyan-900 bg-cyan-950/40 p-5">
              <h2 className="font-semibold text-cyan-300">{t.whatTitle}</h2>
              <p className="mt-2 text-sm text-slate-300">{t.whatBody}</p>
            </section>

            <section className="mt-6 rounded-xl border border-slate-800 bg-slate-900 p-4">
              <h2 className="mb-3 font-semibold">{t.recentBlocks}</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-slate-400">
                    <tr>
                      <th className="py-2">{t.block}</th>
                      <th>{t.age}</th>
                      <th>{t.difficulty}</th>
                      <th>{t.objective}</th>
                      <th>{t.txs}</th>
                      <th>{t.status}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blocks.map((b) => (
                      <tr key={b.height} className="border-t border-slate-800">
                        <td className="py-2">
                          <a
                            href={`${EXPLORER}/block/${b.height}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-cyan-400 hover:underline"
                          >
                            #{b.height}
                          </a>
                        </td>
                        <td>
                          {now
                            ? `${Math.max(0, Math.round((now - new Date(b.timestamp).getTime()) / 1000))} ${t.secondsAgo}`
                            : "-"}
                        </td>
                        <td>{b.difficulty ?? "-"}</td>
                        <td className="font-mono">{sci(b.qubo?.objectiveValue)}</td>
                        <td>{b.txCount}</td>
                        <td>
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs ${
                              b.finality === "finalized"
                                ? "bg-emerald-900 text-emerald-300"
                                : "bg-amber-900 text-amber-300"
                            }`}
                          >
                            {b.finality === "finalized" ? t.finalizedLabel : t.pending}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {tab === "charts" && (
          <Charts
            blocks={blocks}
            labels={{ objective: t.chartObjective, objectiveHint: t.chartObjectiveHint, difficulty: t.chartDifficulty }}
          />
        )}

        {tab === "deploy" && <DeployToken lang={lang} />}

        <footer className="mt-8 text-center text-xs text-slate-500">
          {t.footer} ·{" "}
          <a href="https://github.com/memosr/qms-pulse" className="hover:underline">
            GitHub
          </a>
        </footer>
      </div>
    </main>
  );
}
