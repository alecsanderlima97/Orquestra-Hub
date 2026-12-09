/** Únicas contas com acesso à Central Admin (desenvolvedor da Orquestra.cs). */
export const PLATFORM_ADMIN_EMAILS = new Set(["orquestracs@gmail.com", "limaalecsander@gmail.com"]);

/** Conta original: mantém a regra que já valia antes (sem exigir e-mail verificado). */
const LEGACY_ADMIN_EMAIL = "orquestracs@gmail.com";

/**
 * No servidor, passe `emailVerified` do token: a conta adicionada depois só vale
 * com e-mail confirmado pelo provedor de login.
 */
export function isPlatformAdminEmail(email: unknown, emailVerified?: unknown) {
  if (typeof email !== "string") return false;
  const normalized = email.trim().toLowerCase();
  if (!PLATFORM_ADMIN_EMAILS.has(normalized)) return false;
  return normalized === LEGACY_ADMIN_EMAIL || emailVerified === undefined || emailVerified === true;
}
