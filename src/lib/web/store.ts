import seedJson from "@/data/seed.json";
import { ApiError } from "@/lib/web/errors";
import {
  addHistory,
  applyInspection,
  getReasons,
  nowLabel,
  personStatus,
  taxFromAmounts,
} from "@/lib/web/rules";
import {
  ADMIN_EMPLOYEE_ID,
  ADMIN_KEY,
  DEMO_PASSWORD,
  FIELD_LABELS,
  type AnalysisValues,
  type EmployeeValues,
  type ErpValues,
  type ListFilters,
  type Person,
  type RawRow,
  type ReceiptRecord,
  type SeedData,
  type VerifyStatus,
  type WebUser,
} from "@/lib/web/types";

type Store = {
  people: Person[];
  records: ReceiptRecord[];
  rawHeaders: string[];
  rawRows: RawRow[];
  originalRows: RawRow[];
  sourceScope: string;
  batch: {
    running: boolean;
    checkedAt: string | null;
    number: number;
  };
};

const globalStore = globalThis as typeof globalThis & { yeonsuWebStore?: Store };

function clone<T>(value: T): T {
  return structuredClone(value);
}

function createStore(): Store {
  const seed = seedJson as SeedData;
  const store: Store = {
    people: clone(seed.people),
    records: clone(seed.records).map((record) => ({
      ...record,
      history: record.history ?? [],
      requested: Boolean(record.requested),
      reason: record.reason ?? "",
    })),
    rawHeaders: clone(seed.rawHeaders),
    rawRows: clone(seed.rawRows),
    originalRows: clone(seed.rawRows),
    sourceScope: seed.sourceScope,
    batch: { running: false, checkedAt: null, number: 0 },
  };
  runInspection(store);
  return store;
}

function getStore() {
  if (!globalStore.yeonsuWebStore) {
    globalStore.yeonsuWebStore = createStore();
  }
  return globalStore.yeonsuWebStore;
}

function runInspection(store: Store) {
  for (const record of store.records) {
    applyInspection(record);
  }
  store.batch.checkedAt = nowLabel();
  store.batch.number += 1;
  store.batch.running = false;
}

function personById(id: string) {
  return getStore().people.find((person) => person.id === id) ?? null;
}

function recordById(id: string) {
  return getStore().records.find((record) => record.id === id) ?? null;
}

function rawDate(row: RawRow) {
  const source = String(row[21] || row[0] || "");
  return source.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? "";
}

function matchesMonth(date: string | null | undefined, month?: string) {
  if (!month || month === "전체") {
    return true;
  }
  return (date ?? "").slice(0, 7) === month;
}

function matchesRegion(region: string | null | undefined, filter?: string) {
  if (!filter || filter === "전체") {
    return true;
  }
  return (region || "미확인") === filter;
}

function rawScope(filters: ListFilters, personId?: string) {
  return getStore().rawRows.filter((row) => {
    if (personId && String(row[5]) !== personId) {
      return false;
    }
    if (filters.dept && filters.dept !== "전체" && String(row[6]) !== filters.dept) {
      return false;
    }
    if (!matchesMonth(rawDate(row), filters.month)) {
      return false;
    }
    return true;
  });
}

function costRows(rows: RawRow[]) {
  return rows.filter(
    (row) => row[14] !== "부가세대급금" && row[14] !== "미지급금원화-법인카드",
  );
}

function filterRecords(records: ReceiptRecord[], filters: ListFilters) {
  return records.filter((record) => {
    const person = personById(record.person);
    if (filters.personId && record.person !== filters.personId) {
      return false;
    }
    if (!matchesMonth(record.ai.date, filters.month)) {
      return false;
    }
    if (!matchesRegion(record.ai.region, filters.region)) {
      return false;
    }
    if (filters.dept && filters.dept !== "전체" && person?.dept !== filters.dept) {
      return false;
    }
    if (filters.slip && filters.slip !== "전체" && record.slip !== filters.slip) {
      return false;
    }
    if (filters.status && filters.status !== "전체" && record.status !== filters.status) {
      return false;
    }
    if (filters.q) {
      const haystack = [
        record.ai.shop,
        record.ai.date,
        record.employee.purpose,
        record.slip,
        person?.name,
        person?.dept,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(filters.q.trim().toLowerCase())) {
        return false;
      }
    }
    return true;
  });
}

