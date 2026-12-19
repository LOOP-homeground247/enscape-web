import { handleRoute, readFilters, requireUser } from "@/lib/web/http";
import { getPerson } from "@/lib/web/store";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await context.params;
    return Response.json(getPerson(user, id, readFilters(new URL(request.url))));
  });
}
