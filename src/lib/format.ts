import { FIELD_LABELS } from "@/lib/web/types";

export function money(value: number | null | undefined) {
  return value == null ? "미확인" : `${Number(value).toLocaleString("ko-KR")}원`;
}

const TAX_LABELS: Record<string, string> = {
  unknown: "미확인",
  taxable: "과세",
  exempt: "면세",
  mixed: "과세·면세 혼합",
  foreign: "해외 거래",
};

export function display(value: unknown, key?: string) {
  if (value == null || value === "") {
    return "미기재";
  }
  if (key && ["total", "supply", "ex", "vat", "cost"].includes(key)) {
    return money(Number(value));
  }
  if (key === "tax") {
    return TAX_LABELS[String(value)] ?? String(value);
  }
  return String(value);
}

export function labelOf(key: string) {
  return FIELD_LABELS[key] ?? key;
}

export function differs(left: unknown, right: unknown) {
  if (left == null || right == null || left === "" || right === "") {
    return false;
  }
  if (typeof left === "number" || typeof right === "number") {
    return Number(left) !== Number(right);
  }
  return String(left).trim().replace(/\s/g, "") !== String(right).trim().replace(/\s/g, "");
}

export function queryString(params: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value && value !== "전체") {
      search.set(key, value);
    }
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
