"use client";

import type { Catalog } from "@/lib/api/web";
import type { VerifyJob } from "@/lib/jobs";

export function WorkHeader({
  title,
  jobs,
  job,
  dept,
  catalog,
  showFilters,
  onJobChange,
  onDeptChange,
}: {
  title: string;
  jobs: VerifyJob[];
  job: VerifyJob | null;
  dept: string;
  catalog: Catalog | null;
  showFilters: boolean;
  onJobChange: (jobId: string) => void;
  onDeptChange: (dept: string) => void;
}) {
  return (
    <header className="mb-[26px] flex flex-wrap items-center gap-2 border-b border-[#dce4ed] py-[18px] max-[740px]:mb-3.5">
      <b className="grow">영수짝　/　{title}</b>
      {showFilters ? (
        <>
          <select
            className="min-w-[160px] rounded-md border border-[#c9d4e1] bg-white px-[11px] py-[9px] font-normal text-ink"
            value={job?.id ?? ""}
            onChange={(event) => onJobChange(event.target.value)}
          >
            {jobs.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select className="min-w-[140px] rounded-md border border-[#c9d4e1] bg-white px-[11px] py-[9px] font-normal text-ink" value={dept} onChange={(event) => onDeptChange(event.target.value)}>
            {["전체 부서", ...(catalog?.departments ?? [])].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </>
      ) : null}
    </header>
  );
}

export function JudgmentTag({ value }: { value: "일치" | "불일치" | "확인 필요" }) {
  const tone =
    value === "일치"
      ? "bg-[#e1f7f1] text-[#007969]"
      : value === "불일치"
        ? "bg-[#ffebef] text-[#b33243]"
        : "bg-[#fff1d8] text-[#985811]";
  return <span className={`rounded-[7px] px-[9px] py-[5px] text-xs font-bold whitespace-nowrap ${tone}`}>{value}</span>;
}

export function StatusTag({ value }: { value: string }) {
  const tone =
    value === "검증 완료"
      ? "bg-[#e1f7f1] text-[#007969]"
      : value === "확인 필요"
        ? "bg-[#fff1d8] text-[#985811]"
        : "bg-[#edf3fb] text-[#446385]";
  return <span className={`rounded-[7px] px-[9px] py-[5px] text-xs font-bold whitespace-nowrap ${tone}`}>{value}</span>;
}
