import { formatBRL, formatCnpj, formatPhone } from "@/lib/formatters/br";

/** Tipos de documento que a IA lê para preencher formulários. */
export type ExtractionKind = "supplier" | "purchase";

export type SupplierExtraction = {
  account: string;
  address: string;
  agency: string;
  bank: string;
  contactName: string;
  document: string;
  email: string;
  name: string;
  phone: string;
  pixKey: string;
};

export type PurchaseExtraction = {
  dailyInterestAmount: string;
  dailyInterestPercent: string;
  description: string;
  dueDates: string[];
  invoiceNumber: string;
  issueDate: string;
  lateFeeAmount: string;
  lateFeePercent: string;
  protestAfterDays: string;
  supplierDocument: string;
  supplierName: string;
  total: string;
};

export const allowedDocumentTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const maxDocumentBytes = 3 * 1024 * 1024;

const supplierKeys: (keyof SupplierExtraction)[] = ["account", "address", "agency", "bank", "contactName", "document", "email", "name", "phone", "pixKey"];
const purchaseTextKeys = ["dailyInterestAmount", "dailyInterestPercent", "description", "invoiceNumber", "issueDate", "lateFeeAmount", "lateFeePercent", "protestAfterDays", "supplierDocument", "supplierName", "total"] as const;

function stringProps(keys: readonly string[]) {
  return Object.fromEntries(keys.map((key) => [key, { type: "string" }]));
}

/** JSON Schema (modo estrito) enviado à IA. Campo não encontrado volta como "". */
export function extractionSchema(kind: ExtractionKind) {
  if (kind === "supplier") {
    return { additionalProperties: false, properties: stringProps(supplierKeys), required: [...supplierKeys], type: "object" };
  }
  return {
    additionalProperties: false,
    properties: { ...stringProps(purchaseTextKeys), dueDates: { items: { type: "string" }, type: "array" } },
    required: [...purchaseTextKeys, "dueDates"],
    type: "object",
  };
}

export function extractionInstructions(kind: ExtractionKind) {
  const common = "Você lê com precisão documentos fiscais e comerciais brasileiros (NF-e/DANFE, boletos, cartão CNPJ, pedidos). Leia o documento inteiro com atenção, incluindo tabelas de duplicatas/faturas e o texto de instruções do boleto. Confira números e datas dígito a dígito. Extraia somente o que está escrito no documento; nunca invente nem estime. Se um campo não aparecer, devolva string vazia. Datas no formato AAAA-MM-DD. Valores em reais como número com vírgula decimal (ex.: 1500,00).";
  if (kind === "supplier") {
    return `${common} Extraia os dados do FORNECEDOR/EMITENTE (quem vende): razão social ou nome fantasia em name, CNPJ em document, endereço completo em address, telefone, e-mail, pessoa de contato, banco, agência, conta e chave PIX, se houver.`;
  }
  return `${common} O documento é uma nota fiscal, boleto ou pedido de compra. invoiceNumber: número da nota (ex.: NF 1003). description: resumo curto dos produtos. total: valor total. issueDate: data de emissão. dueDates: todas as datas de vencimento das parcelas/duplicatas em ordem. supplierName e supplierDocument: emitente/cedente. Regras de atraso do boleto: dailyInterestAmount (mora/juros por dia em R$), dailyInterestPercent (mora/juros por dia em %; se vier ao mês, divida por 30), lateFeeAmount (multa em R$), lateFeePercent (multa em %), protestAfterDays (protestar após N dias, só o número).`;
}

function clean(value: unknown, max = 300) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function toIsoDate(value: unknown) {
  const text = clean(value, 20);
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return text;
  const br = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return br ? `${br[3]}-${br[2]}-${br[1]}` : "";
}

function toMoney(value: unknown) {
  const text = clean(value, 30);
  if (!text) return "";
  const normalized = text.replace(/[^\d,.-]/g, "");
  const number = Number(normalized.includes(",") ? normalized.replace(/\./g, "").replace(",", ".") : normalized);
  if (!Number.isFinite(number) || number <= 0) return "";
  return formatBRL(Math.round(number * 100) / 100);
}

function toPercent(value: unknown) {
  const text = clean(value, 12).replace("%", "").replace(".", ",");
  return /^\d+(,\d+)?$/.test(text) ? text : "";
}

function toDocument(value: unknown) {
  const digits = clean(value, 30).replace(/\D/g, "");
  return digits.length === 14 ? formatCnpj(digits) : "";
}

export function normalizeSupplierExtraction(raw: Record<string, unknown>): SupplierExtraction {
  const email = clean(raw.email, 120).toLowerCase();
  const phoneDigits = clean(raw.phone, 30).replace(/\D/g, "");
  return {
    account: clean(raw.account, 30),
    address: clean(raw.address),
    agency: clean(raw.agency, 20),
    bank: clean(raw.bank, 80),
    contactName: clean(raw.contactName, 120),
    document: toDocument(raw.document),
    email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "",
    name: clean(raw.name, 160),
    phone: phoneDigits.length >= 10 ? formatPhone(phoneDigits) : "",
    pixKey: clean(raw.pixKey, 120),
  };
}

export function normalizePurchaseExtraction(raw: Record<string, unknown>): PurchaseExtraction {
  const dueDates = Array.isArray(raw.dueDates) ? raw.dueDates.map(toIsoDate).filter(Boolean).slice(0, 48) : [];
  return {
    dailyInterestAmount: toMoney(raw.dailyInterestAmount),
    dailyInterestPercent: toPercent(raw.dailyInterestPercent),
    description: clean(raw.description, 200),
    dueDates: [...new Set(dueDates)].sort(),
    invoiceNumber: clean(raw.invoiceNumber, 40).toUpperCase(),
    issueDate: toIsoDate(raw.issueDate),
    lateFeeAmount: toMoney(raw.lateFeeAmount),
    lateFeePercent: toPercent(raw.lateFeePercent),
    protestAfterDays: clean(raw.protestAfterDays, 5).replace(/\D/g, ""),
    supplierDocument: toDocument(raw.supplierDocument),
    supplierName: clean(raw.supplierName, 160),
    total: toMoney(raw.total),
  };
}
