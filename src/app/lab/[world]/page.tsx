import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WORLD_CARDS, isWorldId } from "@/lib/site";

export function generateStaticParams() {
  return WORLD_CARDS.map((w) => ({ world: w.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ world: string }> }): Promise<Metadata> {
  const { world } = await params;
  const card = WORLD_CARDS.find((w) => w.id === world);
  return { title: card ? card.name : "Lab" };
}

// Placeholder until the lab screen lands in M3.
export default async function LabPage({ params }: { params: Promise<{ world: string }> }) {
  const { world } = await params;
  if (!isWorldId(world)) notFound();
  const card = WORLD_CARDS.find((w) => w.id === world)!;

  return (
    <div className="mx-auto max-w-3xl px-5 py-20">
      <h1 className="text-3xl font-semibold tracking-tight">{card.name}</h1>
      <p className="mt-3 text-muted">The lab is being built. Check back soon.</p>
      <Link href="/" className="mt-8 inline-block font-medium text-accent hover:underline">
        <span aria-hidden="true">← </span>Back home
      </Link>
    </div>
  );
}
