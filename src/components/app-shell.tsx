"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { NavIcon } from "@/components/icons";
import { logout } from "@/lib/api/web";
import type { WebUser } from "@/lib/web/types";

const adminNav = [
  { href: "/dashboard", label: "대시보드", icon: "dashboard" as const },
  { href: "/analysis", label: "AI 분석 결과", icon: "analysis" as const },
  { href: "/erp", label: "전표 비교", icon: "erp" as const },
  { href: "/verify", label: "검증 확인", icon: "verify" as const },
];

const employeeNav = [{ href: "/mine", label: "내 사용 내역", icon: "mine" as const }];

function navItems(user: WebUser | null) {
  return user?.admin ? adminNav : user ? employeeNav : [];
}

function navClass(active: boolean) {
  return `flex items-center gap-[11px] rounded-md px-[13px] py-3 text-left font-medium max-[760px]:whitespace-nowrap max-[760px]:px-2 max-[760px]:py-2 ${
    active ? "bg-[#2b5077] font-bold text-white" : "text-[#d8e6f4] hover:bg-[#2b5077] hover:text-white"
  }`;
}

function ShellNavLinks({ user, pathname }: { user: WebUser | null; pathname: string }) {
  function isActive(href: string) {
    if (pathname === href || pathname.startsWith(`${href}/`)) {
      return true;
    }
    if (user && !user.admin) {
      return href === "/mine" && pathname.startsWith("/receipts/");
    }
    return (
      href === "/dashboard" &&
      (pathname.startsWith("/people/") || pathname.startsWith("/receipts/"))
    );
  }

  return (
    <>
      {navItems(user).map((item) => (
        <Link key={item.href} href={item.href} className={navClass(isActive(item.href))}>
          <NavIcon name={item.icon} />
          {item.label}
        </Link>
      ))}
    </>
  );
}

function ActiveShellNav({ user }: { user: WebUser | null }) {
  const pathname = usePathname();
  return <ShellNavLinks user={user} pathname={pathname} />;
}

export function AppShell({
  user,
  children,
}: {
  user: WebUser | null;
  children: React.ReactNode;
}) {
  const router = useRouter();

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen min-[761px]:grid min-[761px]:grid-cols-[185px_minmax(0,1fr)] min-[1101px]:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="flex flex-col bg-nav px-3.5 py-[23px] text-[#e3ebf5] min-[761px]:sticky min-[761px]:top-0 min-[761px]:h-screen max-[760px]:h-auto max-[760px]:py-3">
        <div className="mx-2.5 mb-1.5 max-[760px]:mb-2">
          <Brand tone="white" />
        </div>
        <p className="mx-3 mb-[25px] text-xs text-[#aebfd2] max-[760px]:hidden">
          지출 증빙 관리 · {user?.admin ? "재무회계팀" : user ? "일반 사원" : "불러오는 중"}
        </p>
        <nav className="grid gap-[5px] max-[760px]:flex max-[760px]:overflow-auto">
          <Suspense fallback={<ShellNavLinks user={user} pathname="" />}>
            <ActiveShellNav user={user} />
          </Suspense>
        </nav>
        <div className="mt-auto border-t border-[#365674] pt-[13px] max-[760px]:hidden">
          <button
            type="button"
            onClick={onLogout}
            className="block w-full rounded-md px-[13px] py-3 text-left text-[#d8e6f4]"
          >
            로그아웃
          </button>
        </div>
      </aside>
      <div>
        <header className="sticky top-0 z-[4] flex h-16 items-center justify-between border-b border-line bg-white px-[30px] max-[1100px]:px-5 max-[760px]:relative max-[760px]:h-12 max-[760px]:px-3">
          <span className="text-muted">영수증 관리 시스템</span>
          <div className="flex items-center gap-[13px] max-[760px]:text-xs">
            <span className="grid h-[29px] w-[29px] place-items-center rounded-full bg-[#e8eff8] font-bold text-blue">
              {user?.name[0] ?? "·"}
            </span>
            <strong>{user?.name ?? "불러오는 중…"}</strong>
            <span className="text-muted">{user?.department ?? ""}</span>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-md border border-[#cbd5e1] bg-white px-[13px] py-2 font-semibold text-[#25364a]"
            >
              로그아웃
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-[1600px] px-[30px] pt-7 pb-[38px] max-[1100px]:p-5 max-[760px]:p-[15px]">
          {children}
        </main>
      </div>
    </div>
  );
}
