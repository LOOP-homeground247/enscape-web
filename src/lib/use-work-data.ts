"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ApiRequestError } from "@/lib/api/client";
import {
  fetchAllJobs,
  fetchJobDashboard,
  fetchJobTransaction,
  fetchJobTransactions,
  fetchJobsCatalog,
  type ReceiptDetail,
} from "@/lib/api/web";
import type { VerifyJob } from "@/lib/jobs";
import { keepScope, readWorkQuery, workHref, type WorkQuery } from "@/lib/work";
import type { AnalysisValues, EmployeeValues } from "@/lib/web/types";

function emptyAi(partial?: Partial<AnalysisValues> | null): AnalysisValues {
  return {
    shop: partial?.shop ?? null,
    biz: partial?.biz ?? null,
    date: partial?.date ?? null,
    total: partial?.total ?? null,
    supply: partial?.supply ?? null,
    ex: partial?.ex ?? null,
    vat: partial?.vat ?? null,
    cost: partial?.cost ?? null,
    approval: partial?.approval ?? null,
    region: partial?.region ?? null,
    address: partial?.address ?? null,
    kind: partial?.kind ?? null,
    tax: partial?.tax ?? null,
  };
}

function emptyEmployee(partial?: Partial<EmployeeValues> | null): EmployeeValues {
  return {
    ...emptyAi(partial),
    account: partial?.account ?? "",
    sub: partial?.sub ?? "",
    project: partial?.project ?? "",
    purpose: partial?.purpose ?? "",
    companions: partial?.companions ?? [],
    note: partial?.note ?? "",
    evidenceRequired: partial?.evidenceRequired ?? false,
    evidence: partial?.evidence ?? [],
  };
}

function asDetail(item: ReceiptDetail): ReceiptDetail {
  return {
    ...item,
    personId: item.personId ?? "",
    personName: item.personName ?? "",
    department: item.department ?? "",
    slip: item.slip ?? "",
    imageUrl: item.imageUrl ?? null,
    requested: Boolean(item.requested),
    ai: emptyAi(item.ai),
    employee: emptyEmployee(item.employee),
    erp: item.erp ?? null,
    history: item.history ?? [],
    neighbors: item.neighbors ?? { prevId: null, nextId: null },
  };
}

async function loadJobDetails(jobId: string, dept?: string) {
  const items: ReceiptDetail[] = [];
  let page = 1;
  let total = 0;
  do {
    const result = await fetchJobTransactions(jobId, { dept, page, size: 50, view: "erp", filter: "전체" });
    items.push(...result.items.map(asDetail));
    total = result.total;
    page += 1;
  } while (items.length < total && page < 40);
  return items;
}

export function useWorkData() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = readWorkQuery(searchParams);
  const [catalog, setCatalog] = useState<{ months: string[]; departments: string[] } | null>(null);
  const [jobs, setJobs] = useState<VerifyJob[]>([]);
  const [jobDepartments, setJobDepartments] = useState<string[]>([]);
  const [details, setDetails] = useState<ReceiptDetail[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const [nextCatalog, nextJobs] = await Promise.all([fetchJobsCatalog(), fetchAllJobs()]);
    const mappedJobs: VerifyJob[] = nextJobs.map((item) => ({
      id: item.id,
      name: item.name,
      month: item.month,
      dept: item.dept,
      receiptIds: [],
      fileName: null,
      state: item.state,
      createdAt: item.createdAt ?? "",
      receiptCount: item.receiptCount,
      slipCount: item.slipCount,
      transactionCount: item.transactionCount,
      statusCounts: item.statusCounts,
      failReason: item.failReason,
      scope: item.scope,
    }));
    const current = mappedJobs.find((item) => item.id === query.job) ?? mappedJobs[0] ?? null;
    const dashboard = current ? await fetchJobDashboard(current.id) : null;
    const nextDepartments = [
      ...new Set(
        [
          ...(dashboard?.departments.map((item) => item.dept) ?? []),
          current?.dept && current.dept !== "전체 부서" ? current.dept : "",
        ].filter(Boolean),
      ),
    ];
    const scopedDept =
      query.dept && query.dept !== "전체 부서" && nextDepartments.includes(query.dept) ? query.dept : undefined;
    const nextDetails = current ? await loadJobDetails(current.id, scopedDept) : [];
    const selectedId = query.id || nextDetails[0]?.id;
    if (selectedId && current) {
      const selected = await fetchJobTransaction(current.id, selectedId).catch(() => null);
      if (selected) {
        const index = nextDetails.findIndex((item) => item.id === selected.id);
        if (index >= 0) nextDetails[index] = asDetail(selected);
        else nextDetails.unshift(asDetail(selected));
      }
    }
    setCatalog(nextCatalog);
    setJobs(mappedJobs);
    setJobDepartments(nextDepartments);
    setDetails(nextDetails);
  }, [query.dept, query.id, query.job]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    reload()
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof ApiRequestError ? caught.message : "자료를 불러오지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const job = jobs.find((item) => item.id === query.job) ?? jobs[0] ?? null;
  const dept =
    query.dept && query.dept !== "전체 부서" && (jobDepartments.length === 0 || jobDepartments.includes(query.dept))
      ? query.dept
      : "전체 부서";
  const scoped = details.filter((item) => dept === "전체 부서" || item.department === dept);

  function go(path: string, next: WorkQuery = {}, reset = false) {
    const merged = reset
      ? { job: next.job ?? job?.id, dept: next.dept ?? (dept === "전체 부서" ? undefined : dept), ...next }
      : { ...keepScope({ job: job?.id, dept: dept === "전체 부서" ? undefined : dept }), ...query, ...next };
    router.push(workHref(path, merged));
  }

  function replaceQuery(next: WorkQuery) {
    router.replace(workHref(pathname, { ...query, job: job?.id, ...next }));
  }

  return {
    catalog,
    jobs,
    job,
    dept,
    departments: jobDepartments,
    receipts: [],
    details,
    scoped,
    query,
    error,
    loading,
    reload,
    go,
    replaceQuery,
    saveJobs: (_next: VerifyJob[]) => undefined,
  };
}