function toListItem(record: ReceiptRecord) {
  const person = personById(record.person);
  return {
    id: record.id,
    personId: record.person,
    personName: person?.name ?? "",
    slip: record.slip,
    date: record.ai.date,
    shop: record.ai.shop,
    account: record.employee.account,
    sub: record.employee.sub,
    region: record.ai.region,
    total: record.employee.total,
    status: record.status,
    reason: record.reason,
    purpose: record.employee.purpose,
  };
}

function toDetail(record: ReceiptRecord, siblings: ReceiptRecord[]) {
  const person = personById(record.person);
  const index = siblings.findIndex((item) => item.id === record.id);
  return {
    id: record.id,
    personId: record.person,
    personName: person?.name ?? "",
    department: person?.dept ?? "",
    slip: record.slip,
    imageUrl: record.img,
    status: record.status,
    reason: record.reason,
    requested: record.requested,
    ai: record.ai,
    employee: record.employee,
    erp: record.erp,
    history: record.history,
    neighbors: {
      prevId: index > 0 ? siblings[index - 1].id : null,
      nextId: index >= 0 && index < siblings.length - 1 ? siblings[index + 1].id : null,
    },
  };
}

function requireRecord(id: string) {
  const record = recordById(id);
  if (!record) {
    throw new ApiError(404, "NOT_FOUND", "영수증을 찾을 수 없습니다.");
  }
  return record;
}

function assertOwner(user: WebUser, record: ReceiptRecord) {
  if (!user.admin && record.person !== user.employeeId) {
    throw new ApiError(403, "FORBIDDEN", "이 영수증을 볼 권한이 없습니다.");
  }
}

function assertAdmin(user: WebUser) {
  if (!user.admin) {
    throw new ApiError(403, "FORBIDDEN", "관리자만 처리할 수 있습니다.");
  }
}

function assertEditable(record: ReceiptRecord) {
  if (record.status === "검증 완료") {
    throw new ApiError(409, "CONFLICT", "이미 검증이 완료된 영수증입니다.");
  }
}

function parseMoney(value: unknown) {
  if (value == null || value === "") {
    return null;
  }
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "금액을 확인해 주세요.");
  }
  return amount;
}

function parseText(value: unknown) {
  if (value == null) {
    return null;
  }
  const text = String(value).trim();
  return text ? text : null;
}

export function login(employeeId: string, password: string, role: string) {
  const id = employeeId.trim();
  if (!id || !password) {
    throw new ApiError(400, "VALIDATION_ERROR", "사원번호와 비밀번호를 입력해 주세요.");
  }
  if (password !== DEMO_PASSWORD) {
    throw new ApiError(401, "UNAUTHORIZED", "사원번호 또는 비밀번호를 확인해 주세요.");
  }
  if (role === "admin") {
    if (id !== ADMIN_EMPLOYEE_ID) {
      throw new ApiError(401, "UNAUTHORIZED", "사원번호 또는 비밀번호를 확인해 주세요.");
    }
    return { requiresAdminAuth: true as const, employeeId: id };
  }
  const person = personById(id);
  if (!person) {
    throw new ApiError(401, "UNAUTHORIZED", "사원번호 또는 비밀번호를 확인해 주세요.");
  }
  const user: WebUser = {
    id: person.id,
    employeeId: person.id,
    name: person.name,
    department: person.dept,
    role: "일반 사원",
    admin: false,
  };
  return { user };
}

export function verifyAdmin(employeeId: string, key: string) {
  if (employeeId.trim() !== ADMIN_EMPLOYEE_ID || key.trim() !== ADMIN_KEY) {
    throw new ApiError(401, "UNAUTHORIZED", "인증키가 일치하지 않습니다.");
  }
  const user: WebUser = {
    id: ADMIN_EMPLOYEE_ID,
    employeeId: ADMIN_EMPLOYEE_ID,
    name: "관리자",
    department: "재무회계팀",
    role: "관리자",
    admin: true,
  };
  return { user };
}

export function catalog() {
  const store = getStore();
  return {
    months: [...new Set(store.records.map((record) => record.ai.date?.slice(0, 7)).filter(Boolean))],
    departments: [...new Set(store.people.map((person) => person.dept))],
    regions: [...new Set(store.records.map((record) => record.ai.region || "미확인"))],
    people: store.people,
  };
}

export function batchStatus() {
  const store = getStore();
  return {
    running: store.batch.running,
    checkedAt: store.batch.checkedAt,
    number: store.batch.number,
    rawRowCount: store.rawRows.length,
    slipCount: new Set(store.rawRows.map((row) => row[1])).size,
    receiptCount: store.records.length,
    sourceScope: store.sourceScope,
  };
}

