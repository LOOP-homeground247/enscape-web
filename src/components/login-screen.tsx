"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/brand";
import { ApiRequestError } from "@/lib/api/client";
import { login, verifyAdmin } from "@/lib/api/web";

export function LoginScreen() {
  const router = useRouter();
  const [role, setRole] = useState<"employee" | "admin">("employee");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [adminKey, setAdminKey] = useState("2470");
  const [needsAdminAuth, setNeedsAdminAuth] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      if (needsAdminAuth) {
        const result = await verifyAdmin({ username, key: adminKey });
        router.replace(result.user.admin ? "/dashboard" : "/mine");
        return;
      }
      const result = await login({ username, password, role });
      if ("requiresAdminAuth" in result) {
        setNeedsAdminAuth(true);
        return;
      }
      router.replace(result.user.admin ? "/dashboard" : "/mine");
    } catch (caught) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : "로그인하지 못했습니다. 잠시 후 다시 시도해 주세요.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-[linear-gradient(135deg,#e6edf6,#f6f8fb)] p-6">
      <div className="w-[420px] max-w-full rounded-[14px] border border-line bg-white p-[38px] shadow-[0_16px_50px_#18355412]">
        <Brand />
        <h1 className="mt-[29px] text-[27px] tracking-[-1px]">
          {needsAdminAuth ? "관리자 추가 인증" : "로그인"}
        </h1>
        <p className="mt-1.5 mb-[23px] text-muted">
          {needsAdminAuth ? "재무회계팀 관리자 인증" : "사내 계정으로 지출 증빙을 관리하세요."}
        </p>
        {!needsAdminAuth ? (
          <div className="my-[15px] flex gap-[3px] rounded-[7px] bg-[#eef2f7] p-1">
            <button
              type="button"
              className={`flex-1 rounded-md px-3 py-[9px] ${role === "employee" ? "bg-white font-semibold text-blue shadow-[0_1px_4px_#0001]" : "text-[#627186]"}`}
              onClick={() => {
                setRole("employee");
                setError("");
              }}
            >
              일반 사원
            </button>
            <button
              type="button"
              className={`flex-1 rounded-md px-3 py-[9px] ${role === "admin" ? "bg-white font-semibold text-blue shadow-[0_1px_4px_#0001]" : "text-[#627186]"}`}
              onClick={() => {
                setRole("admin");
                setError("");
              }}
            >
              관리자
            </button>
          </div>
        ) : null}
        <form onSubmit={onSubmit}>
          {needsAdminAuth ? (
            <label className="mb-3.5 grid gap-1.5 text-[13px] font-semibold">
              관리자 인증키
              <input
                className="rounded-md border border-[#c9d4e1] px-[11px] py-[9px] font-normal"
                type="password"
                value={adminKey}
                onChange={(event) => setAdminKey(event.target.value)}
                required
              />
            </label>
          ) : (
            <>
              <label className="mb-3.5 grid gap-1.5 text-[13px] font-semibold">
                아이디
                <input
                  className="rounded-md border border-[#c9d4e1] px-[11px] py-[9px] font-normal"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  autoComplete="username"
                  required
                />
              </label>
              <label className="mb-3.5 grid gap-1.5 text-[13px] font-semibold">
                비밀번호
                <input
                  className="rounded-md border border-[#c9d4e1] px-[11px] py-[9px] font-normal"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>
            </>
          )}
          {error ? <p className="my-2 text-[13px] text-red">{error}</p> : null}
          <button
            className="w-full rounded-md border border-blue bg-blue px-[13px] py-2 font-semibold text-white hover:bg-[#002f73]"
            type="submit"
            disabled={pending}
          >
            {needsAdminAuth ? "인증 및 접속" : "로그인"}
          </button>
        </form>
        {needsAdminAuth ? (
          <button
            type="button"
            className="mt-3 w-full py-1 text-blue"
            onClick={() => {
              setNeedsAdminAuth(false);
              setError("");
            }}
          >
            로그인 화면으로 돌아가기
          </button>
        ) : null}
      </div>
    </div>
  );
}
