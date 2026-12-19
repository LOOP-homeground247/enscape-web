"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ReceiptActions } from "@/components/receipt-actions";
import { Button, Modal, PageHead, Panel, Pill } from "@/components/ui";
import { ApiRequestError } from "@/lib/api/client";
import { fetchMe, fetchReceipt, type ReceiptDetail } from "@/lib/api/web";
import { differs, display, labelOf, money } from "@/lib/format";
import type { WebUser } from "@/lib/web/types";

const compareKeys = ["shop", "biz", "date", "approval", "total", "supply", "ex", "vat", "cost", "tax"] as const;
const employeeKeys = [
  "kind",
  "shop",
  "biz",
  "date",
  "approval",
  "total",
  "supply",
  "ex",
  "vat",
  "cost",
  "tax",
  "region",
  "address",
  "account",
  "sub",
  "purpose",
  "project",
  "note",
] as const;
const adminInfoKeys = ["kind", "region", "address", "account", "sub", "purpose", "project", "note"] as const;

export function ReceiptDetailScreen() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const from = searchParams.get("from") || "";
  const [user, setUser] = useState<WebUser | null>(null);
  const [detail, setDetail] = useState<ReceiptDetail | null>(null);
  const [compareMode, setCompareMode] = useState<"ai" | "erp">(
    from.includes("analysis") ? "ai" : "erp",
  );
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0);
  const [hint, setHint] = useState("");
  const [photoOpen, setPhotoOpen] = useState(false);
  const [evidenceIndex, setEvidenceIndex] = useState<number | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchMe(), fetchReceipt(params.id)])
      .then(([nextUser, nextDetail]) => {
        if (cancelled) return;
        setUser(nextUser);
        setDetail(nextDetail);
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof ApiRequestError ? caught.message : "영수증을 불러오지 못했습니다.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  if (!detail || !user) {
    return <p className="text-muted">{error || "불러오는 중…"}</p>;
  }

  const backHref = from.startsWith("people/")
    ? `/${from}`
    : user.admin
      ? "/dashboard"
      : "/mine";
  const evidence = evidenceIndex != null ? detail.employee.evidence[evidenceIndex] : null;

  return (
    <>
      <Link href={backHref} className="mb-[11px] inline-block text-blue">
        ← {user.admin ? "검증 목록" : "내 사용 내역"}
      </Link>
      <PageHead
        title={`${detail.ai.shop} · ${detail.ai.date}`}
        description={`${user.admin ? `${detail.personName} · ${detail.department} · ` : ""}${detail.slip}`}
        actions={
          <>
            <Pill status={detail.status} />
            <Button
              type="button"
              disabled={!detail.neighbors.prevId}
              onClick={() => detail.neighbors.prevId && router.push(`/receipts/${detail.neighbors.prevId}?from=${from}`)}
            >
              이전 건
            </Button>
            <Button
              type="button"
              disabled={!detail.neighbors.nextId}
              onClick={() => detail.neighbors.nextId && router.push(`/receipts/${detail.neighbors.nextId}?from=${from}`)}
            >
              다음 건
            </Button>
          </>
        }
      />
      {detail.status === "확인 필요" ? (
        <div className="mb-[15px] rounded-[7px] border border-[#f2d0ce] bg-[#fff0ef] px-[15px] py-3 text-[13px] text-[#9c251e]">
          <b>확인 필요</b> · {detail.reason}
        </div>
      ) : null}

      <div className="grid items-start gap-[17px] min-[761px]:grid-cols-[minmax(260px,38%)_minmax(0,1fr)] min-[1101px]:grid-cols-[minmax(300px,39%)_minmax(0,1fr)]">
        <Panel className="min-[761px]:sticky min-[761px]:top-20">
          <div className="flex items-center justify-between px-[19px] py-[17px]">
            <h2 className="text-lg">영수증 원본</h2>
            <span className="rounded bg-[#edf2f7] px-[7px] py-[3px] text-xs text-[#536579]">
              {detail.ai.kind}
            </span>
          </div>
          <div className="flex h-[350px] items-start justify-center overflow-auto border-y border-line bg-[#e9edf2] p-2.5 min-[761px]:h-[420px] min-[1101px]:h-[480px]">
            {detail.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={detail.imageUrl}
                alt="등록된 영수증 원본"
                className="block bg-white shadow-[0_1px_6px_#0002]"
                style={{ width: `${Math.round(100 * zoom)}%`, transform: `rotate(${rot}deg)` }}
              />
            ) : (
              <p className="text-muted">원본 이미지가 없습니다.</p>
            )}
          </div>
          <div className="flex justify-center gap-1.5 p-2.5">
            <Button type="button" onClick={() => setZoom((value) => Math.max(0.5, value - 0.25))}>
              −
            </Button>
            <Button type="button" onClick={() => setZoom((value) => Math.min(3, value + 0.25))}>
              ＋
            </Button>
            <Button type="button" onClick={() => setRot((value) => (value + 90) % 360)}>
              회전
            </Button>
            <Button
              type="button"
              onClick={() => {
                setZoom(1);
                setRot(0);
              }}
            >
              원본 크기
            </Button>
            <Button type="button" onClick={() => setPhotoOpen(true)}>
              전체 보기
            </Button>
          </div>
          {hint ? (
            <div className="bg-[#fff4f2] px-3 py-2 text-xs text-[#9f332a]">{hint}</div>
          ) : null}
          <div className="px-[18px] py-4">
            <h3 className="mb-2.5">추가 지출 증빙</h3>
            {detail.employee.evidenceRequired ? (
              <Pill status="확인 필요" />
            ) : (
              <span className="rounded bg-[#eef2f7] px-[7px] py-[3px] text-xs font-bold text-[#42556d]">
                해당 없음
              </span>
            )}
            <p className="my-[7px] text-muted">
              {detail.employee.evidence.length
                ? detail.employee.evidence.map((item) => item.name).join(" · ")
                : detail.employee.evidenceRequired
                  ? "첨부된 증빙이 없습니다."
                  : "별도 제출 자료 없음"}
            </p>
            <div className="flex flex-wrap gap-2">
              {detail.employee.evidence.map((item, index) => (
                <Button key={item.name} type="button" onClick={() => setEvidenceIndex(index)}>
                  {item.name}
                </Button>
              ))}
            </div>
          </div>
        </Panel>

        <div>
          {user.admin ? (
            <Panel>
              <div className="flex flex-wrap items-center justify-between gap-3 px-[19px] py-[17px]">
                <h2 className="text-lg">{compareMode === "erp" ? "전표 비교" : "AI 분석 결과"}</h2>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    tone={compareMode === "ai" ? "primary" : "default"}
                    onClick={() => setCompareMode("ai")}
                  >
                    AI 분석
                  </Button>
                  <Button
                    type="button"
                    tone={compareMode === "erp" ? "primary" : "default"}
                    onClick={() => setCompareMode("erp")}
                  >
                    전표 비교
                  </Button>
                </div>
              </div>
              <div className="overflow-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="bg-[#eef2f7]">
                      <th className="px-[9px] py-2.5">검증 항목</th>
                      <th className="px-[9px] py-2.5">AI 분석값</th>
                      <th className="px-[9px] py-2.5">직원 제출값*</th>
                      {compareMode === "erp" ? <th className="px-[9px] py-2.5">ERP 전표값</th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {compareKeys.map((key) => {
                      const ai = detail.ai[key];
                      const employee = detail.employee[key];
                      const erp =
                        key === "approval" || !detail.erp
                          ? null
                          : detail.erp[key as keyof typeof detail.erp];
                      const erpCompare =
                        compareMode === "erp" &&
                        ["shop", "biz", "date", "total", "supply", "ex", "vat", "cost", "tax"].includes(key);
                      return (
                        <tr
                          key={key}
                          className="cursor-pointer"
                          onClick={() => setHint(`${labelOf(key)} · 원본 이미지에서 확인`)}
                        >
                          <td className="w-[28%] px-[9px] py-2.5 font-semibold">{labelOf(key)}</td>
                          <td className={`px-[9px] py-2.5 ${ai == null ? "bg-[#fff6df] text-[#92600e]" : ""}`}>
                            {display(ai, key)}
                          </td>
                          <td
                            className={`px-[9px] py-2.5 ${
                              differs(ai, employee)
                                ? "bg-[#fce2df] font-bold text-red"
                                : employee == null
                                  ? "bg-[#fff6df] text-[#92600e]"
                                  : ""
                            }`}
                          >
                            {display(employee, key)}
                          </td>
                          {compareMode === "erp" ? (
                            <td
                              className={`px-[9px] py-2.5 ${
                                erpCompare && differs(ai, erp)
                                  ? "bg-[#fce2df] font-bold text-red"
                                  : erpCompare && erp == null
                                    ? "bg-[#fff6df] text-[#92600e]"
                                    : ""
                              }`}
                            >
                              {erpCompare ? (erp == null ? "ERP 미확인" : display(erp, key)) : "—"}
                            </td>
                          ) : null}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="px-4 py-[11px] text-xs text-muted">
                붉은색: 불일치 · 노란색: 미기재/미확인. 총액·면세 등 제외액은 ERP 비용/부가세 행으로 산출합니다.
                *기존 제출값은 원본을 기반으로 구성한 시연용 값입니다.
              </p>
            </Panel>
          ) : null}

          {user.admin && compareMode === "erp" ? (
            <Panel>
              <div className="flex items-center justify-between px-[19px] py-[17px]">
                <h2 className="text-lg">연결된 ERP 전표 행</h2>
                <span className="rounded bg-[#edf2f7] px-[7px] py-[3px] text-xs">{detail.slip}</span>
              </div>
              <div className="overflow-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="bg-[#eef2f7]">
                      <th className="px-3 py-2">전표행번호</th>
                      <th className="px-3 py-2">계정과목</th>
                      <th className="px-3 py-2">관리항목값2</th>
                      <th className="px-3 py-2 text-right">차변</th>
                      <th className="px-3 py-2 text-right">대변</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detail.erp?.rows ?? []).map((row) => (
                      <tr key={row.id}>
                        <td className="border-b border-line px-3 py-2">{row.id}</td>
                        <td className="border-b border-line px-3 py-2">{row.account}</td>
                        <td className="border-b border-line px-3 py-2">{row.m2 ?? ""}</td>
                        <td className="border-b border-line px-3 py-2 text-right">{money(row.debit)}</td>
                        <td className="border-b border-line px-3 py-2 text-right">{money(row.credit)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="px-4 py-[11px] text-xs text-muted">
                비용 행과 부가세대급금 행을 거래 단위로 연결합니다. 미지급금원화-법인카드 제외.
              </p>
            </Panel>
          ) : null}

          <Panel>
            <div className="px-[19px] py-[17px]">
              <h2 className="text-lg">{user.admin ? "업무 및 사용 지역 정보" : "최종 제출 정보"}</h2>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 px-[18px] pb-4">
              {(user.admin ? adminInfoKeys : employeeKeys).map((key) => (
                <div key={key}>
                  <span className="mb-0.5 block text-xs text-muted">{labelOf(key)}</span>
                  <b className="font-semibold break-anywhere">
                    {display(detail.employee[key], key)}
                  </b>
                </div>
              ))}
              <div>
                <span className="mb-0.5 block text-xs text-muted">동반 인원 (본인 제외)</span>
                <b>{detail.employee.companions.length}명</b>
                {detail.employee.companions.map((companion) => (
                  <div key={companion.join("-")}>
                    {companion[0]} · {companion[1]} ({companion[2]})
                  </div>
                ))}
              </div>
              <div>
                <span className="mb-0.5 block text-xs text-muted">추가 지출 증빙</span>
                <b>{detail.employee.evidenceRequired ? "필수" : "해당 없음"}</b>
              </div>
              <div>
                <span className="mb-0.5 block text-xs text-muted">사용자 확인</span>
                <b>영수증 원본 및 입력값 확인</b>
              </div>
            </div>
          </Panel>

          <Panel>
            <div className="px-[19px] py-[17px]">
              <h2 className="text-lg">처리 이력</h2>
            </div>
            <div className="px-[18px] pb-4">
              {detail.history.length ? (
                detail.history.map((item) => (
                  <div key={`${item.at}-${item.action}`} className="border-b border-line py-[7px] text-xs">
                    <b>{item.action}</b> · {item.at} · {item.actor}
                    <br />
                    {item.note}
                  </div>
                ))
              ) : (
                <span className="text-muted">등록 이후 변경 이력이 없습니다.</span>
              )}
            </div>
            <ReceiptActions detail={detail} user={user} onUpdated={setDetail} />
          </Panel>
        </div>
      </div>

      {photoOpen && detail.imageUrl ? (
        <Modal
          title="영수증 원본"
          onClose={() => setPhotoOpen(false)}
          footer={
            <Button type="button" onClick={() => setPhotoOpen(false)}>
              닫기
            </Button>
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={detail.imageUrl} alt="영수증 원본 전체 보기" className="mx-auto block max-w-full" style={{ transform: `rotate(${rot}deg)` }} />
        </Modal>
      ) : null}

      {evidence ? (
        <Modal
          title={`추가 증빙 · ${evidence.name}`}
          onClose={() => setEvidenceIndex(null)}
          footer={
            <Button type="button" onClick={() => setEvidenceIndex(null)}>
              닫기
            </Button>
          }
        >
          {evidence.url.startsWith("data:application/pdf") ? (
            <iframe title={evidence.name} src={evidence.url} className="h-[55vh] w-full" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={evidence.url} alt={evidence.name} className="mx-auto block max-w-full" />
          )}
        </Modal>
      ) : null}
    </>
  );
}
