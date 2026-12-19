"use client";

import { useEffect, useMemo, useState } from "react";
import { ReceiptTable } from "@/components/receipt-table";
import { Button, Modal, PageHead, Panel, Toast, inputClass } from "@/components/ui";
import { ApiRequestError } from "@/lib/api/client";
import {
  fetchCatalog,
  fetchErpRows,
  fetchReceipt,
  fetchReceipts,
  type Catalog,
  type ReceiptListItem,
} from "@/lib/api/web";
import { labelOf, queryString } from "@/lib/format";
import { downloadRows } from "@/lib/xlsx";
import { VERIFY_STATUSES } from "@/lib/web/types";

const exportFields = [
  "date",
  "shop",
  "biz",
  "approval",
  "total",
  "supply",
  "ex",
  "vat",
  "cost",
  "tax",
  "account",
  "sub",
  "project",
  "purpose",
  "region",
  "note",
  "status",
] as const;

export default function MinePage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [receipts, setReceipts] = useState<ReceiptListItem[]>([]);
  const [month, setMonth] = useState("전체");
  const [region, setRegion] = useState("전체");
  const [status, setStatus] = useState("전체");
  const [search, setSearch] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [selectedFields, setSelectedFields] = useState<string[]>([...exportFields]);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  const query = useMemo(
    () => queryString({ month, region, q: search }),
    [month, region, search],
  );

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchCatalog(), fetchReceipts(query)])
      .then(([nextCatalog, nextReceipts]) => {
        if (cancelled) return;
        setCatalog(nextCatalog);
        setReceipts(nextReceipts.items);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof ApiRequestError ? caught.message : "사용 내역을 불러오지 못했습니다.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const visible = receipts.filter((item) => status === "전체" || item.status === status);

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(""), 2200);
  }

  async function exportExcel() {
    if (!selectedFields.length) {
      showToast("내보낼 항목을 선택해 주세요.");
      return;
    }
    const details = await Promise.all(visible.map((item) => fetchReceipt(item.id)));
    const rows = [
      selectedFields.map((key) => (key === "status" ? "검증 상태" : labelOf(key))),
      ...details.map((detail) =>
        selectedFields.map((key) =>
          key === "status" ? detail.status : (detail.employee[key as keyof typeof detail.employee] ?? ""),
        ),
      ),
    ];
    downloadRows(rows, "영수짝_내사용내역.xlsx");
    setExportOpen(false);
    showToast("엑셀 파일을 다운로드합니다.");
  }

  async function exportErp() {
    const [details, erp] = await Promise.all([
      Promise.all(receipts.map((item) => fetchReceipt(item.id))),
      fetchErpRows(""),
    ]);
    const rows: unknown[][] = [erp.headers];
    for (const detail of details) {
      for (const line of detail.erp?.rows ?? []) {
        const raw = erp.items.find((item) => item.rowId === line.id)?.values;
        if (!raw) continue;
        const next = [...raw];
        next[22] = detail.employee.shop;
        next[23] = detail.employee.biz;
        if (line.account === "부가세대급금") {
          next[15] = detail.employee.supply;
          next[16] = detail.employee.vat;
          next[26] = detail.employee.date;
        } else {
          next[14] = detail.employee.account;
          next[15] = detail.employee.sub;
          next[16] = detail.employee.cost;
        }
        rows.push(next);
      }
    }
    downloadRows(rows, "영수짝_ERP입력양식.xlsx");
    showToast("엑셀 파일을 다운로드합니다.");
  }

  return (
    <>
      <PageHead
        title="내 사용 내역"
        description="모바일에서 제출한 영수증을 조회합니다."
        actions={
          <>
            <Button type="button" onClick={exportErp}>
              ERP 양식 내보내기
            </Button>
            <Button type="button" tone="primary" onClick={() => setExportOpen(true)}>
              엑셀 내보내기
            </Button>
          </>
        }
      />
      {error ? <p className="mb-3 text-red">{error}</p> : null}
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
              {receipts.filter((receipt) => receipt.status === item).length}
              <small className="ml-[3px] text-[13px] font-medium">건</small>
            </span>
          </button>
        ))}
      </div>
      <Panel>
        <div className="px-[19px] py-[17px]">
          <h2 className="text-lg">사용 내역</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-[19px] pb-[15px]">
          <input
            className={`${inputClass} min-w-[150px] flex-1`}
            placeholder="거래처 · 결제일 검색"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select className={`${inputClass} max-w-[185px]`} value={month} onChange={(e) => setMonth(e.target.value)}>
            {["전체", ...(catalog?.months ?? [])].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
          <select
            className={`${inputClass} max-w-[185px]`}
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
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
        <ReceiptTable receipts={visible} admin={false} from="mine" />
      </Panel>

      {exportOpen ? (
        <Modal
          title="엑셀 내보내기"
          onClose={() => setExportOpen(false)}
          footer={
            <>
              <Button type="button" onClick={() => setExportOpen(false)}>
                취소
              </Button>
              <Button type="button" tone="primary" onClick={exportExcel}>
                엑셀 다운로드
              </Button>
            </>
          }
        >
          <p className="mb-3 text-muted">내 사용 내역에서 내보낼 항목을 선택하세요.</p>
          <div className="grid grid-cols-1 gap-2 min-[761px]:grid-cols-2">
            {exportFields.map((key) => (
              <label key={key} className="flex items-center gap-[7px] text-[13px]">
                <input
                  type="checkbox"
                  checked={selectedFields.includes(key)}
                  onChange={(event) =>
                    setSelectedFields((current) =>
                      event.target.checked ? [...current, key] : current.filter((item) => item !== key),
                    )
                  }
                />
                {key === "status" ? "검증 상태" : labelOf(key)}
              </label>
            ))}
          </div>
        </Modal>
      ) : null}
      <Toast message={toast} />
    </>
  );
}
