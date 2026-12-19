import { handleRoute, requireUser } from "@/lib/web/http";
import { catalog } from "@/lib/web/store";

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);
    return Response.json(catalog());
  });
}
