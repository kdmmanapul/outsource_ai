import Link from "next/link";
import { notFound } from "next/navigation";
import { Workroom, type WorkroomInput } from "@/features/workroom";
export const dynamic = "force-dynamic";
export default function WorkroomPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  const empty: WorkroomInput = {
    contacts: [],
    evidence: [],
    messages: [],
    replies: [],
    opportunities: [],
    enrollments: [],
    jobs: [],
    observedAt: new Date().toISOString(),
  };
  return (
    <main className="workroom-preview">
      <Link href="/">← Back to private workspace setup</Link>
      <Link href="/dashboard-preview">
        Preview the client acquisition dashboard →
      </Link>
      <Workroom data={empty} preview />
    </main>
  );
}
