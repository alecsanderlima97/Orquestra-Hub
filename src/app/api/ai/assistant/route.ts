import { NextResponse } from "next/server";
import { authorizeCompany, extractText, refundCredit, reserveCredit, usageCost } from "@/lib/ai/openaiServer";
import type { firebaseAdmin } from "@/lib/firebase/admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "OPENAI_API_KEY não configurada na Vercel." }, { status: 500 });

  let reservedCredit: { balance: number; used: number } | null = null;
  let admin: ReturnType<typeof firebaseAdmin> = null;
  let tenantId = "";
  try {
    const body = await request.json();
    const question = String(body.question || "").trim();
    tenantId = String(body.tenantId || "").trim();
    if (!question) return NextResponse.json({ error: "Pergunta obrigatória." }, { status: 400 });
    if (!tenantId) return NextResponse.json({ error: "Empresa obrigatória para usar a IA." }, { status: 400 });
    const authorized = await authorizeCompany(request, tenantId);
    if (!authorized) return NextResponse.json({ error: "Sessão inválida ou sem acesso a esta empresa." }, { status: 401 });
    admin = authorized.admin;

    try {
      reservedCredit = await reserveCredit(admin.db, tenantId);
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Não foi possível validar os créditos da IA." }, { status: 402 });
    }

    const payload = {
      input: [
        {
          content: [
            {
              text: `Data atual em Brasilia: ${new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}\nPergunta do usuario: ${question}\n\nContexto financeiro do sistema:\n${JSON.stringify(body.context || {}, null, 2)}`,
              type: "input_text",
            },
          ],
          role: "user",
        },
      ],
      instructions: [
        "Você é a IA Financeira do Orquestra Hub, um sistema SaaS de gestão empresarial.",
        "Responda em português do Brasil, com pontuação correta, tom profissional e objetivo.",
        "Use apenas os dados enviados no contexto. Não invente valores, datas, fornecedores ou lojas.",
        "Quando falar de dinheiro, use formato brasileiro em R$.",
        "Se faltar informação, diga exatamente qual cadastro ou lançamento precisa ser conferido.",
        "Organize sempre a resposta em blocos curtos, com titulos em negrito.",
        "Use este padrao quando fizer sentido: **Resumo**, **Pontos de atencao**, **Proximas acoes** e **Mensagem pronta**.",
        "Em **Resumo**, responda direto a pergunta em no maximo 3 linhas.",
        "Em **Pontos de atencao**, liste somente itens realmente importantes encontrados no contexto.",
        "Em **Proximas acoes**, sugira no maximo 3 acoes praticas e simples.",
        "Inclua **Mensagem pronta** apenas se o usuario pedir texto para WhatsApp, cobranca, aviso ou comunicacao.",
        "Nao use tabelas grandes. Nao escreva paragrafos longos. Nao repita a pergunta do usuario.",
        "Se a pergunta for simples, responda em ate 8 linhas.",
        "Responda com Markdown simples e quebras de linha reais.",
        "Sempre deixe uma linha em branco entre secoes.",
        "Nao escreva tudo em uma linha corrida.",
        "Nao coloque titulos e conteudo na mesma linha.",
        "Para WhatsApp, limite vencimentos a no maximo 5 itens e ordene por data.",
        "Ao avaliar atraso, compare vencimentos com a data atual em Brasilia enviada no contexto.",
        "Nao diga que nao existem atrasados se houver vencimento anterior a data atual.",
      ].join(" "),
      model: process.env.OPENAI_MODEL || "gpt-5-nano",
    };

    const response = await fetch("https://api.openai.com/v1/responses", {
      body: JSON.stringify(payload),
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      method: "POST",
    });
    const rawText = await response.text();
    const data = rawText ? JSON.parse(rawText) : {};
    if (!response.ok) {
      if (reservedCredit && admin) await refundCredit(admin.db, tenantId);
      return NextResponse.json({ error: data.error?.message || "Falha ao consultar a OpenAI." }, { status: response.status });
    }

    const answer = extractText(data);
    if (!answer) {
      if (reservedCredit && admin) await refundCredit(admin.db, tenantId);
      return NextResponse.json({ error: "A IA respondeu, mas não retornou texto." }, { status: 502 });
    }
    const usage = usageCost(data.usage);
    await admin.db.collection(`tenants/${tenantId}/aiUsageLogs`).add({
      answerChars: answer.length,
      costUsd: usage.estimatedCostUsd,
      createdAt: new Date().toISOString(),
      creditsCharged: 1,
      model: payload.model,
      questionChars: question.length,
      totalTokens: usage.totalTokens,
      userEmail: authorized.user.email || "",
      userId: authorized.user.uid,
    });
    return NextResponse.json({ answer, credits: reservedCredit, model: payload.model, usage });
  } catch (error) {
    if (reservedCredit && admin && tenantId) await refundCredit(admin.db, tenantId);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Erro interno no assistente." }, { status: 500 });
  }
}
