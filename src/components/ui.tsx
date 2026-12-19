import type { VerifyStatus } from "@/lib/web/types";

export function statusClass(status: VerifyStatus) {
  if (status === "확인 필요") return "issue";
  if (status === "검증 완료") return "done";
  return "pending";
}

export function Pill({ status }: { status: VerifyStatus }) {
  const tone =
    status === "확인 필요"
      ? "bg-[#fbe1de] text-red"
      : status === "검증 완료"
        ? "bg-[#dbefe0] text-green"
        : "bg-[#eef2f7] text-[#42556d]";
  return (
    <span className={`inline-flex items-center gap-[5px] rounded px-[7px] py-[3px] text-xs font-bold whitespace-nowrap ${tone}`}>
      <i className="inline-block h-[7px] w-[7px] rounded-full bg-current" />
      {status}
    </span>
  );
}

export function PageHead({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-[27px] tracking-[-1px] max-[760px]:text-[21px]">{title}</h1>
        {description ? <p className="mt-1 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Button({
  children,
  tone = "default",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: "default" | "primary" | "danger" | "link";
}) {
  const styles = {
    default: "border border-[#cbd5e1] bg-white text-[#25364a] hover:bg-[#f0f5fc]",
    primary: "border border-blue bg-blue text-white hover:bg-[#002f73]",
    danger: "border border-[#e4bdb9] bg-white text-red hover:bg-[#f0f5fc]",
    link: "border-0 bg-transparent px-0 py-1 text-blue",
  }[tone];
  return (
    <button
      className={`rounded-md px-[13px] py-2 font-semibold whitespace-nowrap ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`mb-4 overflow-hidden rounded-[9px] border border-line bg-white ${className}`}>
      {children}
    </div>
  );
}

export function Modal({
  title,
  children,
  footer,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-[#14263e80] p-5"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[600px] overflow-auto rounded-[11px] bg-white p-[22px] shadow-[0_20px_60px_#0003]">
        <h2 className="mb-3 text-lg tracking-[-0.4px]">{title}</h2>
        {children}
        <footer className="mt-[18px] flex justify-end gap-2">{footer}</footer>
      </div>
    </div>
  );
}

export function Toast({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="fixed right-[25px] bottom-6 z-[150] rounded-[7px] bg-[#1f3854] px-5 py-[13px] text-white shadow-[0_5px_20px_#0002]">
      {message}
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="grid gap-1.5 text-[13px] font-semibold">
      {label}
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-md border border-[#c9d4e1] bg-white px-[11px] py-[9px] font-normal text-ink";
