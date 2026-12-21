import { useEffect, useState } from "react";
import type { PulseBlock } from "@/lib/qms";

const POLL_MS = 20000;
const FILL_POLL_MS = 10000; // QUBO kapsamı eksikken daha sık yokla
const REQUEST_TIMEOUT_MS = 15000;

type Pulse = { blocks: PulseBlock[]; hasError: boolean; now: number };

export function usePulse(): Pulse {
  const [blocks, setBlocks] = useState<PulseBlock[]>([]);
  const [hasError, setHasError] = useState(false);
  const [now, setNow] = useState(0);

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
        if (!r.ok || d.error || !Array.isArray(d.blocks)) setHasError(true);
        else {
          setBlocks(d.blocks);
          setHasError(false);
          complete = d.blocks.every((b: PulseBlock) => b.qubo);
        }
      } catch {
        if (alive) setHasError(true);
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

  return { blocks, hasError, now };
}
