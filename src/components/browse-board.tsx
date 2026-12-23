"use client";

import { useEffect, useMemo, useState } from "react";
import { Button, Field, Modal, inputClass } from "@/components/ui";
import { JudgmentTag, StatusTag, WorkHeader } from "@/components/work-header";
import { ApiRequestError } from "@/lib/api/client";
import {
  applyJobRecommended,
  approveJobBulk,
  approveJobTransaction,
  fetchJobTransaction,
  patchJobTransaction,
  requestJobEdit,
  type ReceiptDetail,
} from "@/lib/api/web";
import {
  COMPARE_FIELDS,
  amountDiff,
  erpValue,
  extractedCount,
  formatCompareValue,
  hasUnread,
  isDuplicate,
  isUnmatched,
  judgeDetail,
  judgeReason,
  receiptValue,
  type CompareKey,
} from "@/lib/judge";
import { useWorkData } from "@/lib/use-work-data";
import { FIELD_LABELS, VERIFY_STATUSES } from "@/lib/web/types";
import { display } from "@/lib/format";

type BrowseView = "analysis" | "erp" | "verify";

const titles = {
  analysis: "AI 분석 결과",
  erp: "전표 비교",
  verify: "검증 확인",
} as const;

export function BrowseBoard({ view }: { view: BrowseView }) {
  const work = useWorkData();
  const [editOpen, setEditOpen] = useState(false);
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState("");
  const [zoom, setZoom] = useState(1);
  const [panelDetail, setPanelDetail] = useState<ReceiptDetail | null>(null);

  const size = [10, 20, 50].includes(Number(work.query.size)) ? Number(work.query.size) : 10;
  const page = Math.max(0, Number(work.query.page || "1") - 1);
  const search = work.query.q ?? "";
  const modes = view === "analysis" ? ["전체", "미인식 포함", "핵심값 추출 완료"] : view === "erp" ? ["전체", "일치", "불일치", "확인 필요", "미매칭", "중복 의심"] : [...VERIFY_STATUSES];
  const filter = work.query.filter && modes.includes(work.query.filter) ? work.query.filter : view === "verify" ? firstVerifyFilter(work.scoped) : "전체";

  const searched = useMemo(
    () =>
      work.scoped.filter((item) =>
        [item.id, item.ai.shop, item.erp?.shop, item.ai.date, item.erp?.date, judgeReason(item), item.ai.total]
          .join(" ")
          .includes(search),
      ),
    [work.scoped, search],
  );

  const filtered = searched.filter((item) => matchesFilter(view, item, filter));
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const currentPage = Math.min(page, pages - 1);
  const list = filtered.slice(currentPage * size, currentPage * size + size);
  const selected = filtered.find((item) => item.id === work.query.id) ?? list[0] ?? null;
  const detail = panelDetail?.id === selected?.id ? panelDetail : selected;

  useEffect(() => {
    if (!work.job || !selected) {
      setPanelDetail(null);
      return;
    }
    let cancelled = false;
    fetchJobTransaction(work.job.id, selected.id)
      .then((item) => {
        if (cancelled) return;
        setPanelDetail({
          ...item,
          employee: {
            ...item.employee,
            companions: item.employee?.companions ?? [],
            evidence: item.employee?.evidence ?? [],
          },
          history: item.history ?? [],
        });
      })
      .catch(() => {
        if (!cancelled) setPanelDetail(null);
      });
    return () => {
      cancelled = true;
    };
  }, [work.job?.id, selected?.id]);

  function setFilter(next: string) {
    work.replaceQuery({ filter: next, page: undefined, id: undefined });
  }

  async function run(label: string, action: () => Promise<unknown>) {
    setBusy(label);
    try {
      await action();
      await work.reload();
      setMemo("");
    } catch (caught) {
      setBusy(caught instanceof ApiRequestError ? caught.message : "처리하지 못했습니다.");
      return;
    }
    setBusy("");
  }

  if (work.loading) return <p className="pt-8 text-muted">불러오는 중…</p>;

  return (
    <>
      <WorkHeader
        title={titles[view]}
        jobs={work.jobs}
        job={work.job}
        dept={work.dept}
        departments={work.departments}
        showFilters
        onJobChange={(jobId) =>
          work.go(view === "analysis" ? "/analysis" : view === "erp" ? "/erp" : "/verify", { job: jobId, dept: undefined, id: undefined, filter: undefined, q: undefined, page: undefined }, true)
        }
        onDeptChange={(dept) =>
          work.go(view === "analysis" ? "/analysis" : view === "erp" ? "/erp" : "/verify", { dept: dept === "전체 부서" ? undefined : dept, id: undefined, page: undefined }, true)
        }
      />
      {work.error ? <p className="mb-3 text-red">{work.error}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="grow text-[26px] tracking-[-1px]">{titles[view]}</h1>
        {view === "verify" ? (
          <Button type="button" onClick={() => work.go("/jobs")}>
            작업 목록으로
          </Button>
        ) : null}
      </div>
      <div className="mt-[18px] flex flex-wrap items-center gap-2">
        <input
          className={`${inputClass} min-w-[220px] flex-1`}
          placeholder="전표번호, 거래처, 날짜, 금액, 사유 검색"
          defaultValue={search}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              work.replaceQuery({ q: event.currentTarget.value.trim() || undefined, page: undefined, id: undefined });
            }
          }}
        />
        <Button
          type="button"
          tone="primary"
          onClick={() => {
            const input = document.querySelector<HTMLInputElement>('input[placeholder="전표번호, 거래처, 날짜, 금액, 사유 검색"]');
            work.replaceQuery({ q: input?.value.trim() || undefined, page: undefined, id: undefined });
          }}
        >
          검색
        </Button>
        <Button type="button" onClick={() => work.go(view === "analysis" ? "/analysis" : view === "erp" ? "/erp" : "/verify", { dept: undefined, q: undefined, filter: undefined, id: undefined, page: undefined }, true)}>
          초기화
        </Button>
        <select
          className="rounded-md border border-[#c9d4e1] bg-white px-[11px] py-[9px] font-normal text-ink"
          value={String(size)}
          onChange={(event) => work.replaceQuery({ size: event.target.value, page: undefined, id: undefined })}
        >
          <option value="10">10건씩</option>
          <option value="20">20건씩</option>
          <option value="50">50건씩</option>
        </select>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {modes.map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setFilter(mode)}
            className={`rounded-lg border px-[13px] py-2 font-semibold ${
              filter === mode ? "border-[#225fcc] bg-[#225fcc] text-white" : "border-[#d6e0eb] bg-white"
            }`}
          >
            {mode} {searched.filter((item) => matchesFilter(view, item, mode)).length}
          </button>
        ))}
      </div>

      {!list.length ? (
        <section className="mt-[18px] rounded-[14px] border border-line bg-white p-[21px]">검색 결과가 없습니다.</section>
      ) : view === "erp" ? (
        <>
          <section className="mt-[18px] overflow-auto rounded-[14px] border border-line bg-white p-[21px]">
            <table className="w-full border-collapse text-left whitespace-nowrap">
              <thead>
                <tr className="bg-[#f6f8fc] text-xs text-[#61728a]">
                  {["전표 · 거래 키", "거래처", "영수증", "ERP", "판정", "사유"].map((header) => (
                    <th key={header} className="border-b border-[#ebeff5] px-2.5 py-3">
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((item) => (
                  <tr
                    key={item.id}
                    className={`cursor-pointer ${selected?.id === item.id ? "bg-[#edf5ff]" : "hover:bg-[#edf5ff]"}`}
                    onClick={() => work.replaceQuery({ id: item.id })}
                  >
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">{item.displayKey || item.id}</td>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">{item.ai.shop || item.erp?.shop || "미확인"}</td>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">{formatCompareValue(item.ai.total, true)}</td>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">{formatCompareValue(item.erp?.total, true)}</td>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">
                      <JudgmentTag value={judgeDetail(item)} />
                    </td>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">{judgeReason(item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pager
              page={currentPage}
              pages={pages}
              total={filtered.length}
              onPage={(next) => work.replaceQuery({ page: String(next + 1), id: undefined })}
            />
          </section>
          {detail ? (
            <ComparePanel
              detail={detail}
              zoom={zoom}
              onZoom={() => setZoom((value) => (value === 1 ? 1.35 : 1))}
              onAnalysis={() => work.go("/analysis", { id: detail.id })}
              onVerify={() => work.go("/verify", { id: detail.id, filter: detail.status })}
              onApply={() =>
                run("권장값 반영", async () => {
                  const values: Record<string, unknown> = {};
                  for (const field of COMPARE_FIELDS) {
                    if (receiptValue(detail, field.key) !== erpValue(detail, field.key)) {
                      values[field.key] = receiptValue(detail, field.key);
                    }
                  }
                  if (detail.ai.total != null && detail.ai.vat != null) {
                    values.cost = detail.ai.total - detail.ai.vat;
                  }
                  if (!work.job) return;
                  await applyJobRecommended(work.job.id, detail.id);
                })
              }
            />
          ) : null}
        </>
      ) : (
        <div className="mt-[18px] grid grid-cols-[minmax(270px,34%)_1fr] gap-[15px] max-[1000px]:grid-cols-1">
          <section className="rounded-[14px] border border-line bg-white p-[21px]">
            {view === "verify" && filter === "검증 대기" ? (
              <Button
                type="button"
                onClick={() => {
                  const ids = list.filter((item) => judgeDetail(item) === "일치" && item.status === "검증 대기").map((item) => item.id);
                  if (!ids.length) {
                    setBusy("이 페이지에 일치하는 검증 대기 거래가 없습니다.");
                    return;
                  }
                  if (confirm(`${ids.length}건의 원본을 검토하고 완료 처리하시겠습니까?`)) {
                    run("일괄 확인", () => approveJobBulk(work.job!.id, ids, true));
                  }
                }}
              >
                현재 쪽 정상 건 일괄 확인
              </Button>
            ) : (
              <h2 className="text-[17px]">{view === "verify" ? filter : "영수증 목록"}</h2>
            )}
            {list.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setZoom(1);
                  work.replaceQuery({ id: item.id });
                }}
                className={`mt-2 block w-full rounded-lg border px-[13px] py-[9px] text-left ${
                  selected?.id === item.id ? "border-[#2773dc] bg-[#edf5ff]" : "border-[#d6e0eb] bg-white"
                }`}
              >
                {item.ai.shop || item.erp?.shop || "미확인"}　{formatCompareValue(item.ai.total, true)}
                <br />
                <small className="text-muted">
                  {item.displayKey || item.id} · {view === "verify" ? item.status : `${extractedCount(item)}/5 추출`}
                </small>
              </button>
            ))}
            <Pager
              page={currentPage}
              pages={pages}
              total={filtered.length}
              onPage={(next) => work.replaceQuery({ page: String(next + 1), id: undefined })}
            />
          </section>
          <section className="rounded-[14px] border border-line bg-white p-[21px]">
            {detail && view === "analysis" ? (
              <AnalysisPanel
                detail={detail}
                zoom={zoom}
                onZoom={() => setZoom((value) => (value === 1 ? 1.35 : 1))}
                onEdit={() => setEditOpen(true)}
                onCompare={() => work.go("/erp", { id: detail.id, filter: "전체" })}
              />
            ) : null}
            {detail && view === "verify" ? (
              <ReviewPanel
                detail={detail}
                memo={memo}
                busy={busy}
                onMemo={setMemo}
                onCompare={() => work.go("/erp", { id: detail.id, filter: "전체" })}
                onRequest={() => {
                  if (!memo.trim()) {
                    setBusy("검토 의견을 입력하세요.");
                    return;
                  }
                  run("수정 요청", () => requestJobEdit(work.job!.id, detail.id, memo.trim()));
                }}
                onApprove={() => {
                  if (!memo.trim()) {
                    setBusy("검토 의견을 입력하세요.");
                    return;
                  }
                  if (judgeDetail(detail) === "불일치") {
                    setBusy("불일치 항목을 먼저 정정하세요.");
                    return;
                  }
                  if (!confirm("원본과 전표를 확인했습니까?")) return;
                  run("검증 완료", () => approveJobTransaction(work.job!.id, detail.id, true, memo.trim()));
                }}
              />
            ) : null}
          </section>
        </div>
      )}
      {busy && busy !== "일괄 확인" && busy !== "수정 요청" && busy !== "검증 완료" && busy !== "권장값 반영" ? (
        <p className="mt-3 text-red">{busy}</p>
      ) : null}
      {editOpen && detail ? (
        <EditModal
          detail={detail}
          onClose={() => setEditOpen(false)}
          onSave={async (values, reason) => {
            await patchJobTransaction(work.job!.id, detail.id, { target: "ai", reason, values });
            await work.reload();
            setEditOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

function firstVerifyFilter(items: ReceiptDetail[]) {
  return VERIFY_STATUSES.find((status) => items.some((item) => item.status === status)) ?? "검증 대기";
}

function matchesFilter(view: BrowseView, item: ReceiptDetail, filter: string) {
  if (filter === "전체") return true;
  if (view === "analysis") return filter === "미인식 포함" ? hasUnread(item) : !hasUnread(item);
  if (view === "erp") {
    if (filter === "미매칭") return isUnmatched(item);
    if (filter === "중복 의심") return isDuplicate(item);
    return judgeDetail(item) === filter;
  }
  return item.status === filter;
}

function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (page: number) => void;
}) {
  return (
    <footer className="mt-4 flex justify-center gap-2">
      {page > 0 ? (
        <Button type="button" onClick={() => onPage(page - 1)}>
          이전
        </Button>
      ) : null}
      <span>
        {page + 1} / {pages} 페이지　{total}건
      </span>
      {page + 1 < pages ? (
        <Button type="button" onClick={() => onPage(page + 1)}>
          다음
        </Button>
      ) : null}
    </footer>
  );
}

const storedKeys = ["biz", "approval", "ex", "tax", "kind", "account", "sub", "project", "purpose", "note"] as const;

function StoredFields({ detail }: { detail: ReceiptDetail }) {
  return (
    <div className="mt-3">
      <h3 className="text-[15px]">제출 시 저장된 항목</h3>
      {storedKeys.map((key) => (
        <div key={key} className="flex items-center border-b border-[#edf1f7] py-[11px]">
          <span className="grow">{FIELD_LABELS[key] ?? key}</span>
          <b>{display(detail.employee[key], key)}</b>
        </div>
      ))}
      <div className="flex items-center border-b border-[#edf1f7] py-[11px]">
        <span className="grow">동반 인원</span>
        <b>{detail.employee.companions.length}명</b>
      </div>
      <div className="flex items-center border-b border-[#edf1f7] py-[11px]">
        <span className="grow">추가 증빙</span>
        <b>{detail.employee.evidence.length ? detail.employee.evidence.map((item) => item.name).join(" · ") : "없음"}</b>
      </div>
    </div>
  );
}

function Paper({ detail, zoom }: { detail: ReceiptDetail; zoom: number }) {
  return (
    <>
      <small className="text-muted">서버 등록 증빙 · {detail.imageUrl ? detail.id : "자료 없음"}</small>
      <div className="my-[15px] overflow-auto bg-[#e6ecf3] px-3 py-6">
        {detail.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={detail.imageUrl}
            alt="영수증 원본"
            className="mx-auto block max-w-[335px] bg-white shadow-[0_5px_14px_#21304c15]"
            style={{ width: `${Math.round(100 * zoom)}%` }}
          />
        ) : (
          <p className="text-center text-muted">원본 누락 의심</p>
        )}
      </div>
    </>
  );
}

function AnalysisPanel({
  detail,
  zoom,
  onZoom,
  onEdit,
  onCompare,
}: {
  detail: ReceiptDetail;
  zoom: number;
  onZoom: () => void;
  onEdit: () => void;
  onCompare: () => void;
}) {
  return (
    <>
      <div className="flex items-center gap-2">
        <h2 className="grow text-[17px]">증빙 원본 및 추출값</h2>
        <Button type="button" onClick={onZoom}>
          {zoom === 1 ? "확대" : "원래 크기"}
        </Button>
      </div>
      <Paper detail={detail} zoom={zoom} />
      {COMPARE_FIELDS.map((field) => (
        <div key={field.key} className="flex items-center border-b border-[#edf1f7] py-[13px]">
          <span className="grow">{field.label}</span>
          <b>{formatCompareValue(receiptValue(detail, field.key), field.money)}</b>
        </div>
      ))}
      <StoredFields detail={detail} />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" onClick={onEdit}>
          추출값 수정
        </Button>
        <Button type="button" tone="primary" onClick={onCompare}>
          전표 비교 →
        </Button>
      </div>
    </>
  );
}

function ComparePanel({
  detail,
  zoom,
  onZoom,
  onAnalysis,
  onVerify,
  onApply,
}: {
  detail: ReceiptDetail;
  zoom: number;
  onZoom: () => void;
  onAnalysis: () => void;
  onVerify: () => void;
  onApply: () => void;
}) {
  const judgment = judgeDetail(detail);
  return (
    <div className="mt-[18px] grid grid-cols-[1.35fr_1fr] gap-[15px] max-[1000px]:grid-cols-1" id="cmp">
      <section className="rounded-[14px] border border-line bg-white p-[21px]">
        <h2 className="text-[17px]">
          항목별 비교　
          <JudgmentTag value={judgment} />
        </h2>
        <p className="text-muted">{detail.displayKey || detail.id} · ERP − 영수증</p>
        <div className="mt-3 overflow-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#f6f8fc] text-xs text-[#61728a]">
                {["항목", "영수증", "ERP", "차이"].map((header) => (
                  <th key={header} className="border-b border-[#ebeff5] px-2.5 py-3">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARE_FIELDS.map((field) => {
                const left = receiptValue(detail, field.key);
                const right = erpValue(detail, field.key);
                const diff = field.money ? amountDiff(left, right) : null;
                const same = formatCompareValue(left, field.money) === formatCompareValue(right, field.money) && left != null && right != null;
                return (
                  <tr key={field.key}>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">{field.label}</td>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">{formatCompareValue(left, field.money)}</td>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">{formatCompareValue(right, field.money)}</td>
                    <td className="border-b border-[#ebeff5] px-2.5 py-3">
                      {judgment === "확인 필요" ? (
                        <JudgmentTag value="확인 필요" />
                      ) : same ? (
                        "일치"
                      ) : field.money && diff != null ? (
                        `${diff > 0 ? "+" : ""}${diff.toLocaleString("ko-KR")}원`
                      ) : (
                        "다름"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-[15px] rounded-[9px] bg-[#edf5ff] p-[15px] text-[#204f91]">
          {judgeReason(detail)}
          {judgment === "불일치" ? (
            <>
              <br />
              원본 확인 후 정정 권장
              {COMPARE_FIELDS.filter((field) => receiptValue(detail, field.key) !== erpValue(detail, field.key)).map((field) => (
                <div key={field.key}>
                  {field.label}　{formatCompareValue(erpValue(detail, field.key), field.money)} →{" "}
                  {formatCompareValue(receiptValue(detail, field.key), field.money)}
                </div>
              ))}
            </>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button type="button" onClick={onAnalysis}>
            AI 분석 결과
          </Button>
          <Button type="button" tone="primary" onClick={onVerify}>
            검증 확인 →
          </Button>
          {judgment === "불일치" ? (
            <Button type="button" onClick={onApply}>
              권장값 반영
            </Button>
          ) : null}
        </div>
      </section>
      <section className="rounded-[14px] border border-line bg-white p-[21px]">
        <Button type="button" onClick={onZoom}>
          {zoom === 1 ? "확대" : "원래 크기"}
        </Button>
        <Paper detail={detail} zoom={zoom} />
        <h2 className="text-[17px]">연결 전표 행</h2>
        {detail.erp?.rows?.length ? (
          detail.erp.rows.map((row) => (
            <div key={row.id} className="flex items-center border-b border-[#edf1f7] py-[13px]">
              <span className="grow">
                {row.id} · {row.account}
              </span>
              <b>{formatCompareValue(row.debit, true)}</b>
            </div>
          ))
        ) : (
          <p className="mt-3 text-muted">연결된 전표 없음</p>
        )}
      </section>
    </div>
  );
}

function ReviewPanel({
  detail,
  memo,
  busy,
  onMemo,
  onCompare,
  onRequest,
  onApprove,
}: {
  detail: ReceiptDetail;
  memo: string;
  busy: string;
  onMemo: (value: string) => void;
  onCompare: () => void;
  onRequest: () => void;
  onApprove: () => void;
}) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <StatusTag value={detail.status} />
        <JudgmentTag value={judgeDetail(detail)} />
      </div>
      <h1 className="mt-3 text-[26px] tracking-[-1px]">{detail.ai.shop || detail.erp?.shop || "미확인"}</h1>
      <p className="text-muted">
        {detail.department} · {detail.displayKey || detail.id}
      </p>
      <div className="mt-3 flex items-center border-b border-[#edf1f7] py-[13px]">
        <span className="grow">결제금액</span>
        <b>{formatCompareValue(detail.ai.total, true)}</b>
      </div>
      <StoredFields detail={detail} />
      <div className="mt-[15px] rounded-[9px] bg-[#edf5ff] p-[15px] text-[#204f91]">{judgeReason(detail)}</div>
      <div className="mt-3">
        <Button type="button" onClick={onCompare}>
          비교 근거 보기
        </Button>
      </div>
      {detail.status !== "검증 완료" ? (
        <>
          <label className="mt-3 block">
            검토 의견
            <textarea
              className={`${inputClass} mt-1 min-h-[88px]`}
              placeholder="수정 요청 또는 확인 근거"
              value={memo}
              onChange={(event) => onMemo(event.target.value)}
            />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" onClick={onRequest}>
              직원 수정 요청
            </Button>
            <Button type="button" tone="primary" onClick={onApprove}>
              검증 완료
            </Button>
          </div>
        </>
      ) : null}
      <h2 className="mt-5 text-[17px]">처리 이력</h2>
      {detail.history.length ? (
        detail.history.map((item, index) => (
          <div key={`${item.at}-${index}`} className="border-b border-[#edf1f7] py-[13px]">
            {item.at} · {item.action} · {item.note}
          </div>
        ))
      ) : (
        <p className="mt-2 text-muted">처리 기록이 없습니다.</p>
      )}
      {busy ? <p className="mt-3 text-red">{busy}</p> : null}
    </>
  );
}

function EditModal({
  detail,
  onClose,
  onSave,
}: {
  detail: ReceiptDetail;
  onClose: () => void;
  onSave: (values: Record<string, unknown>, reason: string) => Promise<void>;
}) {
  const [values, setValues] = useState<Record<CompareKey, string>>({
    date: detail.ai.date ?? "",
    shop: detail.ai.shop ?? "",
    total: detail.ai.total == null ? "" : String(detail.ai.total),
    supply: detail.ai.supply == null ? "" : String(detail.ai.supply),
    vat: detail.ai.vat == null ? "" : String(detail.ai.vat),
  });
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  return (
    <Modal
      title="AI 추출값 수정"
      onClose={onClose}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            닫기
          </Button>
          <Button
            type="button"
            tone="primary"
            onClick={async () => {
              if (!reason.trim()) {
                setError("수정 사유를 입력하세요.");
                return;
              }
              const next: Record<string, unknown> = {
                date: values.date || null,
                shop: values.shop || null,
                total: values.total === "" ? null : Number(values.total),
                supply: values.supply === "" ? null : Number(values.supply),
                vat: values.vat === "" ? null : Number(values.vat),
              };
              if ([next.total, next.supply, next.vat].some((value) => value != null && (!Number.isSafeInteger(value) || Number(value) < 0))) {
                setError("원 단위 금액을 확인하세요.");
                return;
              }
              await onSave(next, reason.trim());
            }}
          >
            저장 후 재판정
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        {COMPARE_FIELDS.map((field) => (
          <Field key={field.key} label={field.label}>
            <input
              className={inputClass}
              type={field.money ? "number" : field.key === "date" ? "date" : "text"}
              value={values[field.key]}
              onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))}
            />
          </Field>
        ))}
        <textarea
          className={`${inputClass} min-h-[72px]`}
          placeholder="수정 사유"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        {error ? <p className="text-red">{error}</p> : null}
      </div>
    </Modal>
  );
}
