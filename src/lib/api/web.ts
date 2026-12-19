import { apiJson, clearToken, saveToken } from "@/lib/api/client";
import type { WebUser } from "@/lib/web/types";

export type AuthSuccess = {
  token: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: WebUser;
};

export async function login(input: {
  employeeId: string;
  password: string;
  role: "employee" | "admin";
}) {
  const result = await apiJson<AuthSuccess | { requiresAdminAuth: true; employeeId: string }>(
    "/api/web/auth/login",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  if ("token" in result) {
    saveToken(result.token);
  }
  return result;
}

export async function verifyAdmin(input: { employeeId: string; key: string }) {
  const result = await apiJson<AuthSuccess>("/api/web/auth/admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  saveToken(result.token);
  return result;
}

export async function logout() {
  clearToken();
  await fetch("/api/web/auth/logout", { method: "POST", credentials: "include" });
}

export async function fetchMe() {
  return apiJson<WebUser>("/api/web/me");
}
