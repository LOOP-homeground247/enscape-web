"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ReceiptTable } from "@/components/receipt-table";
import { Button, Modal, PageHead, Panel, Pill, Toast, inputClass } from "@/components/ui";
import { ApiRequestError } from "@/lib/api/client";
import {
  approveBulk,
  fetchErpRows,
  fetchPerson,
  type PersonDetail,
} from "@/lib/api/web";
import { money, queryString } from "@/lib/format";
import { downloadRows } from "@/lib/xlsx";
import { VERIFY_STATUSES } from "@/lib/web/types";

export function PersonDetailScreen() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "dashboard";
  const [detail, setDetail] = useState<PersonDetail | null>(null);
  const [mode, setMode] = useState(from === "analysis" ? "analysis" : from === "verify" ? "verify" : "erp");
  const [search, setSearch] = useState("");
  const [slip, setSlip] = useState("전체");
  const [region, setRegion] = useState("전체");
  const [status, setStatus] = useState("전체");
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [allConfirm, setAllConfirm] = useState(false);
  const [erpOpen, setErpOpen] = useState(false);
  const [erpRows, setErpRows] = useState<Awaited<ReturnType<typeof fetchErpRows>> | null>(null);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const query = useMemo(
    () => queryString({ slip, region, q: search }),
    [slip, region, search],
  );

  useEffect(() => {
    let cancelled = false;
    fetchPerson(params.id, query)
      .then((next) => {
        if (!cancelled) setDetail(next);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof ApiRequestError ? caught.message : "사원 정보를 불러오지 못했습니다.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [params.id, query]);

  const receipts = (detail?.receipts ?? []).filter(
    (item) => status === "전체" || item.status === status,
  );

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(""), 2200);
  }

  async function openErp() {
    const rows = await fetchErpRows(queryString({ personId: params.id }));
    setErpRows(rows);
    setErpOpen(true);
  }

  async function commitBulk() {
    if (!allConfirm) {
      showToast("확인란을 선택해 주세요.");
      return;
    }
    try {
      await approveBulk([...checked], true);
      setChecked(new Set());
      setConfirmOpen(false);
      setAllConfirm(false);
      const next = await fetchPerson(params.id, query);
      setDetail(next);
      showToast("선택 건 검증 완료");
    } catch (caught) {
      showToast(caught instanceof ApiRequestError ? caught.message : "검증하지 못했습니다.");
    }
  }

  if (!detail) {
    return <p className="text-muted">{error || "불러오는 중…"}</p>;
  }

  return (
    <>
      <Link href={`/${from === "mine" ? "dashboard" : from}`} className="mb-[11px] inline-block text-blue">
        ← 사원별 검증 목록
      </Link>
      <PageHead
        title={`${detail.person.name} · ${detail.person.dept}`}
        description={`전표 ${detail.slipCount}건 · 연결 영수증 ${detail.receiptCount}건`}
        actions={
          <>
            <Pill status={detail.status} />
            <Button type="button" onClick={openErp}>
              ERP 원본 전체 행
            </Button>
          </>
        }
      />
      <div className="mb-[22px] grid grid-cols-3 gap-3.5 max-[760px]:gap-1.5">
        {VERIFY_STATUSES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setStatus((current) => (current === item ? "전체" : item))}
            className={`flex items-center justify-between gap-2.5 rounded-[9px] border border-line bg-white px-5 py-[17px] text-left ${
              item === "확인 필요" ? "bg-[#fff0ef] text-red" : ""
            } ${item === "검증 완료" ? "bg-[#edf7ef] text-green" : ""} ${
              status === item ? "outline outline-2 outline-blue" : ""
            }`}
          >
            <span>{item}</span>
            <span className="text-[30px] leading-[1.1] font-[750]">
              {detail.receipts.filter((receipt) => receipt.status === item).length}
              <small className="ml-[3px] text-[13px] font-medium">건</small>
            </span>
          </button>
        ))}
      </div>
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3 px-[19px] py-[17px]">
          <div className="flex flex-wrap gap-2">
            {[
              ["analysis", "AI 분석 결과"],
              ["erp", "전표 비교"],
              ["verify", "검증 확인"],
            ].map(([key, label]) => (
              <Button
                key={key}
                type="button"
                tone={mode === key ? "primary" : "default"}
                onClick={() => setMode(key)}
              >
                {label}
              </Button>
            ))}
          </div>
          <Button
            type="button"
            tone="primary"
            onClick={() => {
              const pending = receipts.filter(
                (item) => checked.has(item.id) && item.status === "검증 대기",
              );
              if (!pending.length) {
                showToast("검증 대기 건을 선택해 주세요.");
                return;
              }
              setConfirmOpen(true);
            }}
          >
            선택 건 검증 확인
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-[19px] pb-[15px]">
          <input
            className={`${inputClass} min-w-[150px] flex-1`}
            placeholder="거래처 · 결제일 검색"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select className={`${inputClass} max-w-[185px]`} value={slip} onChange={(e) => setSlip(e.target.value)}>
            {["전체", ...detail.slips].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            className={`${inputClass} max-w-[185px]`}
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            {["전체", ...detail.regions].map((item) => (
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
        <ReceiptTable
          receipts={receipts}
          admin
          grouped
          selectable
          checked={checked}
          from={`people/${params.id}`}
          onToggle={(id, value) => {
            setChecked((current) => {
              const next = new Set(current);
              if (value) next.add(id);
              else next.delete(id);
              return next;
            });
          }}
          onToggleAll={(value) => {
            setChecked(
              value
                ? new Set(receipts.filter((item) => item.status === "검증 대기").map((item) => item.id))
                : new Set(),
            );
          }}
        />
      </Panel>
      <p className="px-4 py-[11px] text-xs text-muted">
        연결된 영수증을 검증합니다. 미연결 전표는 ERP 원본 전체 행에서 확인할 수 있습니다.
      </p>

      {confirmOpen ? (
        <Modal
          title="선택 건 검증 확인"
          onClose={() => setConfirmOpen(false)}
          footer={
            <>
              <Button type="button" onClick={() => setConfirmOpen(false)}>
                취소
              </Button>
              <Button type="button" tone="primary" onClick={commitBulk}>
                검증 확인
              </Button>
            </>
          }
        >
          <p>{checked.size}건의 원본 및 비교 결과를 확인했습니까?</p>
          <label className="mt-3 flex items-center gap-[7px] text-[13px]">
            <input
              type="checkbox"
              checked={allConfirm}
              onChange={(event) => setAllConfirm(event.target.checked)}
            />
            선택한 모든 영수증과 ERP 비교 결과를 확인했습니다.
          </label>
        </Modal>
      ) : null}

      {erpOpen && erpRows ? (
        <Modal
          title={`가상 ERP 현재 전표 · ${detail.person.name}`}
          onClose={() => setErpOpen(false)}
          footer={
            <>
              <Button type="button" onClick={() => setErpOpen(false)}>
                닫기
              </Button>
              <Button
                type="button"
                tone="primary"
                onClick={() =>
                  downloadRows(
                    [erpRows.headers, ...erpRows.items.map((item) => item.values)],
                    "영수짝_가상ERP_전표.xlsx",
                  )
                }
              >
                현재 ERP 엑셀 내보내기
              </Button>
            </>
          }
        >
          <div className="max-h-[53vh] overflow-auto">
            <table className="w-full text-left text-[13px]">
              <thead>
                <tr>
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
