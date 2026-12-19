import { handleRoute, readFilters, requireUser } from "@/lib/web/http";
import { getReceipt, patchReceipt } from "@/lib/web/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await context.params;
    return Response.json(getReceipt(user, id, readFilters(new URL(request.url))));
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await context.params;
    const body = (await request.json()) as {
      target?: string;
      reason?: string;
      values?: Record<string, unknown>;
      evidenceRequired?: boolean;
    };
    return Response.json(
      patchReceipt(
        user,
        id,
        body.target ?? "",
        body.reason ?? "",
        body.values ?? {},
        body.evidenceRequired,
      ),
    );
  });
}
