import { ApiError } from "@/lib/web/errors";
import { handleRoute, requireUser } from "@/lib/web/http";
import { resubmitReceipt } from "@/lib/web/store";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const user = await requireUser(request);
    const { id } = await context.params;
    const form = await request.formData();
    const raw = form.get("payload");
    if (typeof raw !== "string") {
      throw new ApiError(400, "VALIDATION_ERROR", "제출 본문을 읽을 수 없습니다.");
    }
    let payload: {
      reason?: string;
      values?: Record<string, unknown>;
      evidenceRequired?: boolean;
      confirmed?: boolean;
    };
    try {
      payload = JSON.parse(raw) as typeof payload;
    } catch {
      throw new ApiError(400, "VALIDATION_ERROR", "제출 본문을 읽을 수 없습니다.");
    }
    const files = form.getAll("evidence").filter((item): item is File => item instanceof File);
    return Response.json(await resubmitReceipt(user, id, payload, files));
  });
}
