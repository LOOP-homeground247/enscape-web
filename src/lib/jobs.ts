export type VerifyJob = {
  id: string;
  name: string;
  month: string;
  dept: string;
  receiptIds: string[];
  fileName: string | null;
  state: string;
  createdAt: string;
  receiptCount?: number;
  slipCount?: number;
  transactionCount?: number;
  statusCounts?: Record<string, number>;
  failReason?: string;
  scope?: string;
};

export function scopeLabel(job: VerifyJob) {
  if (job.scope) return job.scope;
  if (job.month === "전체" && job.dept === "전체 부서") return "전체";
  return `${job.month === "전체" ? "전체 월" : job.month} ${job.dept}`;
}
