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

type Point = {
  height: number;
  difficulty: string;
  qubo: { objectiveValue: string } | null;
};

type Labels = { objective: string; objectiveHint: string; difficulty: string };

const tooltipStyle = {
  backgroundColor: "#0f172a",
  border: "1px solid #334155",
  borderRadius: 8,
  color: "#e2e8f0",
};

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
      <h2 className="font-semibold">{title}</h2>
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
      <div className="mt-3 h-56">{children}</div>
    </div>
  );
}

export default function Charts({ blocks, labels }: { blocks: Point[]; labels: Labels }) {
  if (!blocks.length) return null;

  const data = [...blocks].reverse().map((b) => ({
    height: b.height,
    objective: b.qubo ? Number(b.qubo.objectiveValue) / 1e18 : null,
    difficulty: b.difficulty === "0" ? null : Number(b.difficulty),
  }));

  return (
    <section className="mt-6 grid gap-4 md:grid-cols-2">
      <Card title={labels.objective} hint={labels.objectiveHint}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#1e293b" />
            <XAxis dataKey="height" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={11} domain={["auto", "auto"]} tickFormatter={(v) => Number(v).toFixed(1)} />
            <Tooltip contentStyle={tooltipStyle} formatter={(v) => Number(v).toFixed(2)} />
            <Line type="linear" dataKey="objective" stroke="#22d3ee" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <Card title={labels.difficulty}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid stroke="#1e293b" />
            <XAxis dataKey="height" stroke="#64748b" fontSize={11} />
            <YAxis stroke="#64748b" fontSize={11} domain={["auto", "auto"]} />
            <Tooltip contentStyle={tooltipStyle} />
            <Line type="stepAfter" dataKey="difficulty" stroke="#a78bfa" strokeWidth={2} dot={false} connectNulls isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </Card>
    </section>
  );
}
