import { ImageResponse } from "next/og";

export const alt = "QMS Pulse: Live Proof-of-Useful-Work dashboard for QMS Testnet";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Sitenin renkleri: slate-950 zemin, cyan-400 vurgu
const BG = "#020617";
const CYAN = "#22d3ee";
const TEXT = "#f1f5f9";
const MUTED = "#94a3b8";

// Favicon'daki nabız çizgisinin büyük hali
const PULSE = "M0 150 L260 150 L320 40 L400 260 L460 100 L500 150 L1040 150";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 80px",
          background: BG,
          backgroundImage: "radial-gradient(circle at 85% 15%, rgba(34,211,238,0.18), transparent 45%)",
        }}
      >
        <svg width="1040" height="300" viewBox="0 0 1040 300" style={{ marginBottom: 24 }}>
          <path d={PULSE} fill="none" stroke={CYAN} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ display: "flex", fontSize: 96, fontWeight: 700, color: TEXT, letterSpacing: -2 }}>
          QMS&nbsp;<span style={{ color: CYAN }}>Pulse</span>
        </div>
        <div style={{ display: "flex", marginTop: 16, fontSize: 40, color: MUTED }}>
          Live Proof-of-Useful-Work dashboard for QMS Testnet
        </div>
      </div>
    ),
    size
  );
}
