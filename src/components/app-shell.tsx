"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Brand } from "@/components/brand";
import { NavIcon } from "@/components/icons";
import { logout } from "@/lib/api/web";
import { keepScope, readWorkQuery, workHref } from "@/lib/work";
import type { WebUser } from "@/lib/web/types";

const adminNav = [
  { href: "/dashboard", label: "대시보드", icon: "dashboard" as const },
  { href: "/jobs", label: "검증 작업 관리", icon: "jobs" as const },
  { href: "/analysis", label: "AI 분석 결과", icon: "analysis" as const },
  { href: "/erp", label: "전표 비교", icon: "erp" as const },
  { href: "/verify", label: "검증 확인", icon: "verify" as const },
];

const employeeNav = [{ href: "/mine", label: "내 사용 내역", icon: "mine" as const }];

function navItems(user: WebUser | null) {
  return user?.admin ? adminNav : user ? employeeNav : [];
}

function navClass(active: boolean) {
  return `flex items-center gap-[11px] rounded-md px-[13px] py-3 text-left font-medium max-[740px]:whitespace-nowrap max-[740px]:px-2 max-[740px]:py-2 ${
    active ? "bg-[#225fcc] font-bold text-white" : "text-[#c0d1e7] hover:bg-[#225fcc] hover:text-white"
  }`;
}

function ShellNavLinks({
  user,
  pathname,
  search,
}: {
  user: WebUser | null;
  pathname: string;
  search: string;
}) {
  const scope = keepScope(readWorkQuery(new URLSearchParams(search)));

  function isActive(href: string) {
    if (pathname === href || pathname.startsWith(`${href}/`)) return true;
    if (user && !user.admin) return href === "/mine" && pathname.startsWith("/receipts/");
    return false;
  }

  return (
    <>
      {navItems(user).map((item) => (
        <Link
          key={item.href}
          href={user?.admin ? workHref(item.href, scope) : item.href}
          className={navClass(isActive(item.href))}
        >
          <NavIcon name={item.icon} />
          {item.label}
        </Link>
      ))}
    </>
  );
}

function ActiveShellNav({ user }: { user: WebUser | null }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return <ShellNavLinks user={user} pathname={pathname} search={searchParams.toString()} />;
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
    <div className="min-h-screen min-[741px]:grid min-[741px]:grid-cols-[205px_minmax(0,1fr)]">
      <aside className="flex flex-col overflow-auto bg-nav px-[15px] py-7 text-white min-[741px]:sticky min-[741px]:top-0 min-[741px]:h-screen max-[740px]:h-auto max-[740px]:flex-row max-[740px]:items-center max-[740px]:gap-2 max-[740px]:overflow-auto max-[740px]:py-2">
        <div className="mx-3 mb-8 max-[740px]:mb-0 max-[740px]:mr-2">
          <Brand tone="white" />
        </div>
        <p className="mx-3 mb-2 text-xs text-[#9eb6d0] max-[740px]:hidden">
          {user?.admin ? "재무회계팀" : user ? "일반 사원" : "불러오는 중"}
        </p>
        <nav className="grid gap-[3px] max-[740px]:flex max-[740px]:overflow-auto">
          <Suspense fallback={<ShellNavLinks user={user} pathname="" search="" />}>
            <ActiveShellNav user={user} />
          </Suspense>
        </nav>
        <div className="mt-auto border-t border-[#2a4668] pt-3 max-[740px]:mt-0 max-[740px]:ml-auto max-[740px]:border-0 max-[740px]:pt-0">
          <button
            type="button"
            onClick={onLogout}
            className="block w-full rounded-md px-[13px] py-3 text-left text-[#c0d1e7] max-[740px]:whitespace-nowrap max-[740px]:px-2 max-[740px]:py-2"
          >
            로그아웃
          </button>
        </div>
      </aside>
      <div>
        {user && !user.admin ? (
          <header className="sticky top-0 z-[4] flex h-16 items-center justify-between border-b border-line bg-white px-[30px] max-[740px]:relative max-[740px]:h-12 max-[740px]:px-3">
            <span className="text-muted">영수증 관리 시스템</span>
            <div className="flex items-center gap-[13px] max-[740px]:text-xs">
              <strong>{user.name}</strong>
              <button
                type="button"
                onClick={onLogout}
                className="rounded-md border border-[#d6e0eb] bg-white px-[13px] py-2 font-semibold"
              >
                로그아웃
              </button>
            </div>
          </header>
        ) : null}
        <main className="px-[3vw] pt-0 pb-12 max-[740px]:px-[13px] max-[740px]:pb-9">{children}</main>
      </div>
    </div>
  );
}
