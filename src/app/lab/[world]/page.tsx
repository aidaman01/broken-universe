import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LabClient, LabSkeleton } from "@/components/lab/LabClient";
import { WORLDS, isPlayableWorld } from "@/lib/sim/worlds";

type Props = { params: Promise<{ world: string }> };

export function generateStaticParams() {
  return Object.keys(WORLDS).map((world) => ({ world }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { world } = await params;
  return { title: isPlayableWorld(world) ? `${WORLDS[world]!.name} lab` : "Lab" };
}

export default async function LabPage({ params }: Props) {
  const { world } = await params;
  if (!isPlayableWorld(world)) notFound();
  return (
    <Suspense fallback={<LabSkeleton />}>
      <LabClient worldId={world} />
    </Suspense>
  );
}
