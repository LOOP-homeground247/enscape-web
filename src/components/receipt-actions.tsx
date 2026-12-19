"use client";

import { useMemo, useState } from "react";
import { Button, Field, Modal, Toast, inputClass } from "@/components/ui";
import { ApiRequestError } from "@/lib/api/client";
import {
  approveReceipt,
  patchReceipt,
  requestEdit,
  resubmitReceipt,
  type ReceiptDetail,
} from "@/lib/api/web";
import { display, labelOf, money } from "@/lib/format";
import type { WebUser } from "@/lib/web/types";

const employeeKeys = [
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
] as const;
const aiKeys = ["shop", "biz", "date", "approval", "total", "supply", "ex", "vat", "region", "address"] as const;
const erpKeys = ["shop", "biz", "date", "supply", "vat", "cost"] as const;
const moneyKeys = new Set(["total", "supply", "ex", "vat", "cost"]);

type Dialog = "approve" | "request" | "choice" | "employee" | "ai" | "erp" | null;

export function ReceiptActions({
  detail,
  user,
  onUpdated,
}: {
  detail: ReceiptDetail;
  user: WebUser;
  onUpdated: (detail: ReceiptDetail) => void;
}) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState("");
  const locked = detail.status === "검증 완료";

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(""), 2200);
  }

  async function run(action: () => Promise<ReceiptDetail>, success: string) {
    try {
      const next = await action();
      onUpdated(next);
      setDialog(null);
      showToast(success);
    } catch (caught) {
      showToast(caught instanceof ApiRequestError ? caught.message : "처리하지 못했습니다.");
    }
  }

  return (
    <>
      <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-white px-[18px] py-[15px]">
        {user.admin ? (
          <>
            <Button type="button" tone="danger" disabled={locked} onClick={() => setDialog("request")}>
              직원에게 수정 요청
            </Button>
            <Button type="button" disabled={locked} onClick={() => setDialog("choice")}>
              직접 수정
            </Button>
            <Button type="button" tone="primary" disabled={locked} onClick={() => setDialog("approve")}>
              재무팀 검증 확인
            </Button>
          </>
        ) : detail.status === "확인 필요" && detail.requested ? (
          <Button type="button" tone="primary" onClick={() => setDialog("employee")}>
            수정 및 재제출
          </Button>
        ) : null}
      </div>

      {dialog === "approve" ? (
        <ApproveDialog
          detail={detail}
          onClose={() => setDialog(null)}
          onSubmit={(confirmed, reason) =>
            run(() => approveReceipt(detail.id, confirmed, reason), "검증 완료 처리했습니다.")
          }
        />
      ) : null}
      {dialog === "request" ? (
        <RequestDialog
          reason={detail.reason}
          onClose={() => setDialog(null)}
          onSubmit={(message) => run(() => requestEdit(detail.id, message), "수정 요청이 등록되었습니다.")}
        />
      ) : null}
      {dialog === "choice" ? (
        <Modal
          title="검증 정보 직접 수정"
          onClose={() => setDialog(null)}
          footer={
            <Button type="button" onClick={() => setDialog(null)}>
              취소
            </Button>
          }
        >
          <div className="grid gap-2">
            <Button type="button" onClick={() => setDialog("erp")}>
              ERP 전표 (가상 ERP)
            </Button>
            <Button type="button" onClick={() => setDialog("ai")}>
              AI 분석값
            </Button>
            <Button type="button" onClick={() => setDialog("employee")}>
              직원 제출값
            </Button>
          </div>
          <p className="mt-3 text-muted">수정 전 원본은 보존하며 재검사합니다.</p>
        </Modal>
      ) : null}
      {dialog === "employee" ? (
        <EditForm
          title={user.admin ? "영수증 정보 직접 수정" : "수정 요청 대응"}
          keys={[...employeeKeys]}
          source={detail.employee}
          employeeConfirm={!user.admin}
          evidenceRequired={detail.employee.evidenceRequired}
          onClose={() => setDialog(null)}
          onSubmit={async ({ values, reason, evidenceRequired, confirmed, files }) => {
            if (user.admin) {
              await run(
                () =>
                  patchReceipt(detail.id, {
                    target: "employee",
                    reason,
                    values,
                    evidenceRequired,
                  }),
                "수정값을 저장했습니다.",
              );
              return;
            }
            const form = new FormData();
            form.append(
              "payload",
              JSON.stringify({ reason, values, evidenceRequired, confirmed }),
            );
            for (const file of files) {
              form.append("evidence", file);
            }
            await run(() => resubmitReceipt(detail.id, form), "수정값을 저장했습니다.");
          }}
        />
      ) : null}
      {dialog === "ai" ? (
        <EditForm
          title="AI 분석값 정정"
          hint="원본 영수증을 근거로 AI 분석값을 정정합니다."
          keys={[...aiKeys]}
          source={detail.ai}
          onClose={() => setDialog(null)}
          onSubmit={({ values, reason }) =>
            run(() => patchReceipt(detail.id, { target: "ai", reason, values }), "정정값 저장 및 재검사 완료")
          }
        />
      ) : null}
      {dialog === "erp" ? (
        <EditForm
          title="ERP 정정 (가상 ERP)"
          hint="과세 공급가액 → 부가세 행 관리항목값2 · 부가세 → 부가세 행 차변 · 비용처리 금액 → 비용 행 차변"
          keys={[...erpKeys]}
          source={detail.erp ?? {}}
          onClose={() => setDialog(null)}
          onSubmit={({ values, reason }) =>
            run(() => patchReceipt(detail.id, { target: "erp", reason, values }), "정정값 저장 및 재검사 완료")
          }
        />
      ) : null}
      <Toast message={toast} />
    </>
  );
}

