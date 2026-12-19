const BREAKPOINTS = [
  { name: "base", range: "640px 미만", visibility: "flex sm:hidden" },
  { name: "sm", range: "640px 이상", visibility: "hidden sm:flex md:hidden" },
  { name: "md", range: "768px 이상", visibility: "hidden md:flex lg:hidden" },
  { name: "lg", range: "1024px 이상", visibility: "hidden lg:flex xl:hidden" },
  { name: "xl", range: "1280px 이상", visibility: "hidden xl:flex 2xl:hidden" },
  { name: "2xl", range: "1536px 이상", visibility: "hidden 2xl:flex" },
];

const STACK = [
  {
    name: "Next.js",
    description: "App Router 기반으로 src/app 아래에 라우트를 추가합니다.",
  },
  {
    name: "TypeScript",
    description: "strict 모드가 켜져 있고 @/* 경로 별칭을 사용합니다.",
  },
  {
    name: "Tailwind CSS",
    description: "globals.css의 @theme 블록에서 디자인 토큰을 정의합니다.",
  },
  {
    name: "반응형",
    description: "모바일 우선으로 작성하고 sm, md, lg, xl 접두사로 확장합니다.",
  },
];

export default function TestPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:gap-12 lg:px-8 lg:py-20">
      <header className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-sm text-zinc-500 dark:text-zinc-400">
            enscape-web
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
            테스트 페이지
          </h1>
          <p className="max-w-xl text-base text-zinc-600 sm:text-lg dark:text-zinc-400">
            초기 세팅 확인용 화면입니다. 창 너비를 바꾸면 레이아웃과 현재
            브레이크포인트 표시가 함께 바뀝니다.
          </p>
        </div>

        <div className="flex flex-col gap-1 md:items-end">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            현재 브레이크포인트
          </span>
          {BREAKPOINTS.map((breakpoint) => (
            <div
              key={breakpoint.name}
              className={`${breakpoint.visibility} items-baseline gap-2`}
            >
              <span className="font-mono text-2xl font-semibold">
                {breakpoint.name}
              </span>
              <span className="text-sm text-zinc-500 dark:text-zinc-400">
                {breakpoint.range}
              </span>
            </div>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {STACK.map((item) => (
          <article
            key={item.name}
            className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800"
          >
            <h2 className="text-lg font-semibold">{item.name}</h2>
            <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              {item.description}
            </p>
          </article>
        ))}
      </section>

      <section className="flex flex-col gap-4 lg:flex-row">
        <div className="flex min-h-40 flex-col justify-center rounded-xl bg-foreground p-6 text-background lg:flex-2">
          <h2 className="text-xl font-semibold sm:text-2xl">메인 영역</h2>
          <p className="mt-2 text-sm opacity-70 sm:text-base">
            lg 미만에서는 위아래로 쌓이고, lg 이상에서는 좌우로 나뉩니다.
          </p>
        </div>
        <div className="flex min-h-40 flex-col justify-center rounded-xl border border-zinc-200 p-6 lg:flex-1 dark:border-zinc-800">
          <h2 className="text-xl font-semibold sm:text-2xl">보조 영역</h2>
          <p className="mt-2 text-sm text-zinc-600 sm:text-base dark:text-zinc-400">
            화면이 넓어지면 메인 영역 옆에 배치됩니다.
          </p>
        </div>
      </section>
    </main>
  );
}
