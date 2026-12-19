import { handleRoute, requireUser } from "@/lib/web/http";
import { approveReceipt } from "@/lib/web/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await context.params;
    const body = (await request.json()) as { confirmed?: boolean; reason?: string };
    return Response.json(approveReceipt(user, id, Boolean(body.confirmed), body.reason ?? ""));
  });
}
