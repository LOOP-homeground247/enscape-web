import { differs } from "@/lib/format";
import type { ReceiptDetail } from "@/lib/api/web";
import type { VerifyStatus } from "@/lib/web/types";

export const JUDGMENTS = ["일치", "불일치", "확인 필요"] as const;
export type Judgment = (typeof JUDGMENTS)[number];

export const COMPARE_FIELDS = [
  { key: "date", label: "결제일", money: false },
  { key: "shop", label: "거래처", money: false },
  { key: "total", label: "결제금액", money: true },
  { key: "supply", label: "과세 공급가액", money: true },
  { key: "vat", label: "부가세", money: true },
] as const;

export type CompareKey = (typeof COMPARE_FIELDS)[number]["key"];

export function receiptValue(detail: ReceiptDetail, key: CompareKey) {
  return detail.ai[key] ?? null;
}

export function erpValue(detail: ReceiptDetail, key: CompareKey) {
  return detail.erp?.[key] ?? null;
}

export function extractedCount(detail: ReceiptDetail) {
  return COMPARE_FIELDS.filter((field) => receiptValue(detail, field.key) != null).length;
}

export function hasUnread(detail: ReceiptDetail) {
  return COMPARE_FIELDS.some((field) => receiptValue(detail, field.key) == null);
}

export function judgeDetail(detail: ReceiptDetail): Judgment {
  if (detail.judgment) return detail.judgment;
  if (!detail.erp) return "확인 필요";
  if (hasUnread(detail) || COMPARE_FIELDS.some((field) => erpValue(detail, field.key) == null)) {
    return "확인 필요";
  }
  if (COMPARE_FIELDS.some((field) => differs(receiptValue(detail, field.key), erpValue(detail, field.key)))) {
    return "불일치";
  }
  return "일치";
}

export function judgeReason(detail: ReceiptDetail) {
  if (detail.requested) return detail.reason || "직원 수정 요청 진행 중";
  if (detail.reason) return detail.reason;
  if (!detail.erp) return "전표 누락 의심";
  if (hasUnread(detail)) return "미인식 항목 확인";
  const diffs = COMPARE_FIELDS.filter((field) =>
    differs(receiptValue(detail, field.key), erpValue(detail, field.key)),
  ).map((field) => field.label);
  if (diffs.length) return `${diffs.join(" · ")} 값 확인`;
  return "핵심 5항목 일치";
}

export function isUnmatched(detail: ReceiptDetail) {
  return Boolean(detail.unmatched) || !detail.erp || /누락|매칭/.test(detail.reason);
}

export function isDuplicate(detail: ReceiptDetail) {
  return Boolean(detail.duplicate) || /중복/.test(detail.reason);
}

export function workflowStatus(detail: ReceiptDetail): VerifyStatus {
  return detail.status;
}

export function formatCompareValue(value: unknown, moneyField: boolean) {
  if (value == null || value === "") return "미확인";
  if (moneyField) return `${Number(value).toLocaleString("ko-KR")}원`;
  return String(value);
}

export function amountDiff(receipt: unknown, erp: unknown) {
  if (receipt == null || erp == null || receipt === "" || erp === "") return null;
  return Number(erp) - Number(receipt);
}
