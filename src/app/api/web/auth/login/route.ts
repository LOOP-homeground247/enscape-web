import { authSuccess, handleRoute } from "@/lib/web/http";
import { login } from "@/lib/web/store";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const body = (await request.json()) as {
      employeeId?: string;
      password?: string;
      role?: string;
    };
    const result = login(body.employeeId ?? "", body.password ?? "", body.role ?? "employee");
    if ("requiresAdminAuth" in result) {
      return Response.json(result);
    }
    return authSuccess(result.user);
  });
}
