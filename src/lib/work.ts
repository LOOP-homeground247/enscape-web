export type WorkQuery = {
  job?: string;
  dept?: string;
  id?: string;
  filter?: string;
  q?: string;
  page?: string;
  size?: string;
};

export function readWorkQuery(searchParams: URLSearchParams): WorkQuery {
  return {
    job: searchParams.get("job") ?? undefined,
    dept: searchParams.get("dept") ?? undefined,
    id: searchParams.get("id") ?? undefined,
    filter: searchParams.get("filter") ?? undefined,
    q: searchParams.get("q") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    size: searchParams.get("size") ?? undefined,
  };
}

export function workHref(path: string, query: WorkQuery = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value);
  }
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

export function keepScope(query: WorkQuery): WorkQuery {
  return {
    job: query.job,
    dept: query.dept,
  };
}

export function downloadCsv(rows: unknown[][], filename: string) {
  const text = rows
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replace(/^[=+@-]/, "'$&").replaceAll('"', '""')}"`)
        .join(","),
    )
    .join("\r\n");
  const blob = new Blob([`\ufeff${text}`], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
