import { handleRoute, requireUser } from "@/lib/web/http";

export async function GET(request: Request) {
  return handleRoute(async () => Response.json(await requireUser(request)));
}
