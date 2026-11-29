import type { Firestore } from "firebase-admin/firestore";
import { currentRenewalMonth, getPlanRules } from "@/features/plans/planRules";
import { firebaseAdmin } from "@/lib/firebase/admin";

// Utilitários de servidor compartilhados pelas rotas de IA (assistente e leitura de documentos).

const OPENAI_INPUT_USD_PER_1M = 0.05;
const OPENAI_OUTPUT_USD_PER_1M = 0.4;

export function extractText(data: { output_text?: string; output?: Array<{ content?: Array<{ text?: string }> }> }) {
  if (typeof data.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
  return (data.output || [])
    .flatMap((item) => item.content || [])
    .map((content) => content.text || "")
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

export function usageCost(usage?: { input_tokens?: number; output_tokens?: number; total_tokens?: number }) {
  const inputTokens = Number(usage?.input_tokens || 0);
  const outputTokens = Number(usage?.output_tokens || 0);
  const totalTokens = Number(usage?.total_tokens || inputTokens + outputTokens);
  return {
    estimatedCostUsd: (inputTokens / 1000000) * OPENAI_INPUT_USD_PER_1M + (outputTokens / 1000000) * OPENAI_OUTPUT_USD_PER_1M,
    inputTokens,
    outputTokens,
    totalTokens,
  };
}

export async function authorizeCompany(request: Request, tenantId: string) {
  const admin = firebaseAdmin();
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!admin || !token || !tenantId) return null;
  const decoded = await admin.auth.verifyIdToken(token);
  const member = await admin.db.doc(`tenants/${tenantId}/users/${decoded.uid}`).get();
  if (!member.exists) return null;
  return { admin, member: member.data() || {}, user: decoded };
}

/** Debita `amount` créditos (pergunta = 1, leitura de documento = 3). */
export async function reserveCredit(db: Firestore, tenantId: string, amount = 1) {
  const tenantRef = db.doc(`tenants/${tenantId}`);
  return db.runTransaction(async (transaction) => {
    const tenant = await transaction.get(tenantRef);
    if (!tenant.exists) throw new Error("Empresa não encontrada.");
    const plan = getPlanRules(tenant.data()?.planId);
    if (!plan.aiEnabled) throw new Error("Assistente IA não está disponível no plano atual.");
    const aiCredits = tenant.data()?.aiCredits || {};
    const month = currentRenewalMonth();
    const bonus = Math.max(Number(aiCredits.bonus || 0), 0);
    const shouldRenew = aiCredits.renewalMonth !== month;
    const currentBalance = shouldRenew ? plan.monthlyAiCredits + bonus : Number.isFinite(Number(aiCredits.balance)) ? Number(aiCredits.balance) : plan.initialAiCredits + bonus;
    const currentUsed = shouldRenew ? 0 : Number(aiCredits.used || 0);
    if (currentBalance < amount) throw new Error(amount > 1 ? `Créditos de IA insuficientes: esta leitura usa ${amount} créditos e restam ${Math.max(currentBalance, 0)}.` : "IA sem créditos disponíveis. Contrate uma recarga para continuar usando.");
    const nextBalance = currentBalance - amount;
    transaction.update(tenantRef, {
      "aiCredits.balance": nextBalance,
      "aiCredits.bonus": bonus,
      "aiCredits.included": plan.monthlyAiCredits,
      "aiCredits.lastUsedAt": new Date().toISOString(),
      "aiCredits.renewalMonth": month,
      "aiCredits.status": "Ativo",
      "aiCredits.used": currentUsed + amount,
    });
    return { balance: nextBalance, used: currentUsed + amount };
  });
}

export async function refundCredit(db: Firestore, tenantId: string, amount = 1) {
  const tenantRef = db.doc(`tenants/${tenantId}`);
  await db.runTransaction(async (transaction) => {
    const tenant = await transaction.get(tenantRef);
    if (!tenant.exists) return;
    const aiCredits = tenant.data()?.aiCredits || {};
    transaction.update(tenantRef, {
      "aiCredits.balance": Number(aiCredits.balance || 0) + amount,
      "aiCredits.used": Math.max(Number(aiCredits.used || 0) - amount, 0),
    });
  });
}
