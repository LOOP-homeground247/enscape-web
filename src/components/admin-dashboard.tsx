"use client";

import { Button } from "@/components/ui";
import { JudgmentTag, WorkHeader } from "@/components/work-header";
import { judgeDetail, judgeReason, isDuplicate, isUnmatched, JUDGMENTS } from "@/lib/judge";
import { useWorkData } from "@/lib/use-work-data";

export function AdminDashboard() {
  const work = useWorkData();
  const items = work.scoped;
  const done = items.filter((item) => item.status === "검증 완료").length;
  const pct = Math.round((done / (items.length || 1)) * 100);
  const departments = work.catalog?.departments ?? [];

  if (work.loading) return <p className="pt-8 text-muted">불러오는 중…</p>;

  return (
    <>
      <WorkHeader
        title="대시보드"
        jobs={work.jobs}
        job={work.job}
        dept={work.dept}
        catalog={work.catalog}
        showFilters
        onJobChange={(jobId) => work.go("/dashboard", { job: jobId, dept: undefined, id: undefined, filter: undefined, q: undefined, page: undefined }, true)}
        onDeptChange={(dept) => work.go("/dashboard", { dept: dept === "전체 부서" ? undefined : dept, id: undefined, page: undefined }, true)}
      />
      {work.error ? <p className="mb-3 text-red">{work.error}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="grow text-[26px] tracking-[-1px] max-[740px]:text-[22px]">정산 검증 현황</h1>
        <Button type="button" onClick={() => work.go("/jobs")}>
          작업 목록
        </Button>
        <Button type="button" tone="primary" onClick={() => work.go("/jobs", { filter: "new" })}>
          ＋ 신규 검증 작업
        </Button>
      </div>
      <div className="mt-[18px] grid grid-cols-4 gap-[15px] max-[1000px]:grid-cols-2">
        {["전체 거래", ...JUDGMENTS].map((label, index) => {
          const count = index === 0 ? items.length : items.filter((item) => judgeDetail(item) === JUDGMENTS[index - 1]).length;
          return (
            <button
              key={label}
              type="button"
              onClick={() => work.go("/erp", { filter: index === 0 ? "전체" : label, id: undefined, page: undefined })}
              className="rounded-[14px] border border-line bg-white p-[21px] text-left shadow-[0_3px_8px_#132f5504] max-[740px]:p-3.5"
            >
              {label}　↗
              <strong className="mt-2 block text-[30px]">
                {count.toLocaleString()} <small className="text-[13px] font-medium text-muted">건</small>
              </strong>
            </button>
          );
        })}
      </div>
      <div className="mt-[18px] grid grid-cols-[1.35fr_1fr] gap-[15px] max-[1000px]:grid-cols-1">
        <section className="rounded-[14px] border border-line bg-white p-[21px]">
          <h2 className="text-[17px]">부서별 판정</h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-muted">
            거래 수 기준 {JUDGMENTS.map((item) => <JudgmentTag key={item} value={item} />)}
          </p>
          {departments.map((dept) => {
            const rows = items.filter((item) => item.department === dept);
            if (!rows.length) return null;
            return (
              <div key={dept} className="flex flex-wrap items-center gap-2 border-b border-[#edf1f7] py-[13px]">
                <span className="grow">
                  {dept} {rows.length}건
                </span>
                <div className="ml-auto flex w-[65%] overflow-hidden rounded-[5px] text-center text-xs text-white">
                  {JUDGMENTS.map((judgment, index) => {
                    const count = rows.filter((item) => judgeDetail(item) === judgment).length;
                    if (!count) return null;
                    return (
                      <span
                        key={judgment}
                        style={{ flex: count, background: ["#078576", "#c14452", "#ac690e"][index] }}
                        className="leading-6"
                      >
                        {count}
                      </span>
                    );
                  })}
                </div>
              </div>
            );
          })}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" onClick={() => work.go("/erp", { filter: "미매칭" })}>
              미매칭 {items.filter(isUnmatched).length}건
            </Button>
            <Button type="button" onClick={() => work.go("/erp", { filter: "중복 의심" })}>
              중복 의심 {items.filter(isDuplicate).length}건
            </Button>
          </div>
        </section>
        <section className="rounded-[14px] border border-line bg-white p-[21px] text-center">
          <h2 className="text-left text-[17px]">담당자 검증 진행률</h2>
          <div
            className="mx-auto mt-[18px] grid h-[145px] w-[145px] place-items-center rounded-full"
            style={{ background: `conic-gradient(#225fcc ${pct}%, #e9eff6 0)` }}
          >
            <b className="grid h-[119px] w-[119px] place-items-center rounded-full bg-white text-[26px]">{pct}%</b>
          </div>
          <p className="mt-3">
            {done} / {items.length}건 완료{" "}
            <Button type="button" onClick={() => work.go("/verify")}>
              검증 확인 →
            </Button>
          </p>
        </section>
      </div>
      <section className="mt-[18px] rounded-[14px] border border-line bg-white p-[21px]">
        <h2 className="text-[17px]">우선 검토 거래 · 최대 5건</h2>
        {items
          .filter((item) => judgeDetail(item) !== "일치" && item.status !== "검증 완료")
          .slice(0, 5)
          .map((item) => (
            <div key={item.id} className="flex flex-wrap items-center gap-2 border-b border-[#edf1f7] py-[13px]">
              <span className="grow">
                <JudgmentTag value={judgeDetail(item)} />　{item.displayKey || item.id}　{item.ai.shop || item.erp?.shop || "미확인"}　
                {judgeReason(item)}
              </span>
              <Button type="button" onClick={() => work.go("/erp", { id: item.id, filter: "전체" })}>
                비교 →
              </Button>
            </div>
          ))}
        {items.filter((item) => judgeDetail(item) !== "일치" && item.status !== "검증 완료").length === 0 ? (
          <p className="py-4 text-muted">우선 검토할 거래가 없습니다.</p>
        ) : null}
      </section>
    </>
  );
}
