import { auth } from "@/lib/firebase/config";
import { allowedDocumentTypes, maxDocumentBytes, type ExtractionKind, type PurchaseExtraction, type SupplierExtraction } from "../utils/documentExtraction";

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || "").split(",")[1] || "");
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

export async function extractDocument(tenantId: string, kind: "supplier", file: File): Promise<SupplierExtraction>;
export async function extractDocument(tenantId: string, kind: "purchase", file: File): Promise<PurchaseExtraction>;
export async function extractDocument(tenantId: string, kind: ExtractionKind, file: File) {
  if (!allowedDocumentTypes.includes(file.type)) throw new Error("Envie um PDF ou imagem (JPG, PNG ou WEBP).");
  if (file.size > maxDocumentBytes) throw new Error("Arquivo grande demais. Envie até 3 MB.");
  const token = await auth?.currentUser?.getIdToken();
  if (!token) throw new Error("Leitura com IA disponível apenas com login real (não funciona no modo demo).");
  const response = await fetch("/api/ai/extract-document", {
    body: JSON.stringify({ dataBase64: await fileToBase64(file), fileName: file.name, kind, mimeType: file.type, tenantId }),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    method: "POST",
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Não foi possível ler o documento.");
  return data.fields;
}
