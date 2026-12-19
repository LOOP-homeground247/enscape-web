import { handleRoute, logoutResponse } from "@/lib/web/http";

export async function POST() {
  return handleRoute(() => logoutResponse());
}
