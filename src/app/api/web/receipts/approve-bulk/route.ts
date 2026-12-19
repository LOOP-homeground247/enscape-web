import { handleRoute, requireUser } from "@/lib/web/http";
import { approveBulk } from "@/lib/web/store";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const body = (await request.json()) as { ids?: string[]; confirmed?: boolean };
    return Response.json(approveBulk(user, body.ids ?? [], Boolean(body.confirmed)));
  });
}
