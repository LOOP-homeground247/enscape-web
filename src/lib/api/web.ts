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
  judgment?: "일치" | "불일치" | "확인 필요";
  unmatched?: boolean;
  duplicate?: boolean;
  displayKey?: string;
  receiptId?: string | null;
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
  username: string;
  password: string;
  role: "employee" | "admin";
}) {
  const result = await apiJson<AuthSuccess>("/api/web/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  saveToken(result.token);
  return result;
}

export async function verifyAdmin(input: { username: string; key: string }) {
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

export type VerifyJobSummary = {
  id: string;
  name: string;
  month: string;
  dept: string;
  scope: string;
  state: string;
  failReason: string;
  progress: number;
  progressLabel: string;
  receiptCount: number;
  slipCount: number;
  transactionCount: number;
  statusCounts: Record<string, number>;
  createdAt: string | null;
};

export type JobPreview = {
  month: string;
  dept: string;
  receiptCount: number;
  empty: boolean;
  failed: boolean;
};

export type DashboardResponse = {
  job: VerifyJobSummary;
  total: number;
  judgments: Record<string, number>;
  unmatched: number;
  duplicate: number;
  done: number;
  progressPct: number;
  departments: Array<{ dept: string; all: number; 일치: number; 불일치: number; "확인 필요": number }>;
  priority: Array<{
    id: string;
    displayKey: string;
    shop: string | null;
    judgment: "일치" | "불일치" | "확인 필요";
    reason: string;
  }>;
};

export function fetchJobs(page = 1, size = 20) {
  return apiJson<{ items: VerifyJobSummary[]; page: number; size: number; total: number }>(
    `/api/web/jobs?page=${page}&size=${size}`,
  );
}

export async function fetchAllJobs() {
  const first = await fetchJobs(1, 50);
  const items = [...first.items];
  const pages = Math.max(1, Math.ceil(first.total / (first.size || 50)));
  for (let page = 2; page <= pages; page += 1) {
    const next = await fetchJobs(page, 50);
    items.push(...next.items);
  }
  return items;
}

export function fetchJobsCatalog() {
  return apiJson<{ months: string[]; departments: string[] }>("/api/web/jobs/catalog");
}

export function fetchJobPreview(month: string, dept: string) {
  const params = new URLSearchParams({ month, dept });
  return apiJson<JobPreview>(`/api/web/jobs/preview?${params.toString()}`);
}

export async function createVerifyJob(form: FormData) {
  const response = await apiFetch("/api/web/jobs", { method: "POST", body: form });
  return (await response.json()) as VerifyJobSummary;
}

export function rerunVerifyJob(jobId: string) {
  return apiJson<VerifyJobSummary>(`/api/web/jobs/${jobId}/rerun`, { method: "POST" });
}

export function fetchJobDashboard(jobId: string, dept?: string) {
  const query = dept && dept !== "전체 부서" ? `?dept=${encodeURIComponent(dept)}` : "";
  return apiJson<DashboardResponse>(`/api/web/jobs/${jobId}/dashboard${query}`);
}

export function fetchJobTransactions(
  jobId: string,
  query: {
    view?: string;
    dept?: string;
    filter?: string;
    q?: string;
    page?: number;
    size?: number;
  } = {},
) {
  const params = new URLSearchParams();
  if (query.view) params.set("view", query.view);
  if (query.dept && query.dept !== "전체 부서") params.set("dept", query.dept);
  if (query.filter) params.set("filter", query.filter);
  if (query.q) params.set("q", query.q);
  params.set("page", String(query.page ?? 1));
  params.set("size", String(query.size ?? 50));
  return apiJson<{
    items: ReceiptDetail[];
    page: number;
    size: number;
    total: number;
    filterCounts: Record<string, number>;
  }>(`/api/web/jobs/${jobId}/transactions?${params.toString()}`);
}

export function fetchJobTransaction(jobId: string, txId: string) {
  return apiJson<ReceiptDetail>(`/api/web/jobs/${jobId}/transactions/${txId}`);
}

export function patchJobTransaction(
  jobId: string,
  txId: string,
  body: { target: "ai" | "erp"; reason: string; values: Record<string, unknown> },
) {
  return apiJson<ReceiptDetail>(`/api/web/jobs/${jobId}/transactions/${txId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

export function applyJobRecommended(jobId: string, txId: string, reason = "권장값 반영") {
  return apiJson<ReceiptDetail>(`/api/web/jobs/${jobId}/transactions/${txId}/apply-recommended`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason }),
  });
}

export function approveJobTransaction(jobId: string, txId: string, confirmed: boolean, reason: string) {
  return apiJson<ReceiptDetail>(`/api/web/jobs/${jobId}/transactions/${txId}/approve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ confirmed, reason }),
  });
}

export function approveJobBulk(jobId: string, ids: string[], confirmed: boolean) {
  return apiJson<{ approvedIds: string[] }>(`/api/web/jobs/${jobId}/transactions/approve-bulk`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, confirmed }),
  });
}

export function requestJobEdit(jobId: string, txId: string, message: string) {
  return apiJson<ReceiptDetail>(`/api/web/jobs/${jobId}/transactions/${txId}/request-edit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
}

export async function exportVerifyJob(jobId: string) {
  const response = await apiFetch(`/api/web/jobs/${jobId}/export`);
  const blob = await response.blob();
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "영수짝.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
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
