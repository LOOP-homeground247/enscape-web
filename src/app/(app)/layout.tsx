"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { fetchMe } from "@/lib/api/web";
import type { WebUser } from "@/lib/web/types";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<WebUser | null>(null);

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => router.replace("/login"));
  }, [router]);

  if (!user) {
    return <div className="grid min-h-screen place-items-center text-muted">불러오는 중…</div>;
  }

  return <AppShell user={user}>{children}</AppShell>;
}
