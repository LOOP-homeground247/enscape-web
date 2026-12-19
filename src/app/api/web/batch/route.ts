import { handleRoute, requireUser } from "@/lib/web/http";
import { batchStatus, rerunBatch } from "@/lib/web/store";

export async function GET(request: Request) {
  return handleRoute(async () => {
    await requireUser(request);
    return Response.json(batchStatus());
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    return Response.json(rerunBatch(user));
  });
}
