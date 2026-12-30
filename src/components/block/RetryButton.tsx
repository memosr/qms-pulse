"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { focusRing } from "@/lib/ui";

// Yalnızca kullanıcı basınca sunucudan yeniden ister; otomatik tekrar deneme yok
export default function RetryButton({ label }: { label: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => router.refresh())}
      className={`mt-2 rounded-lg bg-amber-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50 ${focusRing}`}
    >
      {label}
    </button>
  );
}
