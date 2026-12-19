export function Brand({ tone = "blue" }: { tone?: "blue" | "white" }) {
  const text = tone === "white" ? "text-white" : "text-blue";
  const logo =
    tone === "white" ? "bg-[#f0f6ff] text-blue" : "bg-blue text-white";

  return (
    <div className={`flex items-center gap-[11px] text-2xl font-extrabold tracking-[-1.2px] ${text}`}>
      <span
        className={`grid h-[42px] w-[35px] place-items-center rounded-[6px_6px_9px_9px] text-[22px] font-extrabold ${logo}`}
      >
        영
      </span>
      영수짝
    </div>
  );
}
