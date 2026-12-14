import type { Metadata } from "next";
import { Suspense } from "react";
import { ReportClient } from "@/components/report/ReportClient";

export const metadata: Metadata = { title: "Inquiry report" };

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-5 py-10" aria-busy="true">
          <div className="h-10 w-80 animate-pulse rounded-lg bg-surface-2" />
          <div className="mt-8 h-64 animate-pulse rounded-2xl bg-surface-2" />
        </div>
      }
    >
      <ReportClient />
    </Suspense>
  );
}
