"use client";

import { useEffect, useState } from "react";
import { Button, Field, Modal, inputClass } from "@/components/ui";
import { StatusTag, WorkHeader } from "@/components/work-header";
import { ApiRequestError } from "@/lib/api/client";
import { createVerifyJob, exportVerifyJob, fetchJobPreview, rerunVerifyJob } from "@/lib/api/web";
import { scopeLabel, type VerifyJob } from "@/lib/jobs";
import { useWorkData } from "@/lib/use-work-data";
import { VERIFY_STATUSES } from "@/lib/web/types";

export function JobBoard() {
  const work = useWorkData();
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const creating = open || work.query.filter === "new";
  const size = 20;
  const pages = Math.max(1, Math.ceil(work.jobs.length / size));
  const list = work.jobs.slice(page * size, page * size + size);

  function openJob(job: VerifyJob, status?: string) {
    const counts = job.statusCounts ?? {};
    const nextStatus =
      status ||
      VERIFY_STATUSES.find((item) => (counts[item] ?? 0) > 0) ||
      "검증 대기";
    work.go("/verify", { job: job.id, dept: undefined, filter: nextStatus, id: undefined, q: undefined, page: undefined }, true);
  }

  async function rerun(job: VerifyJob) {
    await rerunVerifyJob(job.id);
    await work.reload();
  }

  if (work.loading) return <p className="pt-8 text-muted">불러오는 중…</p>;

  return (
    <>
      <WorkHeader
        title="검증 작업 관리"
        jobs={work.jobs}
        job={work.job}
        dept={work.dept}
        departments={work.departments}
        showFilters={false}
        onJobChange={() => undefined}
        onDeptChange={() => undefined}
      />
      {work.error ? <p className="mb-3 text-red">{work.error}</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="grow text-[26px] tracking-[-1px]">검증 작업 관리</h1>
        <Button type="button" tone="primary" onClick={() => setOpen(true)}>
          ＋ 신규 검증 작업
        </Button>
      </div>
      <section className="mt-[18px] overflow-auto rounded-[14px] border border-line bg-white p-[21px]">
        <table className="w-full border-collapse text-left whitespace-nowrap">
          <thead>
            <tr className="bg-[#f6f8fc] text-xs text-[#61728a]">
              {["정산 작업", "조회 범위", "서버 영수증", "전표 묶음", "거래", "처리 상태", ""].map((header) => (
                <th key={header} className="border-b border-[#ebeff5] px-2.5 py-3">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((job) => (
              <tr key={job.id}>
                <td className="border-b border-[#ebeff5] px-2.5 py-3">{job.name}</td>
                <td className="border-b border-[#ebeff5] px-2.5 py-3">{scopeLabel(job)}</td>
                <td className="border-b border-[#ebeff5] px-2.5 py-3">{job.receiptCount ?? 0}건</td>
                <td className="border-b border-[#ebeff5] px-2.5 py-3">{job.slipCount ?? 0}</td>
                <td className="border-b border-[#ebeff5] px-2.5 py-3">{job.transactionCount ?? 0}</td>
                <td className="border-b border-[#ebeff5] px-2.5 py-3">
                  <div className="flex flex-wrap gap-1">
                    {VERIFY_STATUSES.map((status) => {
                      const count = job.statusCounts?.[status] ?? 0;
                      if (!count) return null;
                      return (
                        <button key={status} type="button" onClick={() => openJob(job, status)}>
                          <StatusTag value={status} /> {count}
                        </button>
                      );
                    })}
                    {job.state === "분석 중" ? <StatusTag value="분석 중" /> : null}
                    {job.state === "실패" ? <StatusTag value="실패" /> : null}
                  </div>
                  {job.failReason ? <p className="mt-1 text-xs text-red">{job.failReason}</p> : null}
                </td>
                <td className="border-b border-[#ebeff5] px-2.5 py-3">
                  <div className="flex flex-wrap gap-1">
                    <Button type="button" onClick={() => openJob(job)}>
                      열기
                    </Button>
                    <Button type="button" onClick={() => rerun(job)} disabled={job.state === "분석 중"}>
                      {job.state === "분석 중" ? "계산 중…" : "재실행"}
                    </Button>
                    <Button type="button" onClick={() => exportVerifyJob(job.id)}>
                      결과 CSV
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <footer className="mt-4 flex justify-center gap-2">
          {page > 0 ? (
            <Button type="button" onClick={() => setPage((value) => value - 1)}>
              이전
            </Button>
          ) : null}
          <span>
            {page + 1} / {pages} 페이지　{work.jobs.length}건
          </span>
          {page + 1 < pages ? (
            <Button type="button" onClick={() => setPage((value) => value + 1)}>
              다음
            </Button>
          ) : null}
        </footer>
      </section>
      {creating ? (
        <NewJobModal
          months={work.catalog?.months ?? []}
          departments={work.catalog?.departments ?? []}
          onClose={() => {
            setOpen(false);
            if (work.query.filter === "new") work.replaceQuery({ filter: undefined });
          }}
          onCreate={async (job) => {
            await work.reload();
            setOpen(false);
            openJob(job);
          }}
        />
      ) : null}
    </>
  );
}

function NewJobModal({
  months,
  departments,
  onClose,
  onCreate,
}: {
  months: string[];
  departments: string[];
  onClose: () => void;
  onCreate: (job: VerifyJob) => Promise<void>;
}) {
  const [name, setName] = useState("정산 대조");
  const [month, setMonth] = useState(months[0] ?? "2026-10");
  const [dept, setDept] = useState("전체 부서");
  const [file, setFile] = useState<File | null>(null);
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const monthOptions = months.length ? months : ["2026-11", "2026-10", "2026-09"];

  useEffect(() => {
    let cancelled = false;
    setPreviewError("");
    setPreviewLoading(true);
    fetchJobPreview(month, dept)
      .then((result) => {
        if (!cancelled) setPreviewCount(result.receiptCount);
      })
      .catch((caught) => {
        if (!cancelled) {
          setPreviewCount(null);
          setPreviewError(caught instanceof Error ? caught.message : "서버 증빙을 조회하지 못했습니다.");
        }
      })
      .finally(() => {
        if (!cancelled) setPreviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [month, dept]);

  async function start(sample: boolean) {
    if (!name.trim() || (!sample && !file?.name.toLowerCase().endsWith(".xlsx"))) {
      setError("작업명과 ERP 엑셀을 확인하세요.");
      return;
    }
    if (!previewCount) {
      setError("정산월 또는 부서를 다시 선택하세요.");
      return;
    }
    setPending(true);
    try {
      const form = new FormData();
      form.set("name", name.trim());
      form.set("month", month);
      form.set("dept", dept);
      form.set("sample", sample ? "true" : "false");
      if (!sample && file) form.set("file", file);
      const created = await createVerifyJob(form);
      await onCreate({
        id: created.id,
        name: created.name,
        month: created.month,
        dept: created.dept,
        receiptIds: [],
        fileName: file?.name ?? null,
        state: created.state,
        createdAt: created.createdAt ?? "",
        statusCounts: created.statusCounts,
      });
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "작업을 만들지 못했습니다.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      title="신규 검증 작업"
      onClose={onClose}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            닫기
          </Button>
          <Button type="button" onClick={() => start(true)} disabled={pending}>
            샘플 전표 사용
          </Button>
          <Button type="button" tone="primary" onClick={() => start(false)} disabled={pending}>
            전표 등록 및 비교
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        <Field label="작업명">
          <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="ERP 전표 엑셀">
          <input
            className={inputClass}
            type="file"
            accept=".xlsx"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
        </Field>
        <Field label="정산월">
          <select className={inputClass} value={month} onChange={(event) => setMonth(event.target.value)}>
            {monthOptions.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        <Field label="조회 부서">
          <select className={inputClass} value={dept} onChange={(event) => setDept(event.target.value)}>
            {["전체 부서", ...departments].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </Field>
        {previewError ? (
          <p className="text-red">{previewError}</p>
        ) : previewLoading ? (
          <p className="text-muted">서버 영수증을 조회하는 중…</p>
        ) : (
          <p className={previewCount ? "text-ink" : "text-muted"}>
            {previewCount ? `조회된 영수증 ${previewCount}건 · 제출 완료` : "해당 범위에 제출된 영수증이 없습니다."}
          </p>
        )}
        {error ? <p className="text-red">{error}</p> : null}
      </div>
    </Modal>
  );
}
