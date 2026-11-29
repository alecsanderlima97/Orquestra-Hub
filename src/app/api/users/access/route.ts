import { NextResponse } from "next/server";
import { firebaseAdmin } from "@/lib/firebase/admin";
import { canManageTenantAccess, isInviteDeletable, isPlatformAdmin, removalBlockReason, type TenantMember } from "@/features/users/utils/accessManagement";

export const runtime = "nodejs";

const maxInvitesPerRequest = 100;

function json(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request: Request) {
  const admin = firebaseAdmin();
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!admin || !token) return json("Sessão inválida. Entre novamente.", 401);

  let decoded;
  try {
    decoded = await admin.auth.verifyIdToken(token);
  } catch {
    return json("Sessão inválida. Entre novamente.", 401);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json("Requisição inválida.", 400);
  }
  const action = String(body.action || "");
  const tenantId = String(body.tenantId || "").trim();
  if (!tenantId || tenantId.includes("/")) return json("Empresa inválida.", 400);

  try {
    // Identidade, empresa e permissão sempre derivadas do token e do banco, nunca do navegador.
    const [tenantSnap, callerSnap] = await Promise.all([
      admin.db.doc(`tenants/${tenantId}`).get(),
      admin.db.doc(`tenants/${tenantId}/users/${decoded.uid}`).get(),
    ]);
    if (!tenantSnap.exists) return json("Empresa não encontrada.", 404);
    const tenant = tenantSnap.data() || {};
    const caller = { email: decoded.email, emailVerified: decoded.email_verified, role: callerSnap.exists ? String(callerSnap.data()?.role || "") : undefined, uid: decoded.uid };
    if (!canManageTenantAccess(caller, { contactEmail: tenant.contactEmail, ownerId: tenant.ownerId })) {
      return json("Apenas o Proprietário da empresa pode gerenciar acessos.", 403);
    }
    const actorEmail = decoded.email || "";
    const now = new Date();

    if (action === "deleteInvites") {
      const codes = Array.isArray(body.codes) ? body.codes.map((code) => String(code).trim().toUpperCase()).filter((code) => code && !code.includes("/")) : [];
      if (!codes.length || codes.length > maxInvitesPerRequest) return json("Selecione entre 1 e 100 convites.", 400);
      const snaps = await admin.db.getAll(...codes.map((code) => admin.db.doc(`invites/${code}`)));
      const deletable = snaps.filter((snap) => {
        const data = snap.data();
        return snap.exists && data?.tenantId === tenantId && isInviteDeletable({ expiresAtMillis: data?.expiresAt?.toMillis?.(), status: data?.status });
      });
      if (!deletable.length) return NextResponse.json({ deleted: [] });
      const batch = admin.db.batch();
      deletable.forEach((snap) => batch.delete(snap.ref));
      batch.set(admin.db.collection(`tenants/${tenantId}/auditLogs`).doc(), {
        action: "excluiu", createdAt: now, details: `Convites excluídos: ${deletable.map((snap) => snap.id).join(", ")}`, entity: "convite", entityId: deletable[0].id, userEmail: actorEmail, userId: decoded.uid,
      });
      await batch.commit();
      return NextResponse.json({ deleted: deletable.map((snap) => snap.id) });
    }

    if (action === "removeUser") {
      const userId = String(body.userId || "").trim();
      if (!userId || userId.includes("/")) return json("Usuário inválido.", 400);
      const membersSnap = await admin.db.collection(`tenants/${tenantId}/users`).get();
      const members: TenantMember[] = membersSnap.docs.map((item) => ({ email: item.data().email, id: item.id, role: item.data().role }));
      const target = members.find((member) => member.id === userId) || null;
      const blocked = removalBlockReason(caller, { contactEmail: tenant.contactEmail, ownerId: tenant.ownerId }, target, members);
      if (blocked) return json(blocked, 409);

      const batch = admin.db.batch();
      batch.delete(admin.db.doc(`tenants/${tenantId}/users/${userId}`));
      batch.delete(admin.db.doc(`userTenants/${userId}/memberships/${tenantId}`));
      batch.set(admin.db.collection(`tenants/${tenantId}/auditLogs`).doc(), {
        action: "excluiu", createdAt: now, details: `Acesso removido: ${target?.email || userId} (${target?.role || "sem perfil"})`, entity: "usuario", entityId: userId, userEmail: actorEmail, userId: decoded.uid,
      });
      await batch.commit();

      // Encerra sessões ativas. A conta de login só é apagada pelo Admin Orquestra.cs e se não restar outra empresa.
      await admin.auth.revokeRefreshTokens(userId).catch(() => undefined);
      let loginDeleted = false;
      if (body.deleteLogin === true && isPlatformAdmin(decoded.email)) {
        const remaining = await admin.db.collection(`userTenants/${userId}/memberships`).limit(1).get();
        if (remaining.empty) {
          await admin.auth.deleteUser(userId).catch((error: { code?: string }) => { if (error?.code !== "auth/user-not-found") throw error; });
          loginDeleted = true;
        }
      }
      return NextResponse.json({ loginDeleted, removed: userId });
    }

    return json("Ação inválida.", 400);
  } catch (error) {
    console.error("users/access", error instanceof Error ? error.message : "erro");
    return json("Não foi possível concluir a operação. Tente novamente.", 500);
  }
}