export function rerunBatch(user: WebUser) {
  assertAdmin(user);
  const store = getStore();
  store.batch.running = true;
  runInspection(store);
  return batchStatus();
}

export function listPeople(user: WebUser, filters: ListFilters) {
  assertAdmin(user);
  const store = getStore();
  const items = store.people
    .map((person) => {
      const receipts = filterRecords(
        store.records.filter((record) => record.person === person.id),
        { ...filters, status: undefined, q: undefined },
      );
      const raw = rawScope(filters, person.id);
      if (!raw.length && !receipts.length) {
        return null;
      }
      if (filters.region && filters.region !== "전체" && receipts.length === 0) {
        return null;
      }
      const status = receipts.length
        ? personStatus(receipts.map((record) => record.status))
        : ("확인 필요" as VerifyStatus);
      return {
        id: person.id,
        name: person.name,
        dept: person.dept,
        slipCount: new Set(raw.map((row) => row[1])).size,
        erpCostRowCount: costRows(raw).length,
        receiptCount: receipts.length,
        issueCount: receipts.filter((record) => record.status === "확인 필요").length,
        doneCount: receipts.filter((record) => record.status === "검증 완료").length,
        status,
        unlinked: receipts.length === 0,
        slips: raw.map((row) => String(row[1])),
      };
    })
    .filter((item) => item !== null)
    .filter((item) => !filters.status || filters.status === "전체" || item.status === filters.status)
    .filter((item) => {
      if (!filters.q) {
        return true;
      }
      const haystack = [item.name, item.dept, ...item.slips].join(" ").toLowerCase();
      return haystack.includes(filters.q.trim().toLowerCase());
    })
    .sort((left, right) => {
      const order = ["확인 필요", "검증 대기", "검증 완료"];
      return (
        order.indexOf(left.status) - order.indexOf(right.status) ||
        right.receiptCount - left.receiptCount
      );
    })
    .map((item) => ({
      id: item.id,
      name: item.name,
      dept: item.dept,
      slipCount: item.slipCount,
      erpCostRowCount: item.erpCostRowCount,
      receiptCount: item.receiptCount,
      issueCount: item.issueCount,
      doneCount: item.doneCount,
      status: item.status,
      unlinked: item.unlinked,
    }));

  return { items };
}

export function getPerson(user: WebUser, id: string, filters: ListFilters) {
  assertAdmin(user);
  const person = personById(id);
  if (!person) {
    throw new ApiError(404, "NOT_FOUND", "사원을 찾을 수 없습니다.");
  }
  const store = getStore();
  const receipts = filterRecords(
    store.records.filter((record) => record.person === id),
    filters,
  );
  const raw = rawScope(filters, id);
  return {
    person,
    status: receipts.length
      ? personStatus(receipts.map((record) => record.status))
      : "확인 필요",
    slipCount: new Set(raw.map((row) => row[1])).size,
    receiptCount: receipts.length,
    slips: [...new Set(raw.map((row) => String(row[1])))],
    regions: [
      ...new Set(
        store.records
          .filter((record) => record.person === id)
          .map((record) => record.ai.region || "미확인"),
      ),
    ],
    receipts: receipts.map(toListItem),
  };
}

export function listReceipts(user: WebUser, filters: ListFilters) {
  const store = getStore();
  const personId = user.admin ? filters.personId : user.employeeId;
  const records = filterRecords(store.records, { ...filters, personId });
  return { items: records.map(toListItem) };
}

export function getReceipt(user: WebUser, id: string, filters: ListFilters = {}) {
  const record = requireRecord(id);
  assertOwner(user, record);
  const siblings = filterRecords(
    getStore().records.filter((item) => item.person === record.person),
    { slip: filters.slip },
  );
  return toDetail(record, siblings.length ? siblings : [record]);
}

export function listErpRows(user: WebUser, filters: ListFilters) {
  const store = getStore();
  const personId = user.admin ? filters.personId : user.employeeId;
  const rows = rawScope(filters, personId);
  return {
    headers: store.rawHeaders,
    items: rows.map((row) => ({
      rowId: String(row[3]),
      slip: String(row[1]),
      account: String(row[14] ?? ""),
      sub: row[15] == null ? "" : String(row[15]),
      debit: typeof row[16] === "number" ? row[16] : Number(row[16] ?? 0),
      values: row,
    })),
    originalItems: store.originalRows
      .filter((row) => !personId || String(row[5]) === personId)
      .map((row) => row),
  };
}

