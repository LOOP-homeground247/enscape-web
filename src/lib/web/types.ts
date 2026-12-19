export const VERIFY_STATUSES = ["검증 대기", "확인 필요", "검증 완료"] as const;

export type VerifyStatus = (typeof VERIFY_STATUSES)[number];

export type Person = {
  id: string;
  name: string;
  dept: string;
};

export type Companion = [string, string, string];

export type EvidenceFile = {
  name: string;
  url: string;
};

export type AnalysisValues = {
  shop: string | null;
  biz: string | null;
  date: string | null;
  total: number | null;
  supply: number | null;
  ex: number | null;
  vat: number | null;
  cost: number | null;
  approval: string | null;
  region: string | null;
  address: string | null;
  kind: string | null;
  tax: string | null;
};

export type EmployeeValues = AnalysisValues & {
  account: string;
  sub: string;
  project: string;
  purpose: string;
  companions: Companion[];
  note: string;
  evidenceRequired: boolean;
  evidence: EvidenceFile[];
};

export type ErpLine = {
  id: string;
  account: string;
  m2: string | number | null;
  m3: string | null;
  debit: number | null;
  credit: number | null;
  shop: string | null;
  biz: string | null;
};

export type ErpValues = {
  shop: string | null;
  biz: string | null;
  date: string | null;
  account: string | null;
  sub: string | null;
  cost: number | null;
  supply: number | null;
  vat: number | null;
  total: number | null;
  ex: number | null;
  tax: string | null;
  rows: ErpLine[];
};

export type HistoryItem = {
  action: string;
  note: string;
  actor: string;
  at: string;
};

export type ReceiptRecord = {
  id: string;
  person: string;
  slip: string;
  img: string | null;
  ai: AnalysisValues;
  employee: EmployeeValues;
  submitted?: unknown;
  erp: ErpValues | null;
  status: VerifyStatus;
  reason: string;
  history: HistoryItem[];
  rotation?: number;
  erpOriginal?: unknown;
  requested: boolean;
};

export type RawRow = Array<string | number | boolean | null>;

export type SeedData = {
  people: Person[];
  records: ReceiptRecord[];
  rawHeaders: string[];
  rawRows: RawRow[];
  sourceScope: string;
};

export type WebUser = {
  id: string;
  employeeId: string;
  name: string;
  department: string;
  role: string;
  admin: boolean;
};

export type WebTokenPayload = {
  sub: string;
  employeeId: string;
  name: string;
  department: string;
  role: string;
  admin: boolean;
  iat: number;
  exp: number;
};

export type ListFilters = {
  month?: string;
  dept?: string;
  region?: string;
  status?: string;
  slip?: string;
  q?: string;
  personId?: string;
};

export const AUTH_COOKIE = "yeongsujjak_web_token";
export const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;
export const ADMIN_EMPLOYEE_ID = "9001";
export const DEMO_PASSWORD = "1234";
export const ADMIN_KEY = "2470";

export const FIELD_LABELS: Record<string, string> = {
  biz: "사업자등록번호",
  shop: "거래처",
  date: "결제일자",
  approval: "승인번호",
  total: "총 결제금액",
  supply: "과세 물품 공급가액",
  ex: "면세 물품가액 및 부가세 제외 금액",
  vat: "부가세",
  cost: "비용처리 금액",
  tax: "과세·면세 구분",
  region: "사용 지역",
  address: "주소",
  kind: "영수증 유형",
  account: "계정과목",
  sub: "세부계정",
  purpose: "사용 목적",
  project: "프로젝트",
  note: "비고사항",
};
