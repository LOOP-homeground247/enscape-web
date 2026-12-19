import { FIELD_LABELS, type ReceiptRecord, type VerifyStatus } from "@/lib/web/types";

export function differs(left: unknown, right: unknown) {
  if (left == null || right == null || left === "" || right === "") {
    return false;
  }
  if (typeof left === "number" || typeof right === "number") {
    return Number(left) !== Number(right);
  }
  return String(left).trim().replace(/\s/g, "") !== String(right).trim().replace(/\s/g, "");
}

export function getReasons(record: ReceiptRecord) {
  const ai = record.ai;
  const employee = record.employee;
  const erp = record.erp;
  const issues: string[] = [];

  for (const key of ["biz", "date", "total", "supply", "ex", "vat", "cost"] as const) {
    if (differs(ai[key], employee[key])) {
      issues.push(`직원 ${FIELD_LABELS[key]} 불일치`);
    }
    if (differs(ai[key], erp?.[key])) {
      issues.push(`ERP ${FIELD_LABELS[key]} 불일치`);
    }
  }

  if (differs(ai.shop, erp?.shop) && ai.biz !== erp?.biz) {
    issues.push("ERP 거래처 확인");
  }
  if (!ai.biz || ai.vat == null || ai.supply == null || ai.ex == null) {
    issues.push("영수증 필수 항목/세금 구분 확인");
  }
  if (employee.evidenceRequired && employee.evidence.length === 0) {
    issues.push("추가 증빙 누락");
  }
  if (!erp) {
    issues.push("전표 매칭 필요");
  }
  if (
    employee.total != null &&
    employee.supply != null &&
    employee.ex != null &&
    employee.vat != null &&
    employee.total !== employee.supply + employee.ex + employee.vat
  ) {
    issues.push("합계 산식 불일치");
  }

  return [...new Set(issues)];
}

export function applyInspection(record: ReceiptRecord) {
  const issues = getReasons(record);
  if (record.requested) {
    issues.unshift("직원 수정 요청 진행 중");
  }
  if (record.status === "검증 완료" && issues.length === 0) {
    return;
  }
  record.status = issues.length ? "확인 필요" : "검증 대기";
  record.reason = issues.join(" · ");
}

export function personStatus(statuses: VerifyStatus[]): VerifyStatus {
  if (statuses.some((status) => status === "확인 필요")) {
    return "확인 필요";
  }
  if (statuses.some((status) => status === "검증 대기")) {
    return "검증 대기";
  }
  return statuses.length ? "검증 완료" : "확인 필요";
}

export function nowLabel() {
  return new Date().toLocaleString("ko-KR");
}

export function addHistory(record: ReceiptRecord, action: string, note: string, actor: string) {
  record.history.push({ action, note, actor, at: nowLabel() });
}

export function taxFromAmounts(vat: number | null, ex: number | null) {
  if (vat != null && vat > 0 && ex != null && ex > 0) {
    return "혼합";
  }
  if (vat != null && vat > 0 && ex === 0) {
    return "과세";
  }
  if (vat === 0) {
    return "비과세·면세 확인 필요";
  }
  return null;
}
