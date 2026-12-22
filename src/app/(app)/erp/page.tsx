import { Suspense } from "react";
import { BrowseBoard } from "@/components/browse-board";

export default function ErpPage() {
  return (
    <Suspense fallback={<p className="pt-8 text-muted">불러오는 중…</p>}>
      <BrowseBoard view="erp" />
    </Suspense>
  );
}
