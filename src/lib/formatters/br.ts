const smallWords = new Set(["da", "das", "de", "do", "dos", "e"]);

export const brCurrencyFormatter = new Intl.NumberFormat("pt-BR", {
  currency: "BRL",
  style: "currency",
});

export const brDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "America/Sao_Paulo",
  year: "numeric",
});

export const brDateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  month: "2-digit",
  timeZone: "America/Sao_Paulo",
  year: "numeric",
});

export type FirebaseTimestampLike = {
  nanoseconds?: number;
  seconds?: number;
  toDate?: () => Date;
  toMillis?: () => number;
};

function validDate(value: Date) {
  return !Number.isNaN(value.getTime()) ? value : null;
}

export function firebaseValueToDate(value: unknown): Date | null {
  if (value instanceof Date) return validDate(value);
  if (typeof value === "number") return validDate(new Date(value));
  if (typeof value === "string") return validDate(new Date(value));
  if (!value || typeof value !== "object") return null;

  const candidate = value as FirebaseTimestampLike;
  try {
    if (typeof candidate.toDate === "function") return validDate(candidate.toDate());
    if (typeof candidate.toMillis === "function") return validDate(new Date(candidate.toMillis()));
    if (typeof candidate.seconds === "number") {
      return validDate(new Date(candidate.seconds * 1000 + Math.floor((candidate.nanoseconds || 0) / 1_000_000)));
    }
  } catch {
    return null;
  }
  return null;
}

export function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function parseBRL(value: string) {
  return Number(onlyDigits(value)) / 100;
}

export function formatBRL(value: string | number) {
  const amount = typeof value === "number" ? value : parseBRL(value);
  return brCurrencyFormatter.format(amount);
}

export function formatCnpj(value: string) {
  const digits = onlyDigits(value).slice(0, 14);
  return digits
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

export function formatCpf(value: string) {
  const digits = onlyDigits(value).slice(0, 11);
  return digits.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2");
}

export function formatDocument(value: string) {
  const digits = onlyDigits(value).slice(0, 14);
  return digits.length > 11 ? formatCnpj(digits) : formatCpf(digits);
}

export function formatPhone(value: string) {
  const digits = onlyDigits(value).slice(0, 11);
  if (digits.length <= 10) {
    return digits.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
  }
  return digits.replace(/^(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
}

export function formatCep(value: string) {
  return onlyDigits(value).slice(0, 8).replace(/(\d{5})(\d)/, "$1-$2");
}

export function toTitleCaseBR(value: string) {
  return value
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .filter(Boolean)
    .map((word, index) => {
      if (index > 0 && smallWords.has(word)) return word;
      return word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1);
    })
    .join(" ");
}

/** Versão para digitação: capitaliza sem remover espaços, permitindo digitar "Cartão Sicredi". */
export function toTitleCaseTypingBR(value: string) {
  let wordIndex = 0;
  return value
    .toLocaleLowerCase("pt-BR")
    .split(/(\s+)/)
    .map((part) => {
      if (!part || /^\s+$/.test(part)) return part;
      const index = wordIndex++;
      if (index > 0 && smallWords.has(part)) return part;
      return part.charAt(0).toLocaleUpperCase("pt-BR") + part.slice(1);
    })
    .join("");
}

export function formatDateBR(value: string) {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  return brDateFormatter.format(new Date(year, month - 1, day));
}

export function formatFirebaseDateTime(value: unknown) {
  if (!value) return "";
  if (typeof value === "string") return value;
  const date = firebaseValueToDate(value);
  return date ? brDateTimeFormatter.format(date) : "";
}

export function normalizeDateInput(value: unknown) {
  if (!value) return "";
  if (typeof value === "string") return value;
  const date = firebaseValueToDate(value);
  if (!date) return "";
  const parts = brDateFormatter.formatToParts(date).reduce<Record<string, string>>((result, part) => {
    result[part.type] = part.value;
    return result;
  }, {});
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function formatDateInputBR(value: unknown) {
  if (!value) return "";
  if (typeof value === "string") return /^\d{4}-\d{2}-\d{2}$/.test(value) ? formatDateBR(value) : value;
  const normalized = normalizeDateInput(value);
  return normalized ? formatDateBR(normalized) : "";
}

export function parseDateBR(value: string) {
  const [day, month, year] = value.split("/").map(Number);
  return new Date(year, month - 1, day);
}

export function todaySaoPaulo() {
  const [day, month, year] = brDateFormatter.format(new Date()).split("/").map(Number);
  return new Date(year, month - 1, day);
}

export function compareDateBR(a: string, b: string) {
  return parseDateBR(a).getTime() - parseDateBR(b).getTime();
}

export function nowDateTimeBR() {
  return brDateTimeFormatter.format(new Date());
}
