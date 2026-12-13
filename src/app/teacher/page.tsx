import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Teacher view" };

// Placeholder until the teacher view lands in M8.
export default function TeacherPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-20">
      <h1 className="text-3xl font-semibold tracking-tight">Teacher view</h1>
      <p className="mt-3 text-muted">Class-level inquiry skill scores will appear here.</p>
      <Link href="/" className="mt-8 inline-block font-medium text-accent hover:underline">
        <span aria-hidden="true">← </span>Back home
      </Link>
    </div>
  );
}
