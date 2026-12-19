import { authSuccess, handleRoute } from "@/lib/web/http";
import { verifyAdmin } from "@/lib/web/store";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const body = (await request.json()) as { employeeId?: string; key?: string };
    const result = verifyAdmin(body.employeeId ?? "", body.key ?? "");
    return authSuccess(result.user);
  });
}
