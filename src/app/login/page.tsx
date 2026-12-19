import { Brand } from "@/components/brand";

export default function LoginPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-[linear-gradient(135deg,#e6edf6,#f6f8fb)] p-6">
      <div className="w-[420px] max-w-full rounded-[14px] border border-line bg-white p-[38px] shadow-[0_16px_50px_#18355412]">
        <Brand />
        <h1 className="mt-[29px] text-[27px] tracking-[-1px]">로그인</h1>
        <p className="mt-1.5 mb-[23px] text-muted">사내 계정으로 지출 증빙을 관리하세요.</p>
      </div>
    </div>
  );
}
