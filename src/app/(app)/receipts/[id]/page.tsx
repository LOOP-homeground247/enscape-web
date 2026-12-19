import { Suspense } from "react";
import { ReceiptDetailScreen } from "@/components/receipt-detail";

export default function ReceiptPage() {
  return (
    <Suspense fallback={<p className="text-muted">불러오는 중…</p>}>
      <ReceiptDetailScreen />
    </Suspense>
  );
}
