import { handleRoute } from "@/lib/web/http";
import { catalog } from "@/lib/web/store";

export async function GET() {
  return handleRoute(() => Response.json(catalog()));
}
