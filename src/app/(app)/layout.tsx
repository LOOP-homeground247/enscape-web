import { AppShell } from "@/components/app-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell user={{ name: "관리자", department: "재무회계팀", admin: true }}>
      {children}
    </AppShell>
  );
}
