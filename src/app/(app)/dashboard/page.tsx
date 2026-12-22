import { Suspense } from "react";
import { AdminDashboard } from "@/components/admin-dashboard";

export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="pt-8 text-muted">불러오는 중…</p>}>
      <AdminDashboard />
    </Suspense>
  );
}
