import { apiFetch, apiJson, clearToken, saveToken } from "@/lib/api/client";
import type {
  AnalysisValues,
  EmployeeValues,
  ErpValues,
  HistoryItem,
  Person,
  VerifyStatus,
  WebUser,
} from "@/lib/web/types";

export type AuthSuccess = {
  token: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: WebUser;
};

export type Catalog = {
  months: string[];
  departments: string[];
  regions: string[];
  people: Person[];
};

export type BatchStatus = {
  running: boolean;
  checkedAt: string | null;
  number: number;
  rawRowCount: number;
  slipCount: number;
  receiptCount: number;
  sourceScope: string;
};

export type PersonSummary = {
  id: string;
  name: string;
  dept: string;
  slipCount: number;
  erpCostRowCount: number;
  receiptCount: number;
  issueCount: number;
  doneCount: number;
  status: VerifyStatus;
  unlinked: boolean;
};

export type ReceiptListItem = {
  id: string;
  personId: string;
  personName: string;
  slip: string;
  date: string | null;
  shop: string | null;
  account: string;
  sub: string;
  region: string | null;
  total: number | null;
  status: VerifyStatus;
  reason: string;
  purpose: string;
};

export type ReceiptDetail = {
  id: string;
  personId: string;
  personName: string;
  department: string;
  slip: string;
  imageUrl: string | null;
  status: VerifyStatus;
  reason: string;
  requested: boolean;
  ai: AnalysisValues;
  employee: EmployeeValues;
  erp: ErpValues | null;
  history: HistoryItem[];
  neighbors: { prevId: string | null; nextId: string | null };
};

export type PersonDetail = {
  person: Person;
  status: VerifyStatus;
  slipCount: number;
  receiptCount: number;
  slips: string[];
  regions: string[];
  receipts: ReceiptListItem[];
};

export type ErpRowsResponse = {
  headers: string[];
  items: Array<{
    rowId: string;
    slip: string;
    account: string;
    sub: string;
    debit: number;
    values: Array<string | number | boolean | null>;
  }>;
  originalItems: Array<Array<string | number | boolean | null>>;
};

export async function login(input: {
  employeeId: string;
  password: string;
  role: "employee" | "admin";
}) {
  const result = await apiJson<AuthSuccess | { requiresAdminAuth: true; employeeId: string }>(
    "/api/web/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  if ("token" in result) {
    saveToken(result.token);
  }
  return result;
}

export async function verifyAdmin(input: { employeeId: string; key: string }) {
  const result = await apiJson<AuthSuccess>("/api/web/auth/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  saveToken(result.token);
  return result;
}

export async function logout() {
  clearToken();
  await fetch("/api/web/auth/logout", { method: "POST", credentials: "include" });
}

export async function fetchMe() {
  return apiJson<WebUser>("/api/web/me");
}

export function fetchCatalog() {
  return apiJson<Catalog>("/api/web/catalog");
}

export function fetchBatch() {
  return apiJson<BatchStatus>("/api/web/batch");
}

export function rerunBatch() {
  return apiJson<BatchStatus>("/api/web/batch", { method: "POST" });
}

export function fetchPeople(query: string) {
  return apiJson<{ items: PersonSummary[] }>(`/api/web/people${query}`);
}

export function fetchPerson(id: string, query: string) {
  return apiJson<PersonDetail>(`/api/web/people/${id}${query}`);
}

export function fetchReceipts(query: string) {
  return apiJson<{ items: ReceiptListItem[] }>(`/api/web/receipts${query}`);
}

export function fetchReceipt(id: string, query = "") {
  return apiJson<ReceiptDetail>(`/api/web/receipts/${id}${query}`);
}

export function fetchErpRows(query: string) {
  return apiJson<ErpRowsResponse>(`/api/web/erp-rows${query}`);
}

export function approveReceipt(id: string, confirmed: boolean, reason: string) {
  return apiJson<ReceiptDetail>(`/api/web/receipts/${id}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ confirmed, reason }),
  });
}

export function approveBulk(ids: string[], confirmed: boolean) {
  return apiJson<{ approvedIds: string[] }>("/api/web/receipts/approve-bulk", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, confirmed }),
  });
}

export function requestEdit(id: string, message: string) {
  return apiJson<ReceiptDetail>(`/api/web/receipts/${id}/request-edit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
}

export function patchReceipt(
  id: string,
  body: {
    target: "employee" | "ai" | "erp";
    reason: string;
    values: Record<string, unknown>;
    evidenceRequired?: boolean;
  },
) {
  return apiJson<ReceiptDetail>(`/api/web/receipts/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function resubmitReceipt(id: string, form: FormData) {
  const response = await apiFetch(`/api/web/receipts/${id}/resubmit`, {
    method: "POST",
    body: form,
  });
  return (await response.json()) as ReceiptDetail;
}
