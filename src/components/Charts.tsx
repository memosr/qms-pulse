"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dict, Lang } from "@/lib/i18n";
import type { PulseBlock } from "@/lib/qms";
import { formatDecimal, formatInt, formatQuboProgress } from "@/lib/format";

type Props = { blocks: PulseBlock[]; t: Dict; lang: Lang };

const tooltipStyle = {
  backgroundColor: "#0f172a",
  border: "1px solid #334155",
  borderRadius: 8,
  color: "#e2e8f0",
};

type CardProps = { title: string; hint?: string; status?: string | null; children: React.ReactNode };

function Card({ title, hint, status, children }: CardProps) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-800 bg-slate-900 p-4">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
      {status && <p className="mt-1 text-xs text-amber-300">{status}</p>}
      <div className="mt-3 h-56">{children}</div>
    </div>
  );
}

export default function Charts({ blocks, t, lang }: Props) {
  if (!blocks.length) return null;

  const data = [...blocks].reverse().map((b) => ({
    height: b.height,
    objective: b.qubo ? Number(b.qubo.objectiveValue) / 1e18 : null,
    difficulty: b.difficulty ? Number(b.difficulty) : null,
  }));

  const blockLabel = (h: unknown) => `${t.block} #${formatInt(Number(h), lang)}`;
  // Zorluk değerleri birbirine çok yakın; kısa biçim (7,26K) eksende aynı etiketi tekrarlıyor
  const integer = (v: unknown) => formatInt(Math.round(Number(v)), lang);

  return (
    <section className="mt-6 grid gap-4 md:grid-cols-2">
      <Card title={t.chartObjective} hint={t.chartObjectiveHint} status={formatQuboProgress(blocks, t)}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#1e293b" />
            <XAxis dataKey="height" stroke="#64748b" fontSize={11} />
            <YAxis
              stroke="#64748b"
              fontSize={11}
              domain={["auto", "auto"]}
              tickFormatter={(v) => formatDecimal(Number(v), lang)}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelFormatter={blockLabel}
              formatter={(v) => formatDecimal(Number(v), lang, 2)}
            />
            <Line
              type="linear"
              dataKey="objective"
              name={t.objective}
              stroke="#22d3ee"
              strokeWidth={2}
              // Eksik QUBO'lar boşluk kalır; noktalar iki yanı boş tek blokları da görünür kılar
              dot={{ r: 2, fill: "#22d3ee", strokeWidth: 0 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <Card title={t.chartDifficulty}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#1e293b" />
            <XAxis dataKey="height" stroke="#64748b" fontSize={11} />
            <YAxis
              stroke="#64748b"
              fontSize={11}
              domain={["auto", "auto"]}
              allowDecimals={false}
              tickFormatter={integer}
            />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={blockLabel} formatter={integer} />
            <Line
              type="stepAfter"
              dataKey="difficulty"
              name={t.difficulty}
              stroke="#a78bfa"
              strokeWidth={2}
              dot={false}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </Card>
    </section>
  );
}
