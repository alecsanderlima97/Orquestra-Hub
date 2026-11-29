import { auth } from "@/lib/firebase/config";

async function callAccessApi(payload: Record<string, unknown>) {
  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error("Sessão expirada. Entre novamente.");
  const response = await fetch("/api/users/access", {
    body: JSON.stringify(payload),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    method: "POST",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Não foi possível concluir a operação.");
  return data;
}

export async function deleteClosedInvites(tenantId: string, codes: string[]): Promise<string[]> {
  const data = await callAccessApi({ action: "deleteInvites", codes, tenantId });
  return Array.isArray(data.deleted) ? data.deleted : [];
}

export async function removeTenantUserAccess(tenantId: string, userId: string, deleteLogin = false): Promise<{ loginDeleted: boolean }> {
  const data = await callAccessApi({ action: "removeUser", deleteLogin, tenantId, userId });
  return { loginDeleted: Boolean(data.loginDeleted) };
}
