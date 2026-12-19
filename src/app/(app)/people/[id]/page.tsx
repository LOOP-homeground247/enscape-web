import { Suspense } from "react";
import { PersonDetailScreen } from "@/components/person-detail";

export default function PersonPage() {
  return (
    <Suspense fallback={<p className="text-muted">불러오는 중…</p>}>
      <PersonDetailScreen />
    </Suspense>
  );
}