export function approveReceipt(user: WebUser, id: string, confirmed: boolean, reason: string) {
  assertAdmin(user);
  const record = requireRecord(id);
  assertEditable(record);
  if (!confirmed) {
    throw new ApiError(400, "VALIDATION_ERROR", "확인란을 선택해 주세요.");
  }
  if (record.status === "확인 필요" && !reason.trim()) {
    throw new ApiError(400, "VALIDATION_ERROR", "확인 사유를 입력해 주세요.");
  }
  if (record.employee.evidenceRequired && record.employee.evidence.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "필수 추가 증빙이 첨부되지 않았습니다.");
  }
  if (record.requested) {
    throw new ApiError(409, "CONFLICT", "직원 수정 요청이 진행 중입니다.");
  }
  if (getReasons(record).some((issue) => issue.includes("불일치"))) {
    throw new ApiError(400, "VALIDATION_ERROR", "불일치 항목부터 수정해 주세요.");
  }
  record.status = "검증 완료";
  record.reason = "";
  record.requested = false;
  addHistory(record, "검증 완료", reason.trim() || "관리자 확인 완료", user.name);
  return getReceipt(user, id);
}

export function approveBulk(user: WebUser, ids: string[], confirmed: boolean) {
  assertAdmin(user);
  if (!confirmed) {
    throw new ApiError(400, "VALIDATION_ERROR", "확인란을 선택해 주세요.");
  }
  const targets = ids
    .map((id) => recordById(id))
    .filter((record): record is ReceiptRecord => Boolean(record && record.status === "검증 대기"));
  if (!targets.length) {
    throw new ApiError(400, "VALIDATION_ERROR", "검증 대기 건을 선택해 주세요.");
  }
  for (const record of targets) {
    record.status = "검증 완료";
    record.reason = "";
    record.requested = false;
    addHistory(record, "검증 완료", "일괄 검증 확인", user.name);
  }
  return { approvedIds: targets.map((record) => record.id) };
}

export function requestEdit(user: WebUser, id: string, message: string) {
  assertAdmin(user);
  const record = requireRecord(id);
  assertEditable(record);
  if (!message.trim()) {
    throw new ApiError(400, "VALIDATION_ERROR", "요청 내용을 입력해 주세요.");
  }
  record.status = "확인 필요";
  record.reason = `직원 수정 요청 중 · ${message.trim()}`;
  record.requested = true;
  addHistory(record, "직원 수정 요청", message.trim(), user.name);
  return getReceipt(user, id);
}

function applyEmployeeValues(
  record: ReceiptRecord,
  values: Record<string, unknown>,
  evidenceRequired?: boolean,
) {
  const numeric = new Set(["total", "supply", "ex", "vat"]);
  const keys = [
    "shop",
    "biz",
    "date",
    "approval",
    "total",
    "supply",
    "ex",
    "vat",
    "account",
    "sub",
    "purpose",
    "project",
    "note",
  ];
  const next = { ...record.employee };
  for (const key of keys) {
    if (!(key in values)) {
      continue;
    }
    if (numeric.has(key)) {
      (next as Record<string, unknown>)[key] = parseMoney(values[key]);
    } else {
      (next as Record<string, unknown>)[key] = parseText(values[key]) ?? "";
    }
  }
  if (next.total != null && next.vat != null && next.total < next.vat) {
    throw new ApiError(400, "VALIDATION_ERROR", "부가세가 총 결제금액보다 큽니다.");
  }
  next.cost = next.total != null && next.vat != null ? next.total - next.vat : null;
  if (typeof evidenceRequired === "boolean") {
    next.evidenceRequired = evidenceRequired;
  }
  return next;
}

