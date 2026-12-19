import { cookies } from "next/headers";
import { ApiError, errorResponse } from "@/lib/web/errors";
import { readBearerToken, userFromPayload, verifyWebToken } from "@/lib/web/jwt";
import { AUTH_COOKIE, TOKEN_TTL_SECONDS, type ListFilters, type WebUser } from "@/lib/web/types";
import { signWebToken } from "@/lib/web/jwt";

export function readFilters(url: URL): ListFilters {
  return {
    month: url.searchParams.get("month") ?? undefined,
    dept: url.searchParams.get("dept") ?? undefined,
    region: url.searchParams.get("region") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    slip: url.searchParams.get("slip") ?? undefined,
    q: url.searchParams.get("q") ?? undefined,
    personId: url.searchParams.get("personId") ?? undefined,
  };
}

export async function requireUser(request: Request): Promise<WebUser> {
  const bearer = readBearerToken(request.headers.get("authorization"));
  const cookieStore = await cookies();
  const token = bearer || cookieStore.get(AUTH_COOKIE)?.value;
  if (!token) {
    throw new ApiError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
  }
  const payload = await verifyWebToken(token);
  if (!payload) {
    throw new ApiError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
  }
  return userFromPayload(payload);
}

export async function authSuccess(user: WebUser) {
  const token = await signWebToken(user);
  const response = Response.json({
    token,
    tokenType: "Bearer",
    expiresIn: TOKEN_TTL_SECONDS,
    user,
  });
  response.headers.append(
    "Set-Cookie",
    `${AUTH_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TOKEN_TTL_SECONDS}`,
  );
  return response;
}

export function logoutResponse() {
  const response = Response.json({ ok: true });
  response.headers.append(
    "Set-Cookie",
    `${AUTH_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
  );
  return response;
}

export async function handleRoute(action: () => Promise<Response> | Response) {
  try {
    return await action();
  } catch (error) {
    return errorResponse(error);
  }
}
