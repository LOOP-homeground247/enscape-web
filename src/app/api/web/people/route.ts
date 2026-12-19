import { handleRoute, readFilters, requireUser } from "@/lib/web/http";
import { listPeople } from "@/lib/web/store";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    return Response.json(listPeople(user, readFilters(new URL(request.url))));
  });
}