export function patchReceipt(
  user: WebUser,
  id: string,
  target: string,
  reason: string,
  values: Record<string, unknown>,
  evidenceRequired?: boolean,
) {
  assertAdmin(user);
  const record = requireRecord(id);
  assertEditable(record);
  if (!reason.trim()) {
    throw new ApiError(400, "VALIDATION_ERROR", "정정 사유를 입력해 주세요.");
  }

  if (target === "employee") {
    const before = record.employee;
    record.employee = applyEmployeeValues(record, values, evidenceRequired);
    const changes = Object.keys(values)
      .filter((key) => before[key as keyof EmployeeValues] !== record.employee[key as keyof EmployeeValues])
      .map((key) => `${FIELD_LABELS[key] ?? key} 정정`);
    addHistory(record, "직접 수정", `${reason.trim()} / ${changes.join(", ")}`, user.name);
  } else if (target === "ai") {
    const before = { ...record.ai };
    const next: AnalysisValues = { ...record.ai };
    for (const key of ["shop", "biz", "date", "approval", "region", "address"] as const) {
      if (key in values) {
        next[key] = parseText(values[key]);
      }
    }
    for (const key of ["total", "supply", "ex", "vat"] as const) {
      if (key in values) {
        next[key] = parseMoney(values[key]);
      }
    }
    next.cost = next.total != null && next.vat != null ? next.total - next.vat : null;
    next.tax = taxFromAmounts(next.vat, next.ex);
    record.ai = next;
    addHistory(record, "AI 분석값 정정", reason.trim(), user.name);
    void before;
  } else if (target === "erp") {
    if (!record.erp) {
      throw new ApiError(400, "VALIDATION_ERROR", "연결된 ERP 전표가 없습니다.");
    }
    const next: ErpValues = { ...record.erp, rows: record.erp.rows.map((row) => ({ ...row })) };
    if ("shop" in values) next.shop = parseText(values.shop);
    if ("biz" in values) next.biz = parseText(values.biz);
    if ("date" in values) next.date = parseText(values.date);
    if ("supply" in values) next.supply = parseMoney(values.supply);
    if ("vat" in values) next.vat = parseMoney(values.vat);
    if ("cost" in values) next.cost = parseMoney(values.cost);
    if (next.supply != null && next.cost != null && next.supply > next.cost) {
      throw new ApiError(400, "VALIDATION_ERROR", "공급가액이 비용처리 금액보다 큽니다.");
    }
    next.total = next.cost != null && next.vat != null ? next.cost + next.vat : null;
    next.ex = next.supply != null && next.cost != null ? next.cost - next.supply : null;
    next.tax = taxFromAmounts(next.vat, next.ex);
    next.rows = next.rows.map((row, index) => ({
      ...row,
      shop: next.shop,
      biz: next.biz,
      debit: row.account === "부가세대급금" ? next.vat : index === 0 ? next.cost : row.debit,
      m2: row.account === "부가세대급금" ? next.supply : row.m2,
      m3: row.account === "부가세대급금" ? next.date : row.m3,
    }));
    const store = getStore();
    for (const row of next.rows) {
      const raw = store.rawRows.find((item) => item[3] === row.id);
      if (!raw) {
        continue;
      }
      raw[16] = row.debit;
      raw[15] = row.m2;
      raw[22] = row.shop;
      raw[23] = row.biz;
      if (row.account === "부가세대급금") {
        raw[26] = row.m3;
      } else if (next.date && /^\d{4}-\d{2}-\d{2}/.test(String(raw[21]))) {
        raw[21] = String(raw[21]).replace(/^\d{4}-\d{2}-\d{2}/, next.date);
      }
    }
    record.erp = next;
    addHistory(record, "가상 ERP 정정", reason.trim(), user.name);
  } else {
    throw new ApiError(400, "VALIDATION_ERROR", "수정 대상이 올바르지 않습니다.");
  }

  applyInspection(record);
  return getReceipt(user, id);
}

export async function resubmitReceipt(
  user: WebUser,
  id: string,
  payload: {
    reason?: string;
    values?: Record<string, unknown>;
    evidenceRequired?: boolean;
    confirmed?: boolean;
  },
  files: File[],
) {
  const record = requireRecord(id);
  assertOwner(user, record);
  if (user.admin) {
    throw new ApiError(403, "FORBIDDEN", "일반 사원만 재제출할 수 있습니다.");
  }
  if (!record.requested) {
    throw new ApiError(409, "CONFLICT", "수정 요청이 없는 영수증입니다.");
  }
  if (!payload.reason?.trim()) {
    throw new ApiError(400, "VALIDATION_ERROR", "수정 사유를 입력해 주세요.");
  }
  if (!payload.confirmed) {
    throw new ApiError(400, "VALIDATION_ERROR", "원본 및 입력값 확인란을 선택해 주세요.");
  }
  const next = applyEmployeeValues(record, payload.values ?? {}, payload.evidenceRequired);
  const evidence = [...next.evidence];
  for (const file of files) {
    const buffer = Buffer.from(await file.arrayBuffer());
    evidence.push({
      name: file.name,
      url: `data:${file.type || "application/octet-stream"};base64,${buffer.toString("base64")}`,
    });
  }
  next.evidence = evidence;
  if (next.evidenceRequired && next.evidence.length === 0) {
    throw new ApiError(400, "VALIDATION_ERROR", "필수 증빙을 첨부해 주세요.");
  }
  record.employee = next;
  record.requested = false;
  addHistory(record, "재제출", payload.reason.trim(), user.name);
  applyInspection(record);
  return getReceipt(user, id);
}
