"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Modal, PageHead, Panel, Pill, Toast, inputClass } from "@/components/ui";
import { ApiRequestError } from "@/lib/api/client";
import {
  fetchBatch,
  fetchCatalog,
  fetchErpRows,
  fetchPeople,
  rerunBatch,
  type BatchStatus,
  type Catalog,
  type PersonSummary,
} from "@/lib/api/web";
import { money, queryString } from "@/lib/format";
import { downloadRows } from "@/lib/xlsx";
import { VERIFY_STATUSES } from "@/lib/web/types";

const titles = {
  dashboard: ["검증 대시보드", "정기 일괄 검사 결과와 사원별 검증 현황을 확인합니다."],
  analysis: ["AI 분석 결과", "이미 등록된 영수증의 독립 분석 결과 및 사용 지역을 조회합니다."],
  erp: ["ERP 전표 비교", "가상 ERP 전표와 영수증 분석 결과의 불일치 항목을 확인합니다."],
  verify: ["검증 확인", "개별 또는 사원별 검증 및 처리 이력을 확인합니다."],
} as const;

export function PeopleBoard({ view }: { view: keyof typeof titles }) {
  const router = useRouter();
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [batch, setBatch] = useState<BatchStatus | null>(null);
  const [people, setPeople] = useState<PersonSummary[]>([]);
  const [month, setMonth] = useState("전체");
  const [dept, setDept] = useState("전체");
  const [region, setRegion] = useState("전체");
  const [status, setStatus] = useState("전체");
  const [search, setSearch] = useState("");
  const [erpOpen, setErpOpen] = useState(false);
  const [erpRows, setErpRows] = useState<Awaited<ReturnType<typeof fetchErpRows>> | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const query = useMemo(
    () => queryString({ month, dept, region, q: search }),
    [month, dept, region, search],
  );
  const visiblePeople = people.filter((person) => status === "전체" || person.status === status);

  async function load() {
    const [nextCatalog, nextBatch, nextPeople] = await Promise.all([
      fetchCatalog(),
      fetchBatch(),
      fetchPeople(query),
    ]);
    setCatalog(nextCatalog);
    setBatch(nextBatch);
    setPeople(nextPeople.items);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchCatalog(), fetchBatch(), fetchPeople(query)])
      .then(([nextCatalog, nextBatch, nextPeople]) => {
        if (cancelled) return;
        setCatalog(nextCatalog);
        setBatch(nextBatch);
        setPeople(nextPeople.items);
      })
      .catch((caught) => {
        if (cancelled) return;
        setError(caught instanceof ApiRequestError ? caught.message : "목록을 불러오지 못했습니다.");
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(""), 2200);
  }

  async function onRerun() {
    setBatch((current) => (current ? { ...current, running: true } : current));
    const next = await rerunBatch();
    setBatch(next);
    await load();
    showToast("등록된 영수증 전체 비교 검사 완료");
  }

  async function openErp() {
    const rows = await fetchErpRows(queryString({ month, dept }));
    setErpRows(rows);
    setErpOpen(true);
  }

  return (
    <>
      <PageHead title={titles[view][0]} description={titles[view][1]} />
      {error ? <p className="mb-3 text-red">{error}</p> : null}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 px-[19px] py-[17px]">
          <div>
            <h2 className="text-lg tracking-[-0.4px]">정기 일괄 검사</h2>
            <p className="mt-1 text-muted">
              가상 ERP · 원본 전표 {batch?.rawRowCount ?? 0}행 · {batch?.slipCount ?? 0}개 전표 · 연결된
              영수증 {batch?.receiptCount ?? 0}건
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={openErp}>
              ERP 원본 조회
            </Button>
            <Button type="button" tone="primary" onClick={onRerun} disabled={batch?.running}>
              {batch?.running ? "일괄 검사 중…" : "전체 재검사"}
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-[18px] py-4">
          <div>
            <Pill status={batch?.running ? "검증 대기" : "검증 완료"} />{" "}
            <small className="text-muted">
              최근 검사: {batch?.checkedAt ?? "—"} · 검사 주기: 사내 정책 설정 대상
            </small>
          </div>
          <small className="text-muted">ERP 업로드 불필요</small>
        </div>
      </Panel>

      <div className="mb-[22px] grid grid-cols-3 gap-3.5 max-[760px]:gap-1.5">
        {VERIFY_STATUSES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setStatus((current) => (current === item ? "전체" : item))}
            className={`flex items-center justify-between gap-2.5 rounded-[9px] border border-line bg-white px-5 py-[17px] text-left max-[760px]:block max-[760px]:px-2 max-[760px]:py-3 ${
              item === "확인 필요" ? "bg-[#fff0ef] text-red" : ""
            } ${item === "검증 완료" ? "bg-[#edf7ef] text-green" : ""} ${
              status === item ? "outline outline-2 outline-blue" : ""
            }`}
          >
            <span>{item}</span>
            <span className="text-[30px] leading-[1.1] font-[750] tracking-[-0.8px] max-[760px]:text-[22px]">
              {people.filter((person) => person.status === item).length}
              <small className="ml-[3px] text-[13px] font-medium">명</small>
            </span>
          </button>
        ))}
      </div>

      <Panel>
        <div className="flex items-center justify-between gap-3 px-[19px] py-[17px]">
          <h2 className="text-lg tracking-[-0.4px]">사원별 검증 결과</h2>
          <small className="text-muted">연결 영수증 기준 검증 상태</small>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-[19px] pb-[15px]">
          <input
            className={`${inputClass} min-w-[150px] flex-1`}
            placeholder="사원명 · 부서 · 전표번호 검색"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select className={`${inputClass} max-w-[185px]`} value={month} onChange={(e) => setMonth(e.target.value)}>
            {["전체", ...(catalog?.months ?? [])].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select className={`${inputClass} max-w-[185px]`} value={dept} onChange={(e) => setDept(e.target.value)}>
            {["전체", ...(catalog?.departments ?? [])].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select className={`${inputClass} max-w-[185px]`} value={region} onChange={(e) => setRegion(e.target.value)}>
            {["전체", ...(catalog?.regions ?? [])].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap gap-[5px] px-[19px] pb-[13px]">
          {["전체", ...VERIFY_STATUSES].map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setStatus(item)}
              className={`rounded-[5px] border px-[13px] py-2 text-[13px] font-semibold ${
                status === item ? "border-blue bg-[#e8f0fc] text-blue" : "border-[#cbd5e1] bg-white"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <div className="overflow-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead>
              <tr className="bg-[#eef2f7] text-[#526478]">
                {["사원명", "부서", "전표", "ERP 비용 행", "연결 영수증", "확인 필요", "상태", ""].map(
                  (header) => (
                    <th key={header} className="border-b border-[#dce3eb] px-[13px] py-3 font-semibold whitespace-nowrap">
                      {header}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {visiblePeople.map((person) => (
                <tr
                  key={person.id}
                  className={`cursor-pointer ${
                    person.status === "확인 필요"
                      ? "bg-[#fff0ef]"
                      : person.status === "검증 완료"
                        ? "bg-[#f0f8f1]"
                        : "bg-white"
                  }`}
                  onClick={() => router.push(`/people/${person.id}?from=${view}`)}
                >
                  <td className="border-b border-[#dce3eb] px-[13px] py-3 font-bold">{person.name}</td>
                  <td className="border-b border-[#dce3eb] px-[13px] py-3">{person.dept}</td>
                  <td className="border-b border-[#dce3eb] px-[13px] py-3 text-right">{person.slipCount}건</td>
                  <td className="border-b border-[#dce3eb] px-[13px] py-3 text-right">{person.erpCostRowCount}행</td>
                  <td className="border-b border-[#dce3eb] px-[13px] py-3 text-right">{person.receiptCount}건</td>
                  <td className="border-b border-[#dce3eb] px-[13px] py-3 text-right">{person.issueCount}건</td>
                  <td className="border-b border-[#dce3eb] px-[13px] py-3">
                    <Pill status={person.status} />
                    {person.unlinked ? (
                      <div className="text-xs text-[#748298]">원본 개별 연결 확인 필요</div>
                    ) : null}
                  </td>
                  <td className="border-b border-[#dce3eb] px-[13px] py-3 text-right text-[#677b92]">›</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {visiblePeople.length === 0 ? <div className="p-[35px] text-center text-muted">조회 결과가 없습니다.</div> : null}
        <div className="px-[18px] py-3 text-xs text-muted">총 {visiblePeople.length}명</div>
      </Panel>
      <p className="px-4 py-[11px] text-xs text-muted">{batch?.sourceScope}</p>

      {erpOpen && erpRows ? (
        <Modal
          title="가상 ERP 현재 전표"
          onClose={() => setErpOpen(false)}
          footer={
            <>
              <Button type="button" onClick={() => setErpOpen(false)}>
                닫기
              </Button>
              <Button
                type="button"
                tone="primary"
                onClick={() => {
                  downloadRows(
                    [erpRows.headers, ...erpRows.items.map((item) => item.values)],
                    "영수짝_가상ERP_전표.xlsx",
                  );
                  showToast("엑셀 파일을 다운로드합니다.");
                }}
              >
                현재 ERP 엑셀 내보내기
              </Button>
            </>
          }
        >
          <p className="text-muted">
            원본 엑셀 구조 및 행번호를 보존한 ERP 데이터입니다. 실제 ERP 서버 연결은 사용하지 않습니다.
          </p>
          <div className="mt-2.5 max-h-[53vh] overflow-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="bg-[#eef2f7]">
                  <th className="px-3 py-2">전표행번호</th>
                  <th className="px-3 py-2">계정과목</th>
                  <th className="px-3 py-2">관리항목값2</th>
                  <th className="px-3 py-2">차변금액</th>
                </tr>
              </thead>
              <tbody>
                {erpRows.items.map((row) => (
                  <tr key={row.rowId}>
                    <td className="border-b border-line px-3 py-2">{row.rowId}</td>
                    <td className="border-b border-line px-3 py-2">{row.account}</td>
                    <td className="border-b border-line px-3 py-2">{row.sub}</td>
                    <td className="border-b border-line px-3 py-2">{money(row.debit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Modal>
      ) : null}
      <Toast message={toast} />
    </>
  );
}
