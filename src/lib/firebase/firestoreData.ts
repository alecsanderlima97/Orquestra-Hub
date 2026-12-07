/** Remove campos `undefined`, que o Firestore rejeita em gravações (ex.: conta sem categoria). */
export function withoutUndefinedFields<T extends Record<string, unknown>>(data: T): Partial<T> {
  return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as Partial<T>;
}
