/** Só aceita o link de pagamento do Portal Orquestra.cs (https, domínio do Portal). */
export function portalPaymentUrlValue(value: unknown) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "portal.orquestracs.com" ? url.toString() : "";
  } catch {
    return "";
  }
}
