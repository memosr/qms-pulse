"use client";

import { useEffect, useState } from "react";
import { dict, type Lang } from "@/lib/i18n";
import Charts from "@/components/Charts";

type Block = {
  height: number;
  timestamp: string;
  difficulty: string;
  finality: string;
  txCount: number;
  gasUsedPct: number;
  qubo: { objectiveValue: string; problemSize: number; instanceHash: string } | null;
};

const EXPLORER = "https://testnet.qmsscan.io";

const sci = (v?: string) => (v ? Number(v).toExponential(3) : "-");

export default function Dashboard() {
  const [lang, setLang] = useState<Lang>("en");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const t = dict[lang];

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const r = await fetch("/api/pulse");
        const d = await r.json();
        if (!alive) return;
        if (d.error) setError(d.error);
        else {
          setBlocks(d.blocks);
          setError(null);
        }
      } catch (e) {
        if (alive) setError(String(e));
      }
    };
    load();
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const id = setInterval(load, 20000);
    return () => {
      alive = false;
      clearInterval(id);
      clearInterval(tick);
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
    { label: t.difficulty, value: blocks.find((b) => b.difficulty !== "0")?.difficulty ?? "-" },
    { label: t.finalized, value: blocks.length ? `${finalizedPct.toFixed(0)}%` : "-" },
    { label: t.bestObjective, value: best !== null ? best.toExponential(3) : "-" },
  ];

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <header className="mb-8 flex items-start justify-between gap-4">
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

        {error && <p className="mb-4 rounded-lg bg-red-950 p-3 text-red-300">{t.error}</p>}
        {!blocks.length && !error && <p className="text-slate-400">{t.loading}</p>}

        <section className="grid grid-cols-2 gap-4 md:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <p className="text-xs text-slate-400">{s.label}</p>
              <p className="mt-2 text-xl font-semibold">{s.value}</p>
            </div>
          ))}
        </section>

        <Charts
          blocks={blocks}
          labels={{ objective: t.chartObjective, objectiveHint: t.chartObjectiveHint, difficulty: t.chartDifficulty }}
        />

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
                    <td>{Math.max(0, Math.round((now - new Date(b.timestamp).getTime()) / 1000))} {t.secondsAgo}</td>
                    <td>{b.difficulty === "0" ? "-" : b.difficulty}</td>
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
