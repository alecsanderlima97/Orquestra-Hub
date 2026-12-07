import { NextResponse } from "next/server";
import { allowedDocumentTypes, extractionInstructions, extractionSchema, maxDocumentBytes, normalizePurchaseExtraction, normalizeSupplierExtraction, type ExtractionKind } from "@/features/ai/utils/documentExtraction";
import { authorizeCompany, extractText, refundCredit, reserveCredit, usageCost } from "@/lib/ai/openaiServer";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Leitura de documento custa 3 créditos; devolvidos se a leitura falhar. */
const DOCUMENT_CREDITS = 3;

function json(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/**
 * Lê um PDF/imagem com IA e devolve os campos para preencher o formulário.
 * O documento não é salvo: vai só para a OpenAI nesta requisição. Cobra 3 créditos de IA, devolvidos em caso de falha.
 */
export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return json("Leitura com IA indisponível no momento.", 503);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json("Arquivo grande demais ou inválido. Envie um PDF ou imagem de até 3 MB.", 400);
  }
  const tenantId = String(body.tenantId || "").trim();
  const kind = String(body.kind || "") as ExtractionKind;
  const mimeType = String(body.mimeType || "");
  const fileName = String(body.fileName || "documento").slice(0, 120);
  const dataBase64 = String(body.dataBase64 || "");
  if (!tenantId || tenantId.includes("/")) return json("Empresa inválida.", 400);
  if (kind !== "supplier" && kind !== "purchase") return json("Tipo de leitura inválido.", 400);
  if (!allowedDocumentTypes.includes(mimeType)) return json("Envie um PDF ou imagem (JPG, PNG ou WEBP).", 400);
  if (!dataBase64 || !/^[A-Za-z0-9+/=]+$/.test(dataBase64)) return json("Arquivo inválido.", 400);
  if (Math.floor(dataBase64.length * 0.75) > maxDocumentBytes) return json("Arquivo grande demais. Envie até 3 MB.", 413);

  let authorized;
  try {
    authorized = await authorizeCompany(request, tenantId);
  } catch {
    authorized = null;
  }
  if (!authorized) return json("Sessão inválida ou sem acesso a esta empresa.", 401);
  const role = String(authorized.member.role || "");
  if (!["Proprietário", "Dono", "Financeiro"].includes(role)) return json("Seu perfil não pode lançar dados.", 403);
  const { admin } = authorized;

  try {
    await reserveCredit(admin.db, tenantId, DOCUMENT_CREDITS);
  } catch (error) {
    return json(error instanceof Error ? error.message : "Não foi possível validar os créditos da IA.", 402);
  }

  try {
    const dataUrl = `data:${mimeType};base64,${dataBase64}`;
    const filePart = mimeType === "application/pdf"
      ? { file_data: dataUrl, filename: fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`, type: "input_file" }
      : { image_url: dataUrl, type: "input_image" };
    const model = process.env.OPENAI_DOCUMENT_MODEL || "gpt-5-mini";
    const response = await fetch("https://api.openai.com/v1/responses", {
      body: JSON.stringify({
        input: [{ content: [filePart, { text: "Extraia os campos deste documento.", type: "input_text" }], role: "user" }],
        instructions: extractionInstructions(kind),
        model,
        text: { format: { name: `${kind}_extraction`, schema: extractionSchema(kind), strict: true, type: "json_schema" } },
      }),
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      method: "POST",
      signal: AbortSignal.timeout(55000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      await refundCredit(admin.db, tenantId, DOCUMENT_CREDITS);
      console.error("extract-document", response.status, data?.error?.code || "");
      return json("A IA não conseguiu ler este documento. Nenhum crédito foi cobrado.", 502);
    }
    let raw: Record<string, unknown> = {};
    try {
      raw = JSON.parse(extractText(data) || "{}");
    } catch {
      await refundCredit(admin.db, tenantId, DOCUMENT_CREDITS);
      return json("A IA não retornou dados legíveis. Nenhum crédito foi cobrado.", 502);
    }
    const fields = kind === "supplier" ? normalizeSupplierExtraction(raw) : normalizePurchaseExtraction(raw);
    const hasData = Object.values(fields).some((value) => (Array.isArray(value) ? value.length > 0 : Boolean(value)));
    if (!hasData) {
      await refundCredit(admin.db, tenantId, DOCUMENT_CREDITS);
      return json("A IA não encontrou dados neste documento. Nenhum crédito foi cobrado.", 422);
    }
    const usage = usageCost(data.usage);
    // Registro de uso sem conteúdo do documento (minimização de dados).
    await admin.db.collection(`tenants/${tenantId}/aiUsageLogs`).add({
      costUsd: usage.estimatedCostUsd,
      createdAt: new Date().toISOString(),
      creditsCharged: DOCUMENT_CREDITS,
      feature: `extract-${kind}`,
      model,
      totalTokens: usage.totalTokens,
      userId: authorized.user.uid,
    });
    return NextResponse.json({ creditsCharged: DOCUMENT_CREDITS, fields });
  } catch (error) {
    await refundCredit(admin.db, tenantId, DOCUMENT_CREDITS).catch(() => undefined);
    console.error("extract-document", error instanceof Error ? error.name : "erro");
    return json("Não foi possível ler o documento agora. Nenhum crédito foi cobrado.", 500);
  }
}
