/** Regras puras (sem Firebase) para remover acessos e excluir convites. Usadas pela rota do servidor. */
export const platformAdminEmail = "orquestracs@gmail.com";

const ownerRoles = ["Proprietário", "Dono"];

export type TenantSnapshot = { contactEmail?: string; ownerId?: string };
export type Caller = { email?: string; emailVerified?: boolean; role?: string; uid: string };
export type TenantMember = { email?: string; id: string; role?: string };

function normalizeEmail(email?: string) {
  return (email || "").trim().toLowerCase();
}

export function isPlatformAdmin(email?: string) {
  return normalizeEmail(email) === platformAdminEmail;
}

/** Espelha isOwner() das regras do Firestore. `caller.role` só existe se o usuário pertence à empresa. */
export function canManageTenantAccess(caller: Caller, tenant: TenantSnapshot) {
  if (isPlatformAdmin(caller.email)) return true;
  if (caller.role === undefined) return false;
  if (tenant.ownerId && tenant.ownerId === caller.uid) return true;
  if (caller.emailVerified && tenant.contactEmail && normalizeEmail(tenant.contactEmail) === normalizeEmail(caller.email)) return true;
  return ownerRoles.includes(caller.role);
}

/** Retorna o motivo do bloqueio, ou null se a remoção é permitida. */
export function removalBlockReason(caller: Caller, tenant: TenantSnapshot, target: TenantMember | null, members: TenantMember[]) {
  if (!target) return "Usuário não encontrado nesta empresa.";
  if (target.id === caller.uid) return "Você não pode remover o seu próprio acesso.";
  if (tenant.ownerId && target.id === tenant.ownerId) return "O dono da empresa não pode ser removido.";
  if (tenant.contactEmail && normalizeEmail(target.email) === normalizeEmail(tenant.contactEmail)) return "O responsável principal da empresa não pode ser removido.";
  if (ownerRoles.includes(target.role || "") && members.filter((member) => ownerRoles.includes(member.role || "")).length <= 1) {
    return "A empresa precisa manter pelo menos um Proprietário.";
  }
  return null;
}

/** Só convites encerrados (cancelados, usados ou expirados) podem ser excluídos. */
export function isInviteDeletable(invite: { expiresAtMillis?: number; status?: string }, now = Date.now()) {
  if (invite.status !== "Ativo") return true;
  return typeof invite.expiresAtMillis === "number" && invite.expiresAtMillis < now;
}
