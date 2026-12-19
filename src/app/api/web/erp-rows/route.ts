import { handleRoute, readFilters, requireUser } from "@/lib/web/http";
import { listErpRows } from "@/lib/web/store";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    return Response.json(listErpRows(user, readFilters(new URL(request.url))));
  });
}
