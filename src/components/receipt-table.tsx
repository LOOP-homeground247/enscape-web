"use client";

import { useRouter } from "next/navigation";
import { Pill } from "@/components/ui";
import { money } from "@/lib/format";
import type { ReceiptListItem } from "@/lib/api/web";

export function ReceiptTable({
  receipts,
  admin,
  grouped,
  selectable,
  checked,
  onToggle,
  onToggleAll,
  from,
}: {
  receipts: ReceiptListItem[];
  admin: boolean;
  grouped?: boolean;
  selectable?: boolean;
  checked?: Set<string>;
  onToggle?: (id: string, checked: boolean) => void;
  onToggleAll?: (checked: boolean) => void;
  from: string;
}) {
  const router = useRouter();
  const groups = grouped ? [...new Set(receipts.map((item) => item.slip))] : ["all"];

  return (
    <>
      {groups.map((group) => {
        const rows = receipts.filter((item) => group === "all" || item.slip === group);
        return (
          <div key={group}>
            {group !== "all" ? (
              <div className="flex items-center justify-between bg-[#f8fafc] px-[15px] py-2.5">
                <b>전표 {group}</b>
                <small>
                  {rows.length}건 · {money(rows.reduce((sum, item) => sum + (item.total ?? 0), 0))}
                </small>
              </div>
            ) : null}
            <div className="overflow-auto">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-[#eef2f7] text-[#526478]">
                    {selectable ? (
                      <th className="border-b border-[#dce3eb] px-[13px] py-3">
                        <input
                          type="checkbox"
                          aria-label="전체 선택"
                          onChange={(event) => onToggleAll?.(event.target.checked)}
                        />
                      </th>
                    ) : null}
                    <th className="border-b border-[#dce3eb] px-[13px] py-3">결제일자</th>
                    <th className="border-b border-[#dce3eb] px-[13px] py-3">거래처</th>
                    <th className="border-b border-[#dce3eb] px-[13px] py-3">계정과목 / 세부계정</th>
                    {admin ? <th className="border-b border-[#dce3eb] px-[13px] py-3">사용 지역</th> : null}
                    <th className="border-b border-[#dce3eb] px-[13px] py-3 text-right">총 결제금액</th>
                    <th className="border-b border-[#dce3eb] px-[13px] py-3">상태</th>
                    {admin ? <th className="border-b border-[#dce3eb] px-[13px] py-3">확인 필요 사유</th> : null}
                    <th className="border-b border-[#dce3eb] px-[13px] py-3" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item) => (
                    <tr
                      key={item.id}
                      className={`cursor-pointer ${
                        item.status === "확인 필요"
                          ? "bg-[#fff0ef]"
                          : item.status === "검증 완료"
                            ? "bg-[#f0f8f1]"
                            : "bg-white"
                      }`}
                      onClick={() => router.push(`/receipts/${item.id}?from=${from}`)}
                    >
                      {selectable ? (
                        <td
                          className="border-b border-[#dce3eb] px-[13px] py-3"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label="검증 선택"
                            checked={checked?.has(item.id) ?? false}
                            disabled={item.status !== "검증 대기"}
                            onChange={(event) => onToggle?.(item.id, event.target.checked)}
                          />
                        </td>
                      ) : null}
                      <td className="border-b border-[#dce3eb] px-[13px] py-3">{item.date}</td>
                      <td className="border-b border-[#dce3eb] px-[13px] py-3 font-bold">{item.shop}</td>
                      <td className="border-b border-[#dce3eb] px-[13px] py-3">
                        {item.account}
                        <div className="text-xs text-[#748298]">{item.sub}</div>
                      </td>
                      {admin ? (
                        <td className="border-b border-[#dce3eb] px-[13px] py-3">
                          {item.region || "미확인"}
                        </td>
                      ) : null}
                      <td className="border-b border-[#dce3eb] px-[13px] py-3 text-right">
                        {money(item.total)}
                      </td>
                      <td className="border-b border-[#dce3eb] px-[13px] py-3">
                        <Pill status={item.status} />
                      </td>
                      {admin ? (
                        <td className="border-b border-[#dce3eb] px-[13px] py-3">
                          {item.status === "확인 필요" ? item.reason : "—"}
                        </td>
                      ) : null}
                      <td className="border-b border-[#dce3eb] px-[13px] py-3 text-right text-[#677b92]">
                        ›
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}
      {receipts.length === 0 ? (
        <div className="p-[35px] text-center text-muted">조회 결과가 없습니다.</div>
      ) : null}
      <div className="px-[18px] py-3 text-xs text-muted">총 {receipts.length}건</div>
    </>
  );
}
