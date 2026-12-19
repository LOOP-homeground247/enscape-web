import { handleRoute, requireUser } from "@/lib/web/http";
import { requestEdit } from "@/lib/web/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await context.params;
    const body = (await request.json()) as { message?: string };
    return Response.json(requestEdit(user, id, body.message ?? ""));
  });
}
