import { Suspense } from "react";
import { JobBoard } from "@/components/job-board";

export default function JobsPage() {
  return (
    <Suspense fallback={<p className="pt-8 text-muted">불러오는 중…</p>}>
      <JobBoard />
    </Suspense>
  );
}
