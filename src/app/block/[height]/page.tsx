import type { Metadata } from "next";
import { Suspense } from "react";
import { loadBlockPage, parseHeight } from "@/lib/blockPage";
import BlockDetailView from "@/components/block/BlockDetailView";

type Props = { params: Promise<{ height: string }> };

// Paylaşım başlığı veri çekmeden yalnızca blok numarasından üretilir. Sayfa robots ile değil
// noindex/nofollow ile dışarıda tutulur, böylece paylaşım önizlemesi çalışmaya devam eder.
// openGraph sığ birleştirildiği için layout'taki alanlar ve kök paylaşım görseli burada tekrar verilir.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const height = parseHeight((await params).height);
  const title = height === null ? "Invalid block · QMS Pulse" : `Block #${height.toLocaleString("en-US")} · QMS Pulse`;
  const description =
    height === null
      ? "This is not a valid QMS Testnet block number."
      : `Rewards, finality and the 1,024-bit QUBO solution of QMS Testnet block #${height.toLocaleString("en-US")}.`;
  const images = ["/opengraph-image"];
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: "website", siteName: "QMS Pulse", title, description, locale: "en_US", images },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

function BlockSkeleton() {
  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:py-10">
        <p role="status" className="text-slate-400">
          Loading block...
        </p>
      </div>
    </main>
  );
}

async function BlockLoader({ params }: Props) {
  const state = await loadBlockPage((await params).height);
  return <BlockDetailView state={state} />;
}

export default function BlockPage({ params }: Props) {
  return (
    <Suspense fallback={<BlockSkeleton />}>
      <BlockLoader params={params} />
    </Suspense>
  );
}
