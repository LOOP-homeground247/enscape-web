"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { fetchMe } from "@/lib/api/web";
import type { WebUser } from "@/lib/web/types";

function SessionShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<WebUser | null>(null);

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => router.replace("/login"));
  }, [router]);

  return <AppShell user={user}>{children}</AppShell>;
}

export function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AppShell user={null}>{children}</AppShell>}>
      <SessionShell>{children}</SessionShell>
    </Suspense>
  );
}