function ApproveDialog({
  detail,
  onClose,
  onSubmit,
}: {
  detail: ReceiptDetail;
  onClose: () => void;
  onSubmit: (confirmed: boolean, reason: string) => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <Modal
      title="재무팀 검증 확인"
      onClose={onClose}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            취소
          </Button>
          <Button type="button" tone="primary" onClick={() => onSubmit(confirmed, reason)}>
            검증 완료
          </Button>
        </>
      }
    >
      <p>영수증 원본과 ERP 비교 결과를 확인해 주세요.</p>
      {detail.status === "확인 필요" ? (
        <>
          <div className="mt-2.5 rounded-[7px] border border-[#f2d0ce] bg-[#fff0ef] px-[15px] py-3 text-[13px] text-[#9c251e]">
            {detail.reason}
          </div>
          <div className="mt-3">
            <Field label="불일치 및 예외 처리 확인 사유 (필수)">
              <textarea
                className={inputClass}
                rows={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="확인 근거 또는 보완 완료 내역"
              />
            </Field>
          </div>
        </>
      ) : null}
      <label className="mt-3 flex items-center gap-[7px] text-[13px]">
        <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        원본 증빙 및 ERP 전표를 직접 확인했습니다.
      </label>
    </Modal>
  );
}

function RequestDialog({
  reason,
  onClose,
  onSubmit,
}: {
  reason: string;
  onClose: () => void;
  onSubmit: (message: string) => void;
}) {
  const [message, setMessage] = useState(reason);
  return (
    <Modal
      title="직원에게 수정 요청"
      onClose={onClose}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            취소
          </Button>
          <Button type="button" tone="primary" onClick={() => onSubmit(message)}>
            수정 요청
          </Button>
        </>
      }
    >
      <Field label="수정 요청 내용 (필수)">
        <textarea
          className={inputClass}
          rows={4}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="수정 또는 추가 증빙 요청 내용을 입력하세요."
        />
      </Field>
    </Modal>
  );
}

function EditForm({
  title,
  hint,
  keys,
  source,
  employeeConfirm,
  evidenceRequired,
  onClose,
  onSubmit,
}: {
  title: string;
  hint?: string;
  keys: string[];
  source: Record<string, unknown>;
  employeeConfirm?: boolean;
  evidenceRequired?: boolean;
  onClose: () => void;
  onSubmit: (input: {
    values: Record<string, unknown>;
    reason: string;
    evidenceRequired: boolean;
    confirmed: boolean;
    files: File[];
  }) => void;
}) {
  const initial = useMemo(() => {
    const values: Record<string, string> = {};
    for (const key of keys) {
      values[key] = source[key] == null ? "" : String(source[key]);
    }
    return values;
  }, [keys, source]);
  const [values, setValues] = useState(initial);
  const [reason, setReason] = useState("");
  const [required, setRequired] = useState(Boolean(evidenceRequired));
  const [confirmed, setConfirmed] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const cost =
    values.total && values.vat && Number(values.total) >= Number(values.vat)
      ? money(Number(values.total) - Number(values.vat))
      : values.cost
        ? display(values.cost, "cost")
        : "확인 필요";

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button type="button" onClick={onClose}>
            취소
          </Button>
          <Button
            type="button"
            tone="primary"
            onClick={() =>
              onSubmit({
                values,
                reason,
                evidenceRequired: required,
                confirmed,
                files,
              })
            }
          >
            저장 및 재검증
          </Button>
        </>
      }
    >
      <p className="mb-3 text-muted">{hint || "기존 제출값 및 ERP 원본은 보존되며 수정 이력이 기록됩니다."}</p>
      <div className="grid grid-cols-1 gap-2.5 min-[761px]:grid-cols-2">
        {keys.map((key) => (
          <Field key={key} label={labelOf(key)}>
            <input
              className={inputClass}
              type={moneyKeys.has(key) ? "number" : "text"}
              min={moneyKeys.has(key) ? 0 : undefined}
              value={values[key] ?? ""}
              onChange={(event) => setValues((current) => ({ ...current, [key]: event.target.value }))}
            />
          </Field>
        ))}
      </div>
      {keys.includes("total") ? (
        <div className="mt-3 rounded-[7px] border border-[#d6e3f6] bg-[#edf4ff] px-[15px] py-3 text-[13px] text-[#214a80]">
          비용처리 금액: <b>{cost}</b>
        </div>
      ) : null}
      {evidenceRequired != null ? (
        <div className="mt-3 grid gap-2">
          <label className="flex items-center gap-[7px] text-[13px]">
            <input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} />
            추가 증빙 제출 대상
          </label>
          <input
            type="file"
            multiple
            accept="image/*,application/pdf"
            onChange={(event) => setFiles([...(event.target.files ?? [])])}
          />
        </div>
      ) : null}
      <div className="mt-3">
        <Field label="수정 사유 (필수)">
          <textarea className={inputClass} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
        </Field>
      </div>
      {employeeConfirm ? (
        <label className="mt-3 flex items-center gap-[7px] text-[13px]">
          <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
          영수증 원본과 입력값을 확인했습니다. 미확인 항목은 재무팀이 확인합니다.
        </label>
      ) : null}
    </Modal>
  );
}
